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
import type { DebatePhase } from "./state";
import type { DebateMessage } from "./types";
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

function validTurn(value: unknown, maxTurn: number): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= maxTurn
    ? value
    : undefined;
}

function asSpeaker(value: unknown): "user" | "opponent" {
  if (value === "opponent" || value === "philosopher" || value === "school") return "opponent";
  return "user";
}

function validArgumentReference(id: string, turns: DebateMessage[]): boolean {
  const match = /^arg-t(\d+)-(user|opponent)-(\d+)$/.exec(id);
  if (!match) return false;
  const turn = Number(match[1]);
  return turn >= 1 && turn <= turns.length && Number(match[3]) >= 1 && turns[turn - 1].role === match[2];
}

function referencedTurns(text: string): number[] {
  const references: number[] = [];
  for (const match of text.matchAll(/\bturns?\s+(\d+(?:\s*(?:[-‐‑‒–—,/]|and|&)\s*\d+)*)/giu)) {
    for (const number of match[1].match(/\d+/g) ?? []) references.push(Number(number));
  }
  return references;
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
  history: DebateMessage[],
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

  if (!obj.semanticUpdate || typeof obj.semanticUpdate !== "object" || Array.isArray(obj.semanticUpdate)) {
    throw new Error("Model returned no semantic update");
  }
  const sem = obj.semanticUpdate as Record<string, unknown>;
  const maxTurn = history.length + 1;
  const turnTexts = [...history, { role: "opponent" as const, content: reply }];
  if (!asString(sem.centralQuestion) || !asString(sem.challengerThesis) || !asString(sem.philosopherThesis)) {
    throw new Error("Model omitted required semantic theses");
  }

  const phaseRaw = asString(sem.phase, 40) as DebatePhase;
  const phase: DebatePhase = VALID_PHASES.has(phaseRaw) ? phaseRaw : "argument";

  const rawEntries = Array.isArray(sem.ledgerEntries) ? sem.ledgerEntries : [];
  const seqPerTurn = new Map<string, number>();
  const ledgerEntries: ArgumentLedgerEntry[] = rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 8)
    .map((item): ArgumentLedgerEntry | undefined => {
      const turn = validTurn(item.turn, maxTurn);
      const speaker = asSpeaker(item.speaker);
      if (turn === undefined || turn < maxTurn - 1 || turnTexts[turn - 1]?.role !== speaker) return undefined;
      const excerpt = asString(item.excerpt, 280);
      if (!excerpt || !turnTexts[turn - 1].content.includes(excerpt)) return undefined;
      const key = `${turn}-${speaker}`;
      const seq = (seqPerTurn.get(key) ?? 0) + 1;
      seqPerTurn.set(key, seq);
      const id = makeArgumentId(turn, speaker, seq);
      const relationRaw = asString(item.relation, 30) as ArgumentRelation;
      const statusRaw = asString(item.status, 30) as ArgumentStatus;
      const confRaw = asString(item.confidence, 10) as "high" | "medium" | "low";
      const rawTarget = asString(item.targetArgumentId, 40);
      const targetArgumentId = validArgumentReference(rawTarget, turnTexts) ? rawTarget : undefined;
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
        excerpt,
      };
    })
    .filter((entry): entry is ArgumentLedgerEntry => entry !== undefined && entry.proposition.length > 0)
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
    .filter((item) => validArgumentReference(item.id, turnTexts) && VALID_STATUSES.has(item.status));

  const admissions: DebateAdmission[] = (Array.isArray(sem.admissions) ? sem.admissions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 6)
    .map((item): DebateAdmission | undefined => {
      const turn = validTurn(item.turn, maxTurn);
      const speaker = asSpeaker(item.speaker);
      if (turn === undefined || turnTexts[turn - 1]?.role !== speaker) return undefined;
      return {
        turn,
        speaker,
        text: asString(item.text, 300),
        kind: item.kind === "concession" ? ("concession" as const) : ("admission" as const),
        scope: asString(item.scope, 240) || "limited",
        targetArgumentId: validArgumentReference(asString(item.targetArgumentId, 40), turnTexts)
          ? asString(item.targetArgumentId, 40)
          : undefined,
      };
    })
    .filter((item): item is DebateAdmission => item !== undefined && item.text.length > 0);

  const revisions: PositionRevision[] = (Array.isArray(sem.revisions) ? sem.revisions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 4)
    .map((item): PositionRevision | undefined => {
      const turn = validTurn(item.turn, maxTurn);
      const speaker = asSpeaker(item.speaker);
      if (turn === undefined || turnTexts[turn - 1]?.role !== speaker) return undefined;
      return {
        turn,
        speaker,
        previousPosition: asString(item.previousPosition, 260),
        newPosition: asString(item.newPosition, 260),
        reason: asString(item.reason, 260),
      };
    })
    .filter((item): item is PositionRevision => item !== undefined && item.newPosition.length > 0);

  const contradictions: ApparentContradiction[] = (Array.isArray(sem.contradictions) ? sem.contradictions : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 4)
    .map((item): ApparentContradiction | undefined => {
      const kind =
        item.kind === "direct_contradiction"
          ? ("direct_contradiction" as const)
          : item.kind === "legitimate_clarification"
            ? ("legitimate_clarification" as const)
            : ("apparent_contradiction" as const);
      const earlierTurn = validTurn(item.earlierTurn, maxTurn);
      const laterTurn = validTurn(item.laterTurn, maxTurn);
      if (earlierTurn === undefined || laterTurn === undefined) return undefined;
      return {
        earlierTurn: Math.min(earlierTurn, laterTurn),
        laterTurn: Math.max(earlierTurn, laterTurn),
        claimA: asString(item.claimA, 240),
        claimB: asString(item.claimB, 240),
        kind,
        explanation: asString(item.explanation, 320),
      };
    })
    .filter((item): item is ApparentContradiction => item !== undefined && item.explanation.length > 0 && item.earlierTurn < item.laterTurn);

  const repRaw = (sem.semanticRepetition && typeof sem.semanticRepetition === "object"
    ? sem.semanticRepetition
    : undefined) as Record<string, unknown> | undefined;
  const semanticRepetition = repRaw
    ? {
        detected: Boolean(repRaw.detected),
        earlierTurn: validTurn(repRaw.earlierTurn, maxTurn),
        laterTurn: validTurn(repRaw.laterTurn, maxTurn),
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
  historyOrLength: DebateMessage[] | number,
): EvaluatorModelOutput {
  if (!raw || typeof raw !== "object") {
    throw new Error("Evaluator returned non-object structured output");
  }
  const obj = raw as Record<string, unknown>;
  const history = Array.isArray(historyOrLength) ? historyOrLength : undefined;
  const historyLength = history?.length ?? (historyOrLength as number);
  const summary = asString(obj.summary, 800);
  const verdict = asString(obj.verdict, 800);
  const original_question = asString(obj.original_question, 350);
  if (!summary || !verdict || !original_question) {
    throw new Error("Evaluator output missing required summary, verdict, or original_question");
  }

  const posRaw = (obj.positions && typeof obj.positions === "object" ? obj.positions : {}) as Record<string, unknown>;
  const devRaw = (obj.development && typeof obj.development === "object" ? obj.development : {}) as Record<string, unknown>;

  const validReferences = (item: string, requireTurn = false): boolean => {
      const refs = referencedTurns(item);
      if (requireTurn && refs.length === 0) return false;
      if (!refs.every((n) => n >= 1 && n <= historyLength)) return false;
      if (!history) return true;
      const quotations = [...item.matchAll(/[“"]([^”"]{8,})[”"]/g)].map((match) => match[1]);
      const citedTurns = refs.length > 0
        ? refs.map((turn) => history[turn - 1].content)
        : history.map((turn) => turn.content);
      return quotations.every((quote) => citedTurns.some((content) => content.includes(quote)));
    };
  const filterClaims = (items: string[], requireTurn = false): string[] =>
    items.filter((item) => validReferences(item, requireTurn));
  const explicitConcession = (item: string): boolean => {
    if (!history) return true;
    const refs = referencedTurns(item);
    return refs.some((turn) => /\b(?:i|we)\s+(?:now\s+)?(?:concede|withdraw|retract)|\bi was wrong\b|\byou (?:are|'re|’re) right\b|\bi(?:'ll| will|’ll) grant\b/i.test(history[turn - 1]?.content ?? ""));
  };

  if (![summary, verdict, original_question].every((item) => validReferences(item))) {
    throw new Error("Evaluator cited an invalid turn or transcript quotation");
  }

  const result: EvaluatorModelOutput = {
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
    strongest_arguments: filterClaims(asStringArray(obj.strongest_arguments, 6, 350), true),
    admissions: filterClaims(asStringArray(obj.admissions, 6, 320), true),
    concessions: filterClaims(asStringArray(obj.concessions, 6, 320), true).filter(explicitConcession),
    revisions: filterClaims(asStringArray(obj.revisions, 6, 320), true),
    contradictions: filterClaims(asStringArray(obj.contradictions, 6, 350), true),
    resolved_questions: filterClaims(asStringArray(obj.resolved_questions, 6, 320)),
    unresolved_questions: filterClaims(asStringArray(obj.unresolved_questions, 6, 320)),
    remaining_disagreement: asString(obj.remaining_disagreement, 450) || "Core epistemic premises remain contested.",
    reason_for_ending: asString(obj.reason_for_ending, 260) || "Debate concluded for evaluation.",
    key_points: filterClaims(asStringArray(obj.key_points, 8, 350)),
    strengths_user: asString(obj.strengths_user, 500) || "Challenger pressed substantive objections.",
    strengths_opponent: asString(obj.strengths_opponent, 500) || "Opponent defended the school's premises.",
  };
  if (![result.positions.challenger, result.positions.philosopher,
    result.development.challenger, result.development.philosopher,
    result.remaining_disagreement, result.reason_for_ending,
    result.strengths_user, result.strengths_opponent].every((item) => validReferences(item))) {
    throw new Error("Evaluator cited an invalid turn or transcript quotation");
  }
  return result;
}
