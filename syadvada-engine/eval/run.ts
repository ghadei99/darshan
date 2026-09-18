import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  getAIProvider,
  getGeminiModel,
  getGroqModels,
  getOpenRouterModel,
} from "@/lib/config/env";
import { processDebate } from "@/lib/debate/analyzer";
import { analyzeDilemma } from "@/lib/dharma/analyzer";
import { analyzeArgument } from "@/lib/nyaya/analyzer";
import { analyzeClaim } from "@/lib/pramana/analyzer";
import { analyzeStatement } from "@/lib/syadvada/analyzer";
import { analyzeJournal } from "@/lib/yoga/analyzer";

import { evaluateCase } from "./checks";
import { DATASET_VERSION, loadDataset } from "./dataset";
import {
  EVAL_DISCLAIMER,
  attachReportMeta,
  buildCaseReport,
  metaFromOutput,
} from "./report";
import type { CaseReport, EvalCase, EvalReport } from "./types";

const here = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv: string[]): { live: boolean; outPath?: string } {
  const live = argv.includes("--live");
  const outFlag = argv.find((arg) => arg.startsWith("--out="));
  return {
    live,
    outPath: outFlag?.slice("--out=".length),
  };
}

function prepareHeuristicEnv(live: boolean): void {
  if (live) return;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.GROQ_API_KEY;
}

function configuredModelLabel(): string {
  const provider = getAIProvider();
  if (provider === "openrouter") return getOpenRouterModel();
  if (provider === "groq") return getGroqModels().join(",");
  return getGeminiModel();
}

function resolveModel(analyzer: string | undefined, output: unknown): string | null {
  const meta = metaFromOutput(output);
  if (meta.model) return meta.model;
  if (analyzer === "heuristic") return null;
  if (analyzer === "openrouter") return getOpenRouterModel();
  if (analyzer === "groq") return getGroqModels()[0] ?? null;
  if (analyzer === "gemini") return getGeminiModel();
  return configuredModelLabel();
}

async function runAnalyzer(testCase: EvalCase): Promise<unknown> {
  const input = testCase.input;
  switch (input.module) {
    case "syadvada":
      return analyzeStatement(input.statement);
    case "nyaya":
      return analyzeArgument(input.argument);
    case "pramana":
      return analyzeClaim(input.claim);
    case "debate":
      return processDebate(input.action, input.school, [
        { role: "user", content: input.message },
      ]);
    case "yoga":
      return analyzeJournal(input.journal);
    case "dharma":
      return analyzeDilemma(input.dilemma, input.option_a, input.option_b);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  prepareHeuristicEnv(args.live);

  const dataset = loadDataset(DATASET_VERSION);
  const cases: CaseReport[] = [];

  for (const testCase of dataset.cases) {
    const started = Date.now();
    try {
      const output = await runAnalyzer(testCase);
      const meta = metaFromOutput(output);
      const evaluation = evaluateCase(testCase, output);
      cases.push(
        buildCaseReport(testCase, {
          evaluation,
          durationMs: Date.now() - started,
          output,
          provider: getAIProvider(),
          model: resolveModel(meta.analyzer, output),
          analyzer: meta.analyzer,
          fallbackReason: meta.fallbackReason,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      cases.push(
        buildCaseReport(testCase, {
          requestError: true,
          flags: [`Analyzer error (for human review): ${message.slice(0, 240)}`],
          criteria: [
            {
              id: "runtime",
              description: "Analyzer threw while evaluating this case.",
              verdict: "error",
              detail: message.slice(0, 240),
              layer: "transport",
            },
          ],
          durationMs: Date.now() - started,
          output: null,
          provider: getAIProvider(),
          model: null,
        }),
      );
    }
  }

  const report: EvalReport = attachReportMeta({
    datasetVersion: dataset.version,
    generatedAt: new Date().toISOString(),
    liveProvider: args.live,
    configuredProvider: getAIProvider(),
    configuredModel: configuredModelLabel(),
    evalMode: "local",
    disclaimer: EVAL_DISCLAIMER,
    cases,
  });

  const reportsDir = join(here, "reports");
  mkdirSync(reportsDir, { recursive: true });
  const stamp = report.generatedAt.replaceAll(":", "-");
  const defaultPath = join(reportsDir, `eval-v1-${stamp}.json`);
  const outPath = args.outPath ? join(process.cwd(), args.outPath) : defaultPath;
  const payload = `${JSON.stringify(report, null, 2)}\n`;
  writeFileSync(outPath, payload, "utf8");
  writeFileSync(join(reportsDir, "latest.json"), payload, "utf8");

  console.info("[eval] dataset", dataset.version);
  console.info("[eval] liveProvider", args.live);
  console.info("[eval] configuredProvider", report.configuredProvider);
  console.info("[eval] summary", report.summary);
  console.info("[eval] report", join(reportsDir, "latest.json"));
  console.info("[eval] disclaimer", EVAL_DISCLAIMER);

  for (const item of cases) {
    if (item.verdict === "pass") continue;
    console.warn(`[eval] ${item.verdict} ${item.id}: ${item.flags.join(" | ") || item.verdict}`);
  }
}

void main();
