import {
  makeArgumentId,
  type ApparentContradiction,
  type ArgumentLedgerEntry,
  type ArgumentRelation,
  type ArgumentStatus,
  type ConclusionTriggerReason,
  type DebateAdmission,
  type PositionRevision,
  type ProgressAssessment,
} from "./ledger";
import type { DebatePhase, DebateState } from "./state";
import type { DebateSchool } from "./types";
import { unwrapSpokenReply } from "./unwrap-reply";

const VALID_PHASES = new Set<DebatePhase>([
  "initialization",
  "thesis_definition",
  "argument",
  "objection",
  "counterargument",
  "evaluation",
  "conclusion",
]);

const VALID_STATUSES = new Set<ArgumentStatus>([
  "unanswered",
  "partially_answered",
  "answered_disputed",
  "conceded",
  "revised",
  "resolved",
]);

const VALID_RELATIONS = new Set<ArgumentRelation>([
  "thesis",
  "support",
  "objection",
  "response",
  "counterargument",
  "concession",
  "revision",
]);

const VALID_CONFIDENCE = new Set<"high" | "medium" | "low">(["high", "medium", "low"]);

const VALID_CONCLUSION_REASONS = new Set<ConclusionTriggerReason>([
  "thesis_resolved",
  "significant_concession",
  "epistemological_stalemate",
  "unproductive_repetition",
  "none",
]);

function asString(value: unknown, maxLen = 600): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function asStringArray(value: unknown, limit = 8, maxLen = 400): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asString(item, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, limit);
}

function clampTurn(value: unknown, maxTurn: number): number {
  const num = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : maxTurn;
  return Math.max(1, Math.min(maxTurn, num));
}

function asSpeaker(value: unknown): "user" | "opponent" {
  if (value === "opponent" || value === "philosopher" || value === "school") return "opponent";
  return "user";
}

export interface SemanticRoundUpdate {
  centralQuestion: string;
  challengerThesis: string;
  philosopherThesis: string;
  phase: DebatePhase;
  ledgerEntries: ArgumentLedgerEntry[];
  statusUpdates: Array<{ id: string; status: ArgumentStatus }>;
  admissions: DebateAdmission[];
  revisions: PositionRevision[];
  contradictions: ApparentContradiction[];
  semanticRepetition?: {
    detected: boolean;
    earlierTurn?: number;
    laterTurn?: number;
    kind: "none" | "unproductive_repetition" | "legitimate_reassertion";
    explanation?: string;
  };
  resolvedIssues: string[];
  remainingDisagreements: string[];
  progress: ProgressAssessment;
}

export interface RoundModelOutput {
  reply: string;
  semanticUpdate: SemanticRoundUpdate;
}

