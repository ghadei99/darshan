import { topicTokens } from "./knowledge";
import {
  detectExactDuplicate,
  makeArgumentId,
  mergeLedgerEntries,
  type ApparentContradiction,
  type ArgumentLedgerEntry,
  type DebateAdmission,
  type PositionRevision,
  type ProgressAssessment,
} from "./ledger";
import type { SemanticRoundUpdate } from "./schema";
import type { DebateMessage, DebateSchool } from "./types";

export type DebatePhase =
  | "initialization"
  | "thesis_definition"
  | "argument"
  | "objection"
  | "counterargument"
  | "evaluation"
  | "conclusion";

export interface DebateIssue {
  turn: number;
  speaker: DebateMessage["role"];
  text: string;
  topic: string;
  status: "open" | "answered" | "conceded";
}

export interface DebateState {
  question: string;
  thesis: string;
  challengerThesis?: string;
  philosopherThesis?: string;
  school: DebateSchool;
  phase: DebatePhase;
  definitions: Record<string, string>;
  burdenOfProof: string;
  argumentHistory: DebateIssue[];
  evidence: string[];
  objections: DebateIssue[];
  addressedObjections: DebateIssue[];
  unansweredObjections: DebateIssue[];
  counterarguments: DebateIssue[];
  concessions: DebateIssue[];
  contradictions: { earlierTurn: number; laterTurn: number; explanation: string }[];
  resolvedIssues: string[];
  remainingDisagreements: string[];
  repeatedArgument?: { earlierTurn: number; laterTurn: number; topic: string };
  thesisShift?: string;
  suggestConclusion: boolean;
  ledger: ArgumentLedgerEntry[];
  admissions: DebateAdmission[];
  revisions: PositionRevision[];
  semanticContradictions: ApparentContradiction[];
  progress: ProgressAssessment;
  analysisMode: "semantic" | "heuristic";
}

