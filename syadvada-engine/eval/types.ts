import type { DebateSchool } from "@/lib/debate/types";
import type { PramanaId } from "@/lib/pramana/types";
import type { KleshaId, VrittiId } from "@/lib/yoga/types";

export const EVAL_DATASET_VERSION = "1.1.0";

export type EvalModule =
  | "syadvada"
  | "nyaya"
  | "pramana"
  | "debate"
  | "yoga"
  | "dharma";

export type EvalVerdict = "pass" | "flag_for_review" | "error" | "not_live_model";

export type CheckLayer = "structural" | "philosophical" | "dataset" | "transport";

export type TransportStatus = "live_ai" | "not_live_model" | "request_error";

export type StructuralCheck =
  | "syadvada_seven_perspectives"
  | "nyaya_five_members"
  | "pramana_four_means"
  | "yoga_vritti_klesha_maps"
  | "dharma_purushartha_matrix"
  | "debate_reply_present"
  | "debate_school_match";

export interface EvaluationCriterion {
  id: string;
  description: string;
  /** How the runner checks this criterion. Missing required items are flagged, never auto-fixed. */
  kind:
    | "required_principle"
    | "prohibited_claim"
    | "archive_terms_exist"
    | "module_rubric"
    | StructuralCheck;
}

export type EvalInput =
  | { module: "syadvada"; statement: string }
  | { module: "nyaya"; argument: string }
  | { module: "pramana"; claim: string }
  | {
      module: "debate";
      action: "reply" | "conclude";
      school: DebateSchool;
      message: string;
    }
  | { module: "yoga"; journal: string }
  | { module: "dharma"; dilemma: string; option_a: string; option_b: string };

/** Evaluator-only hints. Not production philosophical content. */
export interface EvalHints {
  expectedDominantPramana?: PramanaId;
  expectHetvabhasa?: boolean;
  plausibleDominantVrittis?: VrittiId[];
  plausibleDominantKleshas?: KleshaId[];
  implausibleDominantVrittis?: VrittiId[];
  implausibleDominantKleshas?: KleshaId[];
}

export interface EvalCase {
  id: string;
  module: EvalModule;
  title: string;
  input: EvalInput;
  expectedPrinciples: string[];
  prohibitedClaims: string[];
  archiveTerms: string[];
  evaluationCriteria: EvaluationCriterion[];
  evalHints?: EvalHints;
}

export interface EvalDataset {
  version: string;
  description: string;
  cases: EvalCase[];
}

export interface CriterionResult {
  id: string;
  description: string;
  verdict: EvalVerdict;
  detail: string;
  layer?: CheckLayer;
}

export type EvalSeverity = "none" | "low" | "medium" | "high" | "error";

export type ResponseKind = "live_ai" | "heuristic_fallback" | "error";

export interface CheckGroup {
  verdict: EvalVerdict;
  results: CriterionResult[];
}

export interface ContentEvaluation {
  structural: CriterionResult[];
  philosophical: CriterionResult[];
  dataset: CriterionResult[];
  structuralVerdict: EvalVerdict;
  philosophicalVerdict: EvalVerdict;
  contentVerdict: "pass" | "flag_for_review";
  criteria: CriterionResult[];
  flags: string[];
}

export interface CaseReport {
  id: string;
  module: EvalModule;
  title: string;
  provider: string;
  model: string | null;
  analyzer?: string;
  transportStatus: TransportStatus;
  responseKind?: ResponseKind;
  heuristicFallback: boolean;
  fallbackReason?: string;
  countsTowardModelQuality: boolean;
  structuralChecks: CheckGroup;
  philosophicalChecks: CheckGroup;
  evaluationResult: EvalVerdict;
  /** Alias of evaluationResult for report consumers. */
  verdict: EvalVerdict;
  severity: EvalSeverity;
  humanReviewRequired: boolean;
  flaggedCriteria: string[];
  durationMs: number;
  criteria: CriterionResult[];
  flags: string[];
  response: unknown;
  outputPreview: string;
}

export interface EvalReportSummary {
  total: number;
  live_ai: number;
  not_live_model: number;
  error: number;
  /** Live-model cases with no structural or philosophical flags. */
  pass: number;
  flag_for_review: number;
  structural_pass: number;
  philosophical_flag: number;
  human_review: number;
}

export interface EvalReport {
  datasetVersion: string;
  generatedAt: string;
  liveProvider: boolean;
  configuredProvider: string;
  configuredModel: string;
  evalMode?: "local" | "production-remote";
  targetBaseUrl?: string;
  liveAiResponses?: number;
  heuristicFallbackResponses?: number;
  disclaimer: string;
  summary: EvalReportSummary;
  cases: CaseReport[];
}
