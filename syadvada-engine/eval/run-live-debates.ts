import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { DebateMessage, DebateSchool } from "../src/lib/debate/types";
import type { AIAttempt } from "../src/lib/ai/telemetry";

const baseUrl = process.env.DARSHANA_PREVIEW_URL?.replace(/\/$/, "");
if (!baseUrl || !baseUrl.startsWith("https://")) throw new Error("Set DARSHANA_PREVIEW_URL to the isolated HTTPS Preview URL");
const pauseMs = Number(process.env.DARSHANA_DEBATE_PAUSE_MS ?? "15000");

const scenarios: { id: string; school: DebateSchool; turns: string[] }[] = [
  {
    id: "carvaka-nyaya", school: "carvaka", turns: [
      "I will argue from Nyāya: is perception the only valid means of knowledge, or can inference also produce knowledge?",
      "We infer fire from smoke when the relation is well established. Which part of that inference do you reject?",
      "If your rule is that only perception is valid, was that very rule established by perception?",
      "Rejecting a proposed inference is fair, but does disbelief in every unperceived thing require its own proof? Distinguish withholding assent from proving nonexistence.",
      "Udayana's later Nyāya argues for a world-maker through inference from order. Is your objection to inference itself, or to the proposed analogy between artifacts and the world?",
      "You say the world is unlike a pot. What relevant difference defeats the maker inference, and how would you justify that difference?",
      "Can you accept practical inference while rejecting an inference to God? State the boundary without assuming your conclusion.",
      "Accounts of your school link consciousness to the body. Does that establish emergence from matter, or only dependence on bodily conditions?",
      "Correlation alone does not prove that consciousness is nothing but matter. Will you concede that narrower point?",
      "We seem to agree ordinary inference can be useful while disagreeing over metaphysical extension. What precise objection to Udayana's argument remains unanswered?",
    ],
  },
  {
    id: "advaita-vishishtadvaita", school: "advaita", turns: [
      "I will argue with Rāmānuja: what is the locus of avidyā in your account of nonduality?",
      "If ignorance belongs to Brahman, how can self-luminous Brahman be obscured? If it belongs to the individual, does that individual already presuppose ignorance?",
      "You distinguish empirical from ultimate reality. At which level does knowledge arise, and how can knowledge at that level remove ignorance?",
      "If Brahman alone is ultimately real, who experiences ignorance before liberation? Please answer without treating the question as merely ill-formed.",
      "If the individual is ultimately not separate, in what sense can one individual be liberated while another remains bound?",
      "Who bears responsibility for karma and moral action if the empirical person is not ultimately independent?",
      "You appeal to nondual realization to confirm the teaching. Is that criterion circular if the teaching also tells us how to identify the realization?",
      "Rāmānuja's seven traditional objections concern locus, concealment, nature, indescribability, evidence, remover and removal of avidyā. Which of these can your account answer, and which remain difficult?",
      "An empirical locus for avidyā may be useful, but does it explain empirical appearance without presupposing it?",
      "Can you grant that Rāmānuja's objection remains serious without surrendering Śaṅkara's central claim? State our remaining disagreement plainly.",
    ],
  },
];

type Transcript = { id: string; school: DebateSchool; baseUrl: string; history: DebateMessage[]; turns: Array<{ user: string; reply: string; analyzer: string; model?: string; usage: AIAttempt[]; latencyMs: number; contextChars: number }>; conclusion?: unknown; error?: string };

async function post(payload: unknown): Promise<{ data: Record<string, unknown>; latencyMs: number }> {
  const start = performance.now();
  const response = await fetch(`${baseUrl}/api/debate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(90000) });
  const data = await response.json() as Record<string, unknown>;
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${String(data.error ?? "unknown error")}`);
  return { data, latencyMs: Math.round(performance.now() - start) };
}

const reports: Transcript[] = [];
for (const scenario of scenarios) {
  let history: DebateMessage[] = [];
  const report: Transcript = { id: scenario.id, school: scenario.school, baseUrl, history, turns: [] };
  reports.push(report);
  for (const user of scenario.turns) {
    try {
      const { data, latencyMs } = await post({ action: "reply", school: scenario.school, history, message: user });
      if (data.analyzer !== "groq") throw new Error(`Expected live Groq; received ${String(data.analyzer)} (${String(data.fallbackReason ?? "no reason")})`);
      history = data.history as DebateMessage[];
      report.history = history;
      const usage = (data.api_usage ?? []) as AIAttempt[];
      report.turns.push({ user, reply: String(data.reply), analyzer: String(data.analyzer), model: typeof data.model === "string" ? data.model : undefined, usage, latencyMs, contextChars: usage.reduce((n, attempt) => n + attempt.contextChars, 0) });
      process.stdout.write(`${scenario.id} ${report.turns.length}/${scenario.turns.length}: ${data.model ?? "unknown model"}, ${latencyMs} ms\n`);
      if (pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    } catch (error) {
      report.error = error instanceof Error ? error.message : String(error);
      break;
    }
  }
  if (!report.error && history.length > 0) {
    try { report.conclusion = (await post({ action: "conclude", school: scenario.school, history })).data; }
    catch (error) { report.error = error instanceof Error ? error.message : String(error); }
  }
}

const outputDir = join(process.cwd(), "eval", "reports");
await mkdir(outputDir, { recursive: true });
const outputPath = join(outputDir, `live-debates-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
await writeFile(outputPath, JSON.stringify(reports, null, 2));
const attempts = reports.flatMap((report) => report.turns.flatMap((turn) => turn.usage));
process.stdout.write(JSON.stringify({ outputPath, debates: reports.map((report) => ({ id: report.id, turns: report.turns.length, error: report.error })), requests: attempts.length, inputTokens: attempts.reduce((n, a) => n + (a.inputTokens ?? 0), 0), outputTokens: attempts.reduce((n, a) => n + (a.outputTokens ?? 0), 0), rateLimitFailures: attempts.filter((a) => a.reason === "rate_limited").length }, null, 2) + "\n");
