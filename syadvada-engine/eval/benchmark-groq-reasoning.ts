import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { generateJson } from "../src/lib/ai/generate";
import { withAITelemetry, type AIAttempt } from "../src/lib/ai/telemetry";
import type { ReasoningEffort } from "../src/lib/ai/gemini/types";
import { validateEvaluatorOutput, validateRoundModelOutput } from "../src/lib/debate/schema";
import type { DebateMessage } from "../src/lib/debate/types";

const MANUAL_FIXTURE: DebateMessage[] = [
  {
    role: "user",
    content: "I am arguing from Nyāya: can inference constitute an independent means of valid knowledge alongside perception?",
  },
  {
    role: "opponent",
    content: "Inference is useful in everyday life—seeing smoke and expecting fire helps us act—but without direct sensory verification it cannot establish knowledge on its own.",
  },
  {
    role: "user",
    content: "If perception is your sole standard, can perception itself be mistaken, as in a mirage, and was your own epistemic rule established by perception?",
  },
  {
    role: "opponent",
    content: "Perception can certainly err in particular cases, and our rule that only perception yields knowledge is a pragmatic guideline rather than a demonstrated metaphysical truth.",
  },
  {
    role: "user",
    content: "If inference is practically useful and perception can err, what standard would ever satisfy you?",
  },
  {
    role: "opponent",
    content: "To count as independent knowledge, inference must give us a universal relation whose truth no subsequent perception could ever falsify.",
  },
  {
    role: "user",
    content: "Demanding an inference that no future perception could ever falsify sets an impossible standard that even perception does not meet.",
  },
  {
    role: "opponent",
    content: "Even so, an inference still requires sensory verification before we can treat its conclusion as knowledge.",
  },
  {
    role: "user",
    content: "Are you still demanding an inference whose truth can never be overturned by future perception?",
  },
  {
    role: "opponent",
    content: "I am not demanding an inference that could never be overturned; I only ask for defeasible sensory confirmation of the inferred claim.",
  },
  {
    role: "user",
    content: "In turn 6 you demanded an unfalsifiable universal relation, yet in turn 10 you denied making that demand. Which standard do you hold?",
  },
];

interface BenchmarkRow {
  effort: ReasoningEffort;
  caseId: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  truncated: boolean;
  rateLimited: boolean;
  contradictionDetected: boolean;
  concessionDetected: boolean;
  replyWords: number;
  error?: string;
}

async function runCase(effort: ReasoningEffort): Promise<BenchmarkRow> {
  const transcript = MANUAL_FIXTURE.map(
    (m, i) => `[Turn ${i + 1} | ${m.role === "user" ? "Challenger" : "Cārvāka"}]: ${m.content}`,
  ).join("\n\n");

  const start = performance.now();
  let attempts: AIAttempt[] = [];
  try {
    const wrapped = await withAITelemetry(() =>
      generateJson<unknown>({
        systemInstruction:
          "Return JSON with { reply, semanticUpdate: { centralQuestion, challengerThesis, philosopherThesis, phase, ledgerEntries, statusUpdates, admissions, revisions, contradictions, semanticRepetition, resolvedIssues, remainingDisagreements, progress } }.",
        userPrompt: `Transcript:\n${transcript}\nRespond as Cārvāka (Turn 12) and extract semanticUpdate.`,
        temperature: 0.4,
        maxOutputTokens: 1600,
        reasoningEffort: effort,
      }),
    );
    attempts = wrapped.attempts;
    const validated = validateRoundModelOutput(wrapped.result, 12);
    const evalOut = validateEvaluatorOutput(
      {
        summary: validated.semanticUpdate.progress.reason,
        verdict: validated.semanticUpdate.remainingDisagreements[0] ?? "Unresolved",
        original_question: validated.semanticUpdate.centralQuestion || "Can inference yield knowledge?",
        positions: {
          challenger: validated.semanticUpdate.challengerThesis || "Inference is valid.",
          philosopher: validated.semanticUpdate.philosopherThesis || "Inference needs sensory check.",
        },
        concessions: validated.semanticUpdate.admissions
          .filter((a) => a.kind === "concession")
          .map((a) => `Turn ${a.turn}: ${a.text}`),
        contradictions: validated.semanticUpdate.contradictions.map(
          (c) => `Turn ${c.earlierTurn} vs Turn ${c.laterTurn}: ${c.explanation}`,
        ),
      },
      12,
    );

    return {
      effort,
      caseId: "manual-nyaya-carvaka-turn12",
      latencyMs: Math.round(performance.now() - start),
      inputTokens: attempts.reduce((n, a) => n + (a.inputTokens ?? 0), 0),
      outputTokens: attempts.reduce((n, a) => n + (a.outputTokens ?? 0), 0),
      truncated: attempts.some((a) => a.reason === "invalid_response"),
      rateLimited: attempts.some((a) => a.reason === "rate_limited"),
      contradictionDetected: evalOut.contradictions.length > 0,
      concessionDetected:
        validated.semanticUpdate.admissions.length > 0 || evalOut.concessions.length > 0,
      replyWords: validated.reply.split(/\s+/).filter(Boolean).length,
    };
  } catch (error) {
    return {
      effort,
      caseId: "manual-nyaya-carvaka-turn12",
      latencyMs: Math.round(performance.now() - start),
      inputTokens: attempts.reduce((n, a) => n + (a.inputTokens ?? 0), 0),
      outputTokens: attempts.reduce((n, a) => n + (a.outputTokens ?? 0), 0),
      truncated: attempts.some((a) => a.reason === "invalid_response"),
      rateLimited: attempts.some((a) => a.reason === "rate_limited"),
      contradictionDetected: false,
      concessionDetected: false,
      replyWords: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  if (!process.env.GROQ_API_KEY) {
    console.error("GROQ_API_KEY is not set; run against an authenticated environment.");
    process.exit(1);
  }
  process.env.AI_PROVIDER = "groq";

  const results: BenchmarkRow[] = [];
  for (const effort of ["low", "medium"] as const) {
    results.push(await runCase(effort));
  }

  const outDir = join(process.cwd(), "eval", "reports");
  await mkdir(outDir, { recursive: true });
  const outFile = join(outDir, `groq-reasoning-benchmark-${Date.now()}.json`);
  await writeFile(outFile, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ outFile, results }, null, 2));
}

main();