const CONCESSION =
  /\b((?:i|we) (?:can )?concede\b|i agree\b|i can acknowledge that|you (?:are|'re|’re) right|fair point|that(?:'s| is) fair|i withdraw|i accept that|i accept (?:this|the) point|i(?:'ll| will|’ll)? grant (?:you |that |the |this ))\b/i;
const OBJECTION =
  /\?|^\s*(but|however|objection|counterexample)\b|\b(does not|doesn't|cannot|can't)\b/i;
const EVIDENCE =
  /\b(because|evidence|observ\w*|experiment\w*|study|perceiv\w*|experience|scripture|infer\w*)\b/i;
const NEGATION = /\b(no|not|never|cannot|can't|isn't|doesn't|false|reject)\b/i;
const CHANGE =
  /\b(i now think|i change my|i withdraw my|instead i claim|my new thesis)\b/i;

function overlap(a: string, b: string): number {
  const left = topicTokens(a);
  const right = topicTokens(b);
  if (!left.size || !right.size) return 0;
  let common = 0;
  for (const term of left) if (right.has(term)) common++;
  return common / Math.min(left.size, right.size);
}

function topic(text: string): string {
  return [...topicTokens(text)].slice(0, 4).join(", ") || "central claim";
}

function objectionText(text: string): string {
  const questions = text.match(/[^.!?]*\?/g);
  return (questions?.at(-1)?.trim() ?? text.trim()).slice(0, 240);
}

/** Deterministic local fallback tracker. Used when semantic AI state is unavailable. */
export function deriveDebateState(
  school: DebateSchool,
  history: DebateMessage[],
): DebateState {
  const first = history.find((m) => m.role === "user")?.content ?? "";
  const issues: DebateIssue[] = [];
  const objections: DebateIssue[] = [];
  const counterarguments: DebateIssue[] = [];
  const concessions: DebateIssue[] = [];
  const contradictions: DebateState["contradictions"] = [];
  const ledger: ArgumentLedgerEntry[] = [];
  let repeatedArgument: DebateState["repeatedArgument"];
  let thesisShift: string | undefined;
  const evidence: string[] = [];

  history.forEach((message, index) => {
    const turn = index + 1;
    const text = message.content.trim();
    const issue: DebateIssue = {
      turn,
      speaker: message.role,
      text,
      topic: topic(text),
      status: "open",
    };
    issues.push(issue);
    if (EVIDENCE.test(text)) evidence.push(text);
    if (CONCESSION.test(text)) {
      issue.status = "conceded";
      concessions.push(issue);
    }
    // The opening question defines the subject; it is not an unanswered
    // objection merely because it ends in a question mark.
    if (index > 0 && OBJECTION.test(text) && !CONCESSION.test(text)) {
      objections.push({ ...issue, text: objectionText(text) });
    }
    if (index > 0 && !OBJECTION.test(text)) counterarguments.push(issue);
    if (message.role === "user" && index > 0 && CHANGE.test(text)) {
      thesisShift = text;
    }

    ledger.push({
      id: makeArgumentId(turn, message.role, 1),
      speaker: message.role,
      turn,
      proposition: text.slice(0, 220),
      premises: [],
      conclusion: text.slice(0, 220),
      evidence: EVIDENCE.test(text) ? [text.slice(0, 180)] : [],
      relation:
        index === 0
          ? "thesis"
          : CONCESSION.test(text)
            ? "concession"
            : OBJECTION.test(text)
              ? "objection"
              : "counterargument",
      status: CONCESSION.test(text) ? "conceded" : "unanswered",
      confidence: "low",
      excerpt: text.slice(0, 240),
    });

    for (let previous = index - 1; previous >= 0; previous--) {
      const old = history[previous];
      if (old.role !== message.role || overlap(old.content, text) < 0.65) continue;
      const reversed =
        !old.content.includes("?") &&
        !text.includes("?") &&
        !CONCESSION.test(text) &&
        !CHANGE.test(text) &&
        NEGATION.test(old.content.replace(/not only/gi, "")) !==
          NEGATION.test(text.replace(/not only/gi, ""));
      if (reversed) {
        contradictions.push({
          earlierTurn: previous + 1,
          laterTurn: turn,
          explanation:
            "Possible change in polarity on the same topic; ask the speaker to clarify.",
        });
      } else if (message.role === "user") {
        repeatedArgument = {
          earlierTurn: previous + 1,
          laterTurn: turn,
          topic: issue.topic,
        };
      }
      break;
    }
  });

  const exactDup = detectExactDuplicate(history);
  if (exactDup && !repeatedArgument) {
    repeatedArgument = {
      earlierTurn: exactDup.earlierTurn,
      laterTurn: exactDup.laterTurn,
      topic: topic(history[exactDup.laterTurn - 1]?.content ?? ""),
    };
  }

  const unansweredObjections = objections.filter((objection) => {
    return !history
      .slice(objection.turn)
      .some(
        (later) =>
          later.role !== objection.speaker &&
          overlap(later.content, objection.text) >= 0.35 &&
          /\b(because|since|for example|my reason|evidence is|i concede|you are right|i agree|i withdraw)\b/i.test(
            later.content,
          ),
      );
  });
  const addressedObjections = objections.filter(
    (item) => !unansweredObjections.includes(item),
  );
  const resolvedIssues = concessions
    .filter((item) =>
      concessions.some(
        (other) =>
          other.speaker !== item.speaker && overlap(other.text, item.text) >= 0.5,
      ),
    )
    .map((item) => item.topic);
  const phase: DebatePhase =
    history.length === 0
      ? "initialization"
      : first.split(/\s+/).length < 4
        ? "thesis_definition"
        : history.length === 1
          ? "argument"
          : CONCESSION.test(history.at(-1)?.content ?? "")
            ? "evaluation"
            : OBJECTION.test(history.at(-1)?.content ?? "")
              ? "objection"
              : "counterargument";

  const suggestConclusion =
    history.length >= 8 &&
    (history.length >= 16 ||
      (repeatedArgument?.laterTurn ?? 0) >= history.length - 1 ||
      (unansweredObjections.length === 0 && resolvedIssues.length > 0));

  return {
    question: first,
    thesis: thesisShift ?? first,
    school,
    phase,
    definitions: {},
    burdenOfProof:
      "Each participant supports their positive claims; silence is not proof.",
    argumentHistory: issues,
    evidence,
    objections,
    addressedObjections,
    unansweredObjections,
    counterarguments,
    concessions,
    contradictions,
    resolvedIssues,
    remainingDisagreements: objections
      .filter((item) => !resolvedIssues.includes(item.topic))
      .slice(-6)
      .map((item) => item.text),
    repeatedArgument,
    thesisShift,
    suggestConclusion,
    ledger,
    admissions: concessions.map((c) => ({
      turn: c.turn,
      speaker: c.speaker,
      text: c.text,
      kind: "concession" as const,
      scope: c.topic,
    })),
    revisions: thesisShift
      ? [
          {
            turn: history.length,
            speaker: "user",
            previousPosition: first,
            newPosition: thesisShift,
            reason: "Explicit thesis revision marker.",
          },
        ]
      : [],
    semanticContradictions: contradictions.map((c) => ({
      earlierTurn: c.earlierTurn,
      laterTurn: c.laterTurn,
      claimA: history[c.earlierTurn - 1]?.content.slice(0, 160) ?? "",
      claimB: history[c.laterTurn - 1]?.content.slice(0, 160) ?? "",
      kind: "apparent_contradiction" as const,
      explanation: c.explanation,
    })),
    progress: {
      progressing: !suggestConclusion,
      reason: suggestConclusion
        ? "Heuristic check indicates the exchange may be ready to conclude."
        : "Debate is ongoing (heuristic tracking).",
      suggestConclusion,
      conclusionReason: suggestConclusion ? "unproductive_repetition" : "none",
    },
    analysisMode: "heuristic",
  };
}

/** Merge validated AI semantic extraction into deterministic DebateState. */
export function applySemanticUpdate(
  base: DebateState,
  update: SemanticRoundUpdate,
  priorState?: DebateState,
): DebateState {
  const existingLedger = priorState?.ledger ?? base.ledger;
  let ledger = mergeLedgerEntries(existingLedger, update.ledgerEntries);

  if (update.statusUpdates.length > 0) {
    const statusMap = new Map(update.statusUpdates.map((u) => [u.id, u.status]));
    ledger = ledger.map((entry) =>
      statusMap.has(entry.id) ? { ...entry, status: statusMap.get(entry.id)! } : entry,
    );
  }

  const admissionsMap = new Map<string, DebateAdmission>();
  for (const item of priorState?.admissions ?? []) {
    admissionsMap.set(`${item.turn}-${item.speaker}-${item.text.slice(0, 60)}`, item);
  }
  for (const item of update.admissions) {
    admissionsMap.set(`${item.turn}-${item.speaker}-${item.text.slice(0, 60)}`, item);
  }
  const admissions = [...admissionsMap.values()].sort((a, b) => a.turn - b.turn);

  const revisionsMap = new Map<string, PositionRevision>();
  for (const item of priorState?.revisions ?? []) {
    revisionsMap.set(`${item.turn}-${item.speaker}`, item);
  }
  for (const item of update.revisions) {
    revisionsMap.set(`${item.turn}-${item.speaker}`, item);
  }
  const revisions = [...revisionsMap.values()].sort((a, b) => a.turn - b.turn);

  const contradictionsMap = new Map<string, ApparentContradiction>();
  for (const item of priorState?.semanticContradictions ?? []) {
    contradictionsMap.set(`${item.earlierTurn}-${item.laterTurn}`, item);
  }
  for (const item of update.contradictions) {
    contradictionsMap.set(`${item.earlierTurn}-${item.laterTurn}`, item);
  }
  const semanticContradictions = [...contradictionsMap.values()].sort(
    (a, b) => a.earlierTurn - b.earlierTurn || a.laterTurn - b.laterTurn,
  );

  const concessions: DebateIssue[] = admissions
    .filter((a) => a.kind === "concession")
    .map((a) => ({
      turn: a.turn,
      speaker: a.speaker,
      text: a.text,
      topic: a.scope,
      status: "conceded" as const,
    }));

  const objections: DebateIssue[] = ledger
    .filter((entry) => entry.relation === "objection")
    .map((entry) => ({
      turn: entry.turn,
      speaker: entry.speaker,
      text: entry.proposition,
      topic: entry.proposition.slice(0, 80),
      status:
        entry.status === "conceded"
          ? "conceded"
          : entry.status === "resolved" || entry.status === "answered_disputed"
            ? "answered"
            : "open",
    }));

  const unansweredObjections = ledger
    .filter(
      (entry) =>
        entry.relation === "objection" &&
        (entry.status === "unanswered" || entry.status === "partially_answered"),
    )
    .map((entry) => ({
      turn: entry.turn,
      speaker: entry.speaker,
      text: entry.proposition,
      topic: entry.proposition.slice(0, 80),
      status: "open" as const,
    }));

  const addressedObjections = objections.filter(
    (o) => !unansweredObjections.some((u) => u.turn === o.turn && u.text === o.text),
  );

  const contradictions = semanticContradictions
    .filter((c) => c.kind !== "legitimate_clarification")
    .map((c) => ({
      earlierTurn: c.earlierTurn,
      laterTurn: c.laterTurn,
      explanation: c.explanation,
    }));

  const repeatedArgument =
    update.semanticRepetition?.detected &&
    update.semanticRepetition.kind === "unproductive_repetition" &&
    update.semanticRepetition.earlierTurn &&
    update.semanticRepetition.laterTurn
      ? {
          earlierTurn: update.semanticRepetition.earlierTurn,
          laterTurn: update.semanticRepetition.laterTurn,
          topic: update.semanticRepetition.explanation ?? "repeated claim",
        }
      : base.repeatedArgument;

  const latestRevision = revisions.at(-1);
  const suggestConclusion =
    update.progress.suggestConclusion ||
    (update.progress.conclusionReason !== "none" && !update.progress.progressing);

  return {
    ...base,
    question: update.centralQuestion || base.question,
    thesis: update.challengerThesis || base.thesis,
    challengerThesis: update.challengerThesis || priorState?.challengerThesis,
    philosopherThesis: update.philosopherThesis || priorState?.philosopherThesis,
    phase: update.phase,
    objections: objections.length > 0 ? objections : base.objections,
    addressedObjections:
      addressedObjections.length > 0 ? addressedObjections : base.addressedObjections,
    unansweredObjections,
    concessions: concessions.length > 0 ? concessions : base.concessions,
    contradictions,
    resolvedIssues:
      update.resolvedIssues.length > 0 ? update.resolvedIssues : base.resolvedIssues,
    remainingDisagreements:
      update.remainingDisagreements.length > 0
        ? update.remainingDisagreements
        : base.remainingDisagreements,
    repeatedArgument,
    thesisShift: latestRevision?.newPosition ?? base.thesisShift,
    suggestConclusion,
    ledger,
    admissions,
    revisions,
    semanticContradictions,
    progress: update.progress,
    analysisMode: "semantic",
  };
}