export function validateRoundModelOutput(
  raw: unknown,
  maxTurn: number,
): RoundModelOutput {
  if (!raw || typeof raw !== "object") {
    throw new Error("Model returned non-object structured round output");
  }
  const obj = raw as Record<string, unknown>;
  const rawReply = asString(obj.reply, 3000);
  const reply = unwrapSpokenReply(rawReply);
  if (!reply) {
    throw new Error("Model returned empty 'reply' in structured round output");
  }

  const sem = (obj.semanticUpdate && typeof obj.semanticUpdate === "object"
    ? obj.semanticUpdate
    : {}) as Record<string, unknown>;

  const phaseRaw = asString(sem.phase, 40) as DebatePhase;
  const phase: DebatePhase = VALID_PHASES.has(phaseRaw) ? phaseRaw : "argument";

  const rawEntries = Array.isArray(sem.ledgerEntries) ? sem.ledgerEntries : [];
  const seqPerTurn = new Map<string, number>();
  const ledgerEntries: ArgumentLedgerEntry[] = rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 8)
    .map((item) => {
      const turn = clampTurn(item.turn, maxTurn);
      const speaker = asSpeaker(item.speaker);
      const key = `${turn}-${speaker}`;
      const seq = (seqPerTurn.get(key) ?? 0) + 1;
      seqPerTurn.set(key, seq);
      const id = asString(item.id, 40) || makeArgumentId(turn, speaker, seq);
      const relationRaw = asString(item.relation, 30) as ArgumentRelation;
      const statusRaw = asString(item.status, 30) as ArgumentStatus;
      const confRaw = asString(item.confidence, 10) as "high" | "medium" | "low";
      const targetArgumentId = asString(item.targetArgumentId, 40) || undefined;
      return {
        id,
        speaker,
        turn,
        proposition: asString(item.proposition, 320) || asString(item.conclusion, 320),
        premises: asStringArray(item.premises, 5, 280),
        conclusion: asString(item.conclusion, 320) || asString(item.proposition, 320),
        evidence: asStringArray(item.evidence, 4, 240),
        targetArgumentId,
        relation: VALID_RELATIONS.has(relationRaw) ? relationRaw : "argument" as ArgumentRelation,
        status: VALID_STATUSES.has(statusRaw) ? statusRaw : "unanswered",
        confidence: VALID_CONFIDENCE.has(confRaw) ? confRaw : "medium",
        excerpt: asString(item.excerpt, 280),
      };
    })
    .filter((entry) => entry.proposition.length > 0)
    .map((entry) => ({
      ...entry,
      relation: VALID_RELATIONS.has(entry.relation) ? entry.relation : "support",
    }));

  const statusUpdates = (Array.isArray(sem.statusUpdates) ? sem.statusUpdates : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: asString(item.id, 40),
      status: asString(item.status, 30) as ArgumentStatus,
    }))
    .filter((item) => item.id.length > 0 && VALID_STATUSES.has(item.status));

  const admissions: DebateAdmission[] = (Array.isArray(sem.admissions) ? sem.admissions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 6)
    .map((item) => ({
      turn: clampTurn(item.turn, maxTurn),
      speaker: asSpeaker(item.speaker),
      text: asString(item.text, 300),
      kind: item.kind === "concession" ? ("concession" as const) : ("admission" as const),
      scope: asString(item.scope, 240) || "limited",
      targetArgumentId: asString(item.targetArgumentId, 40) || undefined,
    }))
    .filter((item) => item.text.length > 0);

  const revisions: PositionRevision[] = (Array.isArray(sem.revisions) ? sem.revisions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 4)
    .map((item) => ({
      turn: clampTurn(item.turn, maxTurn),
      speaker: asSpeaker(item.speaker),
      previousPosition: asString(item.previousPosition, 260),
      newPosition: asString(item.newPosition, 260),
      reason: asString(item.reason, 260),
    }))
    .filter((item) => item.newPosition.length > 0);

  const contradictions: ApparentContradiction[] = (Array.isArray(sem.contradictions) ? sem.contradictions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 4)
    .map((item) => {
      const kind =
        item.kind === "direct_contradiction"
          ? ("direct_contradiction" as const)
          : item.kind === "legitimate_clarification"
            ? ("legitimate_clarification" as const)
            : ("apparent_contradiction" as const);
      const earlierTurn = clampTurn(item.earlierTurn, maxTurn);
      const laterTurn = clampTurn(item.laterTurn, maxTurn);
      return {
        earlierTurn: Math.min(earlierTurn, laterTurn),
        laterTurn: Math.max(earlierTurn, laterTurn),
        claimA: asString(item.claimA, 240),
        claimB: asString(item.claimB, 240),
        kind,
        explanation: asString(item.explanation, 320),
      };
    })
    .filter((item) => item.explanation.length > 0 && item.earlierTurn < item.laterTurn);

  const repRaw = (sem.semanticRepetition && typeof sem.semanticRepetition === "object"
    ? sem.semanticRepetition
    : undefined) as Record<string, unknown> | undefined;
  const semanticRepetition = repRaw
    ? {
        detected: Boolean(repRaw.detected),
        earlierTurn: repRaw.earlierTurn !== undefined ? clampTurn(repRaw.earlierTurn, maxTurn) : undefined,
        laterTurn: repRaw.laterTurn !== undefined ? clampTurn(repRaw.laterTurn, maxTurn) : undefined,
        kind:
          repRaw.kind === "unproductive_repetition"
            ? ("unproductive_repetition" as const)
            : repRaw.kind === "legitimate_reassertion"
              ? ("legitimate_reassertion" as const)
              : ("none" as const),
        explanation: asString(repRaw.explanation, 260) || undefined,
      }
    : undefined;

  const progRaw = (sem.progress && typeof sem.progress === "object"
    ? sem.progress
    : {}) as Record<string, unknown>;
  const reasonCode = asString(progRaw.conclusionReason, 40) as ConclusionTriggerReason;
  const progress: ProgressAssessment = {
    progressing: progRaw.progressing !== false,
    reason: asString(progRaw.reason, 280) || "Exchange is developing.",
    suggestConclusion: Boolean(progRaw.suggestConclusion),
    conclusionReason: VALID_CONCLUSION_REASONS.has(reasonCode) ? reasonCode : "none",
  };

  return {
    reply,
    semanticUpdate: {
      centralQuestion: asString(sem.centralQuestion, 300),
      challengerThesis: asString(sem.challengerThesis, 320),
      philosopherThesis: asString(sem.philosopherThesis, 320),
      phase,
      ledgerEntries,
      statusUpdates,
      admissions,
      revisions,
      contradictions,
      semanticRepetition,
      resolvedIssues: asStringArray(sem.resolvedIssues, 6, 260),
      remainingDisagreements: asStringArray(sem.remainingDisagreements, 6, 280),
      progress,
    },
  };
}

