import { generateJson } from "@/lib/ai/generate";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import { retrieveArguments, SCHOOL_PROFILES } from "./knowledge";
import { validateEvaluatorOutput } from "./schema";
import { deriveDebateState, type DebateState } from "./state";
import {
  SCHOOL_META,
  type DebateConcludeResponse,
  type DebateMessage,
  type DebateSchool,
} from "./types";

function formatNumberedTranscript(
  history: DebateMessage[],
  philosopherLabel: string,
): string {
  return history
    .map(
      (item, index) =>
        `[Turn ${index + 1} | ${item.role === "user" ? "Challenger" : philosopherLabel}]: ${item.content}`,
    )
    .join("\n\n");
}

/**
 * Independent, school-neutral semantic evaluator.
 * Runs as a dedicated AI evaluation request when the debate concludes.
 */
export async function evaluateDebateSemantic(
  school: DebateSchool,
  history: DebateMessage[],
  _priorState?: DebateState,
): Promise<DebateConcludeResponse> {
  void _priorState;
  // A client can edit its cached state. The judge must see only the supplied
  // transcript and state independently reconstructed from that transcript.
  const baseState = deriveDebateState(school, history);
  const philosopher = SCHOOL_META[school].label;
  const argumentsForSchool = retrieveArguments(
    school,
    `${baseState.question} ${history.map((h) => h.content).slice(0, 3).join(" ")}`,
  );

  const systemInstruction = `You are an independent, school-neutral philosophical evaluator judging a classical Indian philosophy debate.
No school persona participates in this evaluation.

Analyze the numbered transcript carefully and return a valid JSON object with these exact keys:
- "original_question": string (concise central philosophical question—do NOT copy the raw opening message verbatim if it is long or conversational)
- "positions": { "challenger": string, "philosopher": string } (concise philosophical theses, reflecting any revisions)
- "development": { "challenger": string, "philosopher": string } (how each side's position evolved across turns)
- "strongest_arguments": string[] (concise strongest arguments with Turn N references)
- "admissions": string[] (explicit admissions/acknowledgements such as practical usefulness or fallibility, with Turn N references; distinct from full concessions)
- "concessions": string[] (genuine philosophical concessions narrowing or yielding a contested claim, with Turn N references)
- "revisions": string[] (explicit changes or refinements of position, with Turn N references)
- "contradictions": string[] (apparent contradictions or unresolved tensions between turns, clearly distinguishing genuine contradictions from legitimate clarifications, with Turn N references)
- "resolved_questions": string[] (issues genuinely settled on shared premises)
- "unresolved_questions": string[] (open objections or disputed premises, with Turn N references)
- "remaining_disagreement": string (the core philosophical disagreement that remains)
- "reason_for_ending": string (why the debate concluded)
- "summary": string (2-3 sentence neutral overview referencing key turns)
- "verdict": string (justified, evidence-conservative verdict referencing actual turn numbers; never force a winner or infer victory from silence)
- "key_points": string[] (3-6 concise takeaways)
- "strengths_user": string (analytical summary of the challenger's strongest moves)
- "strengths_opponent": string (analytical summary of ${philosopher}'s strongest moves)

Strict rules:
1. Reference ONLY turn numbers that actually exist in the transcript (1 to ${history.length}).
2. Never fabricate evidence, quotations, or concessions that do not appear in the transcript.
3. Distinguish explicit admissions (e.g. acknowledging practical usefulness or perceptual error) from genuine philosophical concessions. Mark a concession only when a speaker explicitly withdraws or narrows a claim they previously advanced. Accepting practical inference without a prior categorical denial is an admission, not a concession.
4. Distinguish apparent contradictions (e.g. demanding an unfalsifiable inference in one turn and denying that demand later) from legitimate clarifications. A distinction between empirical and ultimate standpoints is not itself a contradiction; identify the conflicting claims and their shared scope before labeling one.
5. Record a revision only when the speaker actually changes a previously stated position; added detail or a compatible clarification alone does not qualify. Do not treat a proposed answer to an objection as proof the objection has been resolved.`;

  const userPrompt = `Opponent school: ${philosopher}
Number of turns: ${history.length}
Full numbered transcript:
${formatNumberedTranscript(history, philosopher)}`;

  const raw = await generateJson<unknown>({
    systemInstruction,
    userPrompt,
    temperature: 0.25,
    maxOutputTokens: 3000,
    reasoningEffort: "medium",
  });

  const validated = validateEvaluatorOutput(raw, history);

  return {
    ...validated,
    further_study: argumentsForSchool.map(
      (item) => `${item.source.work}: ${item.source.url}`,
    ),
    state: {
      ...baseState,
      question: validated.original_question,
      thesis: validated.positions.challenger,
      challengerThesis: validated.positions.challenger,
      philosopherThesis: validated.positions.philosopher,
      resolvedIssues: validated.resolved_questions,
      remainingDisagreements: validated.unresolved_questions,
      phase: "conclusion",
      analysisMode: "semantic",
    },
    analyzer: "gemini",
  };
}

