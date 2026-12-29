import { topicTokens } from "./knowledge";
import type { DebateMessage, DebateSchool } from "./types";

export type DebatePhase = "initialization" | "thesis_definition" | "argument" | "objection" | "counterargument" | "evaluation" | "conclusion";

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
}

const CONCESSION = /\b((?:i|we) (?:can )?concede\b|i agree\b|i can acknowledge that|you (?:are|'re|’re) right|fair point|that(?:'s| is) fair|i withdraw|i accept that|i accept (?:this|the) point|i(?:'ll| will|’ll)? grant (?:you |that |the |this ))\b/i;
const OBJECTION = /\?|^\s*(but|however|objection|counterexample)\b|\b(does not|doesn't|cannot|can't)\b/i;
const EVIDENCE = /\b(because|evidence|observ\w*|experiment\w*|study|perceiv\w*|experience|scripture|infer\w*)\b/i;
const NEGATION = /\b(no|not|never|cannot|can't|isn't|doesn't|false|reject)\b/i;
const CHANGE = /\b(i now think|i change my|i withdraw my|instead i claim|my new thesis)\b/i;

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

/** Conservative local tracker. Signals are provisional; it never adjudicates truth from keywords. */
export function deriveDebateState(school: DebateSchool, history: DebateMessage[]): DebateState {
  const first = history.find((m) => m.role === "user")?.content ?? "";
  const issues: DebateIssue[] = [];
  const objections: DebateIssue[] = [];
  const counterarguments: DebateIssue[] = [];
  const concessions: DebateIssue[] = [];
  const contradictions: DebateState["contradictions"] = [];
  let repeatedArgument: DebateState["repeatedArgument"];
  let thesisShift: string | undefined;
  const evidence: string[] = [];

  history.forEach((message, index) => {
    const text = message.content.trim();
    const issue: DebateIssue = { turn: index + 1, speaker: message.role, text, topic: topic(text), status: "open" };
    issues.push(issue);
    if (EVIDENCE.test(text)) evidence.push(text);
    if (CONCESSION.test(text)) {
      issue.status = "conceded";
      concessions.push(issue);
    }
    // The opening question defines the subject; it is not an unanswered
    // objection merely because it ends in a question mark.
    if (index > 0 && OBJECTION.test(text) && !CONCESSION.test(text)) objections.push({ ...issue, text: objectionText(text) });
    if (index > 0 && !OBJECTION.test(text)) counterarguments.push(issue);
    if (message.role === "user" && index > 0 && CHANGE.test(text)) thesisShift = text;

    // Repeat and contradiction checks are advisory. A changed polarity alone is
    // insufficient; the statements must also share a substantive topic.
    for (let previous = index - 1; previous >= 0; previous--) {
      const old = history[previous];
      if (old.role !== message.role || overlap(old.content, text) < 0.65) continue;
      const reversed = !old.content.includes("?") && !text.includes("?") && !CONCESSION.test(text) && !CHANGE.test(text) &&
        NEGATION.test(old.content.replace(/not only/gi, "")) !== NEGATION.test(text.replace(/not only/gi, ""));
      if (reversed) {
        contradictions.push({ earlierTurn: previous + 1, laterTurn: index + 1, explanation: "Possible change in polarity on the same topic; ask the speaker to clarify." });
      } else if (message.role === "user") {
        repeatedArgument = { earlierTurn: previous + 1, laterTurn: index + 1, topic: issue.topic };
      }
      break;
    }
  });

  const unansweredObjections = objections.filter((objection) => {
    return !history.slice(objection.turn).some((later) => later.role !== objection.speaker &&
      overlap(later.content, objection.text) >= 0.35 &&
      /\b(because|since|for example|my reason|evidence is|i concede|you are right|i agree|i withdraw)\b/i.test(later.content));
  });
  const addressedObjections = objections.filter((item) => !unansweredObjections.includes(item));
  const resolvedIssues = concessions.filter((item) => concessions.some((other) => other.speaker !== item.speaker && overlap(other.text, item.text) >= 0.5)).map((item) => item.topic);
  const phase: DebatePhase = history.length === 0 ? "initialization" :
    first.split(/\s+/).length < 4 ? "thesis_definition" :
    history.length === 1 ? "argument" :
    CONCESSION.test(history.at(-1)?.content ?? "") ? "evaluation" :
    OBJECTION.test(history.at(-1)?.content ?? "") ? "objection" : "counterargument";

  return {
    question: first,
    thesis: thesisShift ?? first,
    school,
    phase,
    definitions: {},
    burdenOfProof: "Each participant supports their positive claims; silence is not proof.",
    argumentHistory: issues,
    evidence,
    objections,
    addressedObjections,
    unansweredObjections,
    counterarguments,
    concessions,
    contradictions,
    resolvedIssues,
    remainingDisagreements: objections.filter((item) => !resolvedIssues.includes(item.topic)).slice(-6).map((item) => item.text),
    repeatedArgument,
    thesisShift,
    suggestConclusion: history.length >= 8 && (history.length >= 16 || (repeatedArgument?.laterTurn ?? 0) >= history.length - 1 || (unansweredObjections.length === 0 && resolvedIssues.length > 0)),
  };
}
