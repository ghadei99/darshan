/**
 * HTTP-only evaluator for the deployed Darshana Suite.
 * Does not load .env / .env.local and does not import production analyzers.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { evaluateCase } from "./checks";
import { DATASET_VERSION, loadDataset } from "./dataset";
import {
  EVAL_DISCLAIMER,
  attachReportMeta,
  buildCaseReport,
  metaFromOutput,
} from "./report";
import type { CaseReport, EvalCase, EvalInput, EvalReport } from "./types";

const here = dirname(fileURLToPath(import.meta.url));

const DEFAULT_PRODUCTION_BASE = "https://darshana-suite.vercel.app";
const REQUEST_TIMEOUT_MS = 90_000;

function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .replace(/sk-or-v1-[0-9A-Za-z_-]+/g, "[redacted]")
    .replace(/gsk_[0-9A-Za-z_-]+/g, "[redacted]")
    .replace(/(api[_-]?key|authorization|bearer)\s*[:=]\s*\S+/gi, "$1=[redacted]");
}

function productionBaseUrl(): string {
  const raw = process.env.DARSHANA_EVAL_BASE_URL?.trim();
  if (!raw) return DEFAULT_PRODUCTION_BASE;
  return raw.replace(/\/+$/, "");
}

function endpointFor(input: EvalInput): { path: string; body: Record<string, unknown> } {
  switch (input.module) {
    case "syadvada":
      return {
        path: "/api/syadvada/analyze",
        body: { statement: input.statement },
      };
    case "nyaya":
      return {
        path: "/api/nyaya/analyze",
        body: { argument: input.argument },
      };
    case "pramana":
      return {
        path: "/api/pramana",
        body: { claim: input.claim },
      };
    case "debate":
      return {
        path: "/api/debate",
        body: {
          action: input.action,
          school: input.school,
          message: input.message,
          history: [],
        },
      };
    case "yoga":
      return {
        path: "/api/yoga-analyzer",
        body: { journal: input.journal },
      };
    case "dharma":
      return {
        path: "/api/dharma",
        body: {
          dilemma: input.dilemma,
          option_a: input.option_a,
          option_b: input.option_b,
        },
      };
  }
}

async function callProductionApi(
  baseUrl: string,
  testCase: EvalCase,
): Promise<unknown> {
  const { path, body } = endpointFor(testCase.input);
  const url = `${baseUrl}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data: unknown = await response.json().catch(() => ({
      error: `Non-JSON response (HTTP ${response.status})`,
    }));

    if (!response.ok) {
      const err =
        data && typeof data === "object" && "error" in data
          ? String((data as { error: unknown }).error)
          : `HTTP ${response.status}`;
      throw new Error(redactSecrets(err));
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

function providerFromAnalyzer(analyzer: string | undefined): string {
  if (analyzer === "gemini" || analyzer === "openrouter" || analyzer === "groq") {
    return analyzer;
  }
  if (analyzer === "heuristic") return "heuristic";
  return "unknown";
}

async function main(): Promise<void> {
  const baseUrl = productionBaseUrl();
  const dataset = loadDataset(DATASET_VERSION);
  const cases: CaseReport[] = [];

  console.info("[eval:production] baseUrl", baseUrl);
  console.info("[eval:production] dataset", dataset.version);
  console.info("[eval:production] cases", dataset.cases.length);

  for (const testCase of dataset.cases) {
    const started = Date.now();
    try {
      const output = await callProductionApi(baseUrl, testCase);
      const meta = metaFromOutput(output);
      const evaluation = evaluateCase(testCase, output);
      const reportCase = buildCaseReport(testCase, {
        evaluation,
        durationMs: Date.now() - started,
        output,
        provider: providerFromAnalyzer(meta.analyzer),
        model: meta.model,
        analyzer: meta.analyzer,
        fallbackReason: meta.fallbackReason,
      });

      console.info(
        `[eval:production] ${testCase.id} analyzer=${meta.analyzer ?? "unknown"} model=${meta.model ?? "n/a"} transport=${reportCase.transportStatus} verdict=${reportCase.verdict}`,
      );

      cases.push(reportCase);
    } catch (error) {
      const message = redactSecrets(
        error instanceof Error ? error.message : String(error),
      );
      console.warn(`[eval:production] error ${testCase.id}: ${message.slice(0, 200)}`);
      cases.push(
        buildCaseReport(testCase, {
          requestError: true,
          flags: [`Production API error (for human review): ${message.slice(0, 240)}`],
          criteria: [
            {
              id: "runtime",
              description: "Deployed API request failed.",
              verdict: "error",
              detail: message.slice(0, 240),
              layer: "transport",
            },
          ],
          durationMs: Date.now() - started,
          output: null,
          provider: "unknown",
          model: null,
        }),
      );
    }
  }

  const report: EvalReport = attachReportMeta({
    datasetVersion: dataset.version,
    generatedAt: new Date().toISOString(),
    liveProvider: true,
    configuredProvider: "production-deployed",
    configuredModel: "server-configured",
    evalMode: "production-remote",
    targetBaseUrl: baseUrl,
    disclaimer: EVAL_DISCLAIMER,
    cases,
  });

  const payload = `${JSON.stringify(report, null, 2)}\n`;

  const reportsDir = join(here, "reports");
  mkdirSync(reportsDir, { recursive: true });
  const stamp = report.generatedAt.replaceAll(":", "-");
  writeFileSync(join(reportsDir, `eval-production-v1-${stamp}.json`), payload, "utf8");
  writeFileSync(join(reportsDir, "production-latest.json"), payload, "utf8");

  console.info("[eval:production] summary", report.summary);
  console.info("[eval:production] liveAiResponses", report.summary.live_ai);
  console.info("[eval:production] heuristicFallbackResponses", report.summary.not_live_model);
  console.info("[eval:production] structural_pass", report.summary.structural_pass);
  console.info("[eval:production] philosophical_flag", report.summary.philosophical_flag);
  console.info("[eval:production] human_review", report.summary.human_review);
  console.info("[eval:production] report", join(reportsDir, "production-latest.json"));
  console.info("[eval:production] disclaimer", EVAL_DISCLAIMER);

  for (const item of cases) {
    if (item.verdict === "pass") continue;
    console.warn(
      `[eval:production] ${item.verdict} ${item.id}: ${item.flags.join(" | ") || item.verdict}`,
    );
  }
}

void main();
