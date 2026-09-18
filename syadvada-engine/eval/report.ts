import { flattenOutput } from "./text";
import type {
  CaseReport,
  CheckGroup,
  ContentEvaluation,
  CriterionResult,
  EvalCase,
  EvalReport,
  EvalReportSummary,
  EvalSeverity,
  EvalVerdict,
  ResponseKind,
  TransportStatus,
} from "./types";

export const EVAL_DISCLAIMER =
  "An automated pass is not proof of philosophical correctness. It only means the output did not trip the current mechanical checks. Potential philosophical issues still require human review. Heuristic fallbacks are not evidence of live-model quality.";

export function previewOutput(output: unknown): string {
  const text = flattenOutput(output);
  return text.length > 800 ? `${text.slice(0, 797)}...` : text;
}

export function severityFor(
  verdict: EvalVerdict,
  criteria: CriterionResult[],
): EvalSeverity {
  if (verdict === "error") return "error";
  if (verdict === "not_live_model") return "low";
  if (verdict === "pass") return "none";

  const flagged = criteria.filter((item) => item.verdict === "flag_for_review");
  if (
    flagged.some(
      (item) =>
        item.layer === "philosophical" ||
        item.id.includes("banned") ||
        item.id.includes("no-") ||
        item.description.toLowerCase().includes("prohibited"),
    )
  ) {
    return "high";
  }
  return "medium";
}

export function metaFromOutput(output: unknown): {
  analyzer?: string;
  fallbackReason?: string;
  model: string | null;
} {
  const record =
    output && typeof output === "object"
      ? (output as Record<string, unknown>)
      : null;
  const analyzer = typeof record?.analyzer === "string" ? record.analyzer : undefined;
  const fallbackReason =
    typeof record?.fallbackReason === "string" ? record.fallbackReason : undefined;
  const model =
    typeof record?.model === "string" && record.model.trim()
      ? record.model
      : null;
  return { analyzer, fallbackReason, model };
}

export function isHeuristicFallback(analyzer?: string, fallbackReason?: string): boolean {
  return analyzer === "heuristic" || Boolean(fallbackReason);
}

export function isLiveAnalyzer(analyzer?: string, fallbackReason?: string): boolean {
  if (isHeuristicFallback(analyzer, fallbackReason)) return false;
  return analyzer === "gemini" || analyzer === "openrouter" || analyzer === "groq";
}

export function transportStatusFor(args: {
  requestError?: boolean;
  analyzer?: string;
  fallbackReason?: string;
}): TransportStatus {
  if (args.requestError) return "request_error";
  if (isHeuristicFallback(args.analyzer, args.fallbackReason)) return "not_live_model";
  if (isLiveAnalyzer(args.analyzer, args.fallbackReason)) return "live_ai";
  return "not_live_model";
}

function responseKindFor(status: TransportStatus): ResponseKind {
  if (status === "request_error") return "error";
  if (status === "not_live_model") return "heuristic_fallback";
  return "live_ai";
}

function emptyGroup(verdict: EvalVerdict = "pass"): CheckGroup {
  return { verdict, results: [] };
}

export function summarizeReport(cases: CaseReport[]): EvalReportSummary {
  const live = cases.filter((item) => item.transportStatus === "live_ai");
  return {
    total: cases.length,
    live_ai: live.length,
    not_live_model: cases.filter((item) => item.transportStatus === "not_live_model").length,
    error: cases.filter((item) => item.transportStatus === "request_error" || item.verdict === "error").length,
    pass: live.filter((item) => item.evaluationResult === "pass").length,
    flag_for_review: live.filter((item) => item.evaluationResult === "flag_for_review").length,
    structural_pass: live.filter((item) => item.structuralChecks.verdict === "pass").length,
    philosophical_flag: live.filter((item) => item.philosophicalChecks.verdict === "flag_for_review").length,
    human_review: cases.filter((item) => item.humanReviewRequired).length,
  };
}

export function buildCaseReport(
  testCase: EvalCase,
  extra: {
    evaluation?: ContentEvaluation;
    verdict?: EvalVerdict;
    criteria?: CriterionResult[];
    flags?: string[];
    durationMs: number;
    output: unknown;
    provider: string;
    model: string | null;
    analyzer?: string;
    fallbackReason?: string;
    requestError?: boolean;
  },
): CaseReport {
  const transportStatus = transportStatusFor({
    requestError: extra.requestError,
    analyzer: extra.analyzer,
    fallbackReason: extra.fallbackReason,
  });
  const heuristicFallback = isHeuristicFallback(extra.analyzer, extra.fallbackReason);
  const evaluation = extra.evaluation;
  const structuralChecks = evaluation
    ? { verdict: evaluation.structuralVerdict, results: evaluation.structural }
    : emptyGroup(extra.requestError ? "error" : "pass");
  const philosophicalChecks = evaluation
    ? { verdict: evaluation.philosophicalVerdict, results: evaluation.philosophical }
    : emptyGroup(extra.requestError ? "error" : "pass");

  let evaluationResult: EvalVerdict;
  if (extra.requestError) {
    evaluationResult = "error";
  } else if (transportStatus === "not_live_model") {
    evaluationResult = "not_live_model";
  } else if (evaluation) {
    evaluationResult = evaluation.contentVerdict;
  } else {
    evaluationResult = extra.verdict ?? "error";
  }

  const criteria =
    extra.criteria ??
    evaluation?.criteria ??
    [
      {
        id: "runtime",
        description: "Request failed before content checks.",
        verdict: "error" as const,
        detail: extra.flags?.[0] ?? "error",
        layer: "transport" as const,
      },
    ];
  const flags = extra.flags ?? evaluation?.flags ?? [];
  const flaggedCriteria = criteria
    .filter((item) => item.verdict === "flag_for_review" || item.verdict === "error")
    .map((item) => `${item.id}: ${item.detail}`);

  const humanReviewRequired =
    transportStatus === "live_ai" &&
    (evaluationResult === "flag_for_review" || evaluationResult === "error");

  return {
    id: testCase.id,
    module: testCase.module,
    title: testCase.title,
    provider: extra.provider,
    model: extra.model,
    analyzer: extra.analyzer,
    transportStatus,
    responseKind: responseKindFor(transportStatus),
    heuristicFallback,
    fallbackReason: extra.fallbackReason,
    countsTowardModelQuality: transportStatus === "live_ai" && evaluationResult !== "error",
    structuralChecks,
    philosophicalChecks,
    evaluationResult,
    verdict: evaluationResult,
    severity: severityFor(evaluationResult, criteria),
    humanReviewRequired,
    flaggedCriteria,
    durationMs: extra.durationMs,
    criteria,
    flags,
    response: extra.output,
    outputPreview: extra.output ? previewOutput(extra.output) : "",
  };
}

export function attachReportMeta(
  report: Omit<EvalReport, "summary"> & { cases: CaseReport[] },
): EvalReport {
  const summary = summarizeReport(report.cases);
  return {
    ...report,
    liveAiResponses: summary.live_ai,
    heuristicFallbackResponses: summary.not_live_model,
    summary,
  };
}
