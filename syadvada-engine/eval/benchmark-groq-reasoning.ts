import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { withAITelemetry, type AIAttempt } from "../src/lib/ai/telemetry";
import type { ReasoningEffort } from "../src/lib/ai/gemini/types";
import { processDebate } from "../src/lib/debate/analyzer";
import type { DebateMessage, DebateSchool } from "../src/lib/debate/types";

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

const ADVAITA_FIXTURE: DebateMessage[] = [
  { role: "user", content: "I argue from Rāmānuja: how can self-luminous Brahman be ignorant?" },
  { role: "opponent", content: "Śaṅkara diagnoses a mistaken identification in ordinary experience; later Advaitins disagree over the ultimate locus." },
  { role: "user", content: "If ignorance is in the individual, is that individual already constituted by ignorance?" },
  { role: "opponent", content: "The empirical knower can be described as mistaken, but that practical description does not settle the circularity challenge." },
  { role: "user", content: "What can you concede here without giving up nonduality?" },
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

async function runCase(effort: ReasoningEffort, caseId: string, school: DebateSchool, history: DebateMessage[]): Promise<BenchmarkRow> {
  const start = performance.now();
  let attempts: AIAttempt[] = [];
  try {
    const wrapped = await withAITelemetry(async () => {
      try { return { value: await processDebate("reply", school, history, undefined, effort) }; }
      catch (error) { return { error }; }
    });
    attempts = wrapped.attempts;
    if ("error" in wrapped.result) throw wrapped.result.error;
    const result = wrapped.result.value;
    if (!("reply" in result) || result.analyzer !== "groq") {
      throw new Error("Semantic reply unavailable; heuristic fallback returned");
    }

    return {
      effort,
      caseId,
      latencyMs: Math.round(performance.now() - start),
      inputTokens: attempts.reduce((n, a) => n + (a.inputTokens ?? 0), 0),
      outputTokens: attempts.reduce((n, a) => n + (a.outputTokens ?? 0), 0),
      truncated: attempts.some((a) => a.reason === "invalid_response"),
      rateLimited: attempts.some((a) => a.reason === "rate_limited"),
      contradictionDetected: (result.state?.semanticContradictions.length ?? 0) > 0,
      concessionDetected: (result.state?.admissions.some((a) => a.kind === "concession") ?? false),
      replyWords: result.reply.split(/\s+/).filter(Boolean).length,
    };
  } catch (error) {
    return {
      effort,
      caseId,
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
  for (const [caseId, school, history] of [
    ["manual-nyaya-carvaka-turn12", "carvaka", MANUAL_FIXTURE],
    ["advaita-locus-turn6", "advaita", ADVAITA_FIXTURE],
  ] as const) {
    for (const effort of ["low", "medium"] as const) {
      results.push(await runCase(effort, caseId, school, history));
    }
  }

  const outDir = join(process.cwd(), "eval", "reports");
  await mkdir(outDir, { recursive: true });
  const outFile = join(outDir, `groq-reasoning-benchmark-${Date.now()}.json`);
  await writeFile(outFile, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ outFile, results }, null, 2));
}

main();
