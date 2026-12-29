import { retrieveArguments, SCHOOL_PROFILES } from "./knowledge";
import { deriveDebateState } from "./state";
import { SCHOOL_META, type DebateConcludeResponse, type DebateMessage, type DebateSchool } from "./types";

/** Independent, evidence-conservative recap. No school persona participates in judging. */
export function evaluateDebate(school: DebateSchool, history: DebateMessage[]): DebateConcludeResponse {
  const state = deriveDebateState(school, history);
  const argumentsForSchool = retrieveArguments(school, state.question);
  const philosopher = SCHOOL_META[school].label;
  const challengerClaims = history.filter((item) => item.role === "user").map((item) => item.content);
  const schoolClaims = history.filter((item) => item.role === "opponent").map((item) => item.content);
  const unresolved = state.unansweredObjections.map((item) => item.text);
  const concessions = state.concessions.map((item) => `${item.speaker === "user" ? "Challenger" : philosopher}: ${item.text}`);
  const schoolPosition = argumentsForSchool[0]?.proposition ?? SCHOOL_PROFILES[school]?.metaphysics ?? "The school's position in the exchange";
  const verdict = unresolved.length > 0
    ? "The central claim has not been established on shared premises. Important objections remain unanswered; no winner can be inferred from silence."
    : "The exchange has not established a unique winner. The participants may still disagree about acceptable evidence or premises.";

  return {
    summary: `The debate began with: ${state.question}`,
    verdict,
    key_points: [
      `Challenger's position: ${state.thesis}`,
      `${philosopher}'s relevant position: ${schoolPosition}`,
      ...argumentsForSchool.slice(0, 1).map((item) => `School argument: ${item.conclusion}`),
      ...unresolved.slice(0, 2).map((item) => `Open objection: ${item}`),
    ],
    strengths_user: challengerClaims.length > 1 ? `The challenger developed ${challengerClaims.length} turns; their strongest stated claim was: ${challengerClaims.at(-1)}` : `The challenger stated: ${state.thesis}`,
    strengths_opponent: schoolClaims.length ? `${philosopher} argued: ${schoolClaims.at(-1)}` : `No substantive ${philosopher} reply was recorded.`,
    original_question: state.question,
    positions: { challenger: state.thesis, philosopher: schoolPosition },
    concessions,
    resolved_questions: state.resolvedIssues,
    unresolved_questions: unresolved,
    contradictions: state.contradictions.map((item) => `Possible inconsistency between turns ${item.earlierTurn} and ${item.laterTurn}; clarification is needed.`),
    further_study: argumentsForSchool.map((item) => `${item.source.work}: ${item.source.url}`),
    state: { ...state, phase: "conclusion" },
    analyzer: "heuristic",
  };
}