/** Independent, evidence-conservative local heuristic fallback. */
export function evaluateDebate(
  school: DebateSchool,
  history: DebateMessage[],
  _priorState?: DebateState,
): DebateConcludeResponse {
  void _priorState;
  const state = deriveDebateState(school, history);
  const argumentsForSchool = retrieveArguments(school, state.question);
  const philosopher = SCHOOL_META[school].label;
  const challengerClaims = history
    .filter((item) => item.role === "user")
    .map((item) => item.content);
  const schoolClaims = history
    .filter((item) => item.role === "opponent")
    .map((item) => item.content);
  const unresolved = state.remainingDisagreements;
  const concessions = state.concessions.map(
    (item) =>
      `${item.speaker === "user" ? "Challenger" : philosopher} (Turn ${item.turn}): ${item.text}`,
  );
  const admissions = state.admissions
    .filter((a) => a.kind === "admission")
    .map(
      (a) =>
        `${a.speaker === "user" ? "Challenger" : philosopher} (Turn ${a.turn}): ${a.text}`,
    );
  const schoolPosition =
    state.philosopherThesis ??
    argumentsForSchool[0]?.proposition ??
    SCHOOL_PROFILES[school]?.metaphysics ??
    "The school's position in the exchange";
  const verdict =
    state.unansweredObjections.length > 0
      ? "Limited heuristic analysis: The central claim has not been established on shared premises. Important objections remain unanswered; no winner can be inferred from silence."
      : "Limited heuristic analysis: The exchange has not established a unique winner. The participants may still disagree about acceptable evidence or premises.";

  return {
    summary: `Limited heuristic analysis (AI semantic evaluation unavailable). The debate began with: ${state.question}`,
    verdict,
    key_points: [
      `Challenger's position: ${state.thesis}`,
      `${philosopher}'s relevant position: ${schoolPosition}`,
      ...argumentsForSchool
        .slice(0, 1)
        .map((item) => `School argument: ${item.conclusion}`),
      ...unresolved.slice(0, 2).map((item) => `Open objection: ${item}`),
    ],
    strengths_user:
      challengerClaims.length > 1
        ? `The challenger developed ${challengerClaims.length} turns; their last stated claim was: ${challengerClaims.at(-1)}`
        : `The challenger stated: ${state.thesis}`,
    strengths_opponent: schoolClaims.length
      ? `${philosopher} argued: ${schoolClaims.at(-1)}`
      : `No substantive ${philosopher} reply was recorded.`,
    original_question: state.question,
    positions: { challenger: state.thesis, philosopher: schoolPosition },
    admissions,
    concessions,
    revisions: state.revisions.map(
      (r) =>
        `${r.speaker === "user" ? "Challenger" : philosopher} (Turn ${r.turn}): ${r.newPosition}`,
    ),
    resolved_questions: state.resolvedIssues,
    unresolved_questions: unresolved,
    contradictions: state.contradictions.map(
      (item) =>
        `Possible inconsistency between turns ${item.earlierTurn} and ${item.laterTurn}; clarification is needed.`,
    ),
    further_study: argumentsForSchool.map(
      (item) => `${item.source.work}: ${item.source.url}`,
    ),
    state: { ...state, phase: "conclusion" },
    analyzer: "heuristic",
  };
}

export async function evaluateDebateWithFallback(
  school: DebateSchool,
  history: DebateMessage[],
  priorState?: DebateState,
): Promise<DebateConcludeResponse> {
  return withGeminiFallback(
    () => evaluateDebateSemantic(school, history, priorState),
    () => evaluateDebate(school, history, priorState),
  );
}