export interface EvaluatorModelOutput {
  summary: string;
  verdict: string;
  original_question: string;
  positions: { challenger: string; philosopher: string };
  development: { challenger: string; philosopher: string };
  strongest_arguments: string[];
  admissions: string[];
  concessions: string[];
  revisions: string[];
  contradictions: string[];
  resolved_questions: string[];
  unresolved_questions: string[];
  remaining_disagreement: string;
  reason_for_ending: string;
  key_points: string[];
  strengths_user: string;
  strengths_opponent: string;
}

export function validateEvaluatorOutput(
  raw: unknown,
  historyLength: number,
): EvaluatorModelOutput {
  if (!raw || typeof raw !== "object") {
    throw new Error("Evaluator returned non-object structured output");
  }
  const obj = raw as Record<string, unknown>;
  const summary = asString(obj.summary, 800);
  const verdict = asString(obj.verdict, 800);
  const original_question = asString(obj.original_question, 350);
  if (!summary || !verdict || !original_question) {
    throw new Error("Evaluator output missing required summary, verdict, or original_question");
  }

  const posRaw = (obj.positions && typeof obj.positions === "object" ? obj.positions : {}) as Record<string, unknown>;
  const devRaw = (obj.development && typeof obj.development === "object" ? obj.development : {}) as Record<string, unknown>;

  const filterOutOfBoundsTurns = (items: string[]): string[] =>
    items.filter((item) => {
      const refs = [...item.matchAll(/\bturn\s+(\d+)\b/gi)];
      return refs.every((m) => {
        const n = Number(m[1]);
        return n >= 1 && n <= historyLength;
      });
    });

  return {
    summary,
    verdict,
    original_question,
    positions: {
      challenger: asString(posRaw.challenger, 400) || "Challenger's position in the debate.",
      philosopher: asString(posRaw.philosopher, 400) || "School's position in the debate.",
    },
    development: {
      challenger: asString(devRaw.challenger, 500) || "Developed across the exchange.",
      philosopher: asString(devRaw.philosopher, 500) || "Responded to objections across the exchange.",
    },
    strongest_arguments: filterOutOfBoundsTurns(asStringArray(obj.strongest_arguments, 6, 350)),
    admissions: filterOutOfBoundsTurns(asStringArray(obj.admissions, 6, 320)),
    concessions: filterOutOfBoundsTurns(asStringArray(obj.concessions, 6, 320)),
    revisions: filterOutOfBoundsTurns(asStringArray(obj.revisions, 6, 320)),
    contradictions: filterOutOfBoundsTurns(asStringArray(obj.contradictions, 6, 350)),
    resolved_questions: filterOutOfBoundsTurns(asStringArray(obj.resolved_questions, 6, 320)),
    unresolved_questions: filterOutOfBoundsTurns(asStringArray(obj.unresolved_questions, 6, 320)),
    remaining_disagreement: asString(obj.remaining_disagreement, 450) || "Core epistemic premises remain contested.",
    reason_for_ending: asString(obj.reason_for_ending, 260) || "Debate concluded for evaluation.",
    key_points: filterOutOfBoundsTurns(asStringArray(obj.key_points, 8, 350)),
    strengths_user: asString(obj.strengths_user, 500) || "Challenger pressed substantive objections.",
    strengths_opponent: asString(obj.strengths_opponent, 500) || "Opponent defended the school's premises.",
  };
}

export function sanitizePriorState(
  raw: unknown,
  school: DebateSchool,
  historyLength: number,
): DebateState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  if (obj.school !== school) return undefined;
  const ledgerRaw = Array.isArray(obj.ledger) ? obj.ledger : [];
  const ledger: ArgumentLedgerEntry[] = ledgerRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .filter((item) => typeof item.turn === "number" && item.turn >= 1 && item.turn <= historyLength)
    .slice(0, 40)
    .map((item) => ({
      id: asString(item.id, 40) || makeArgumentId(item.turn as number, asSpeaker(item.speaker), 1),
      speaker: asSpeaker(item.speaker),
      turn: item.turn as number,
      proposition: asString(item.proposition, 320),
      premises: asStringArray(item.premises, 5, 280),
      conclusion: asString(item.conclusion, 320),
      evidence: asStringArray(item.evidence, 4, 240),
      targetArgumentId: asString(item.targetArgumentId, 40) || undefined,
      relation: VALID_RELATIONS.has(item.relation as ArgumentRelation) ? (item.relation as ArgumentRelation) : "support",
      status: VALID_STATUSES.has(item.status as ArgumentStatus) ? (item.status as ArgumentStatus) : "unanswered",
      confidence: VALID_CONFIDENCE.has(item.confidence as "high" | "medium" | "low") ? (item.confidence as "high" | "medium" | "low") : "medium",
      excerpt: asString(item.excerpt, 280),
    }))
    .filter((e) => e.proposition.length > 0);

  return {
    ...(obj as unknown as DebateState),
    school,
    ledger,
  };
}
