import { generateJson, generateText } from "@/lib/ai/generate";
import type { ReasoningEffort } from "@/lib/ai/gemini/types";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import {
  languageMatchInstruction,
  latestUserText,
  PLAIN_SPEECH_RULE,
} from "@/lib/language/reply-language";
import {
  heuristicClarification,
  lastUserMessage,
  needsDebateClarification,
} from "./clarify";
import { unwrapSpokenReply } from "./unwrap-reply";
import {
  ADVAITA_PERSONA,
  CARVAKA_PERSONA,
  MADHYAMIKA_PERSONA,
  NYAYA_PERSONA,
} from "./personas";
import { heuristicReply } from "./heuristic";
import type {
  DebateAction,
  DebateConcludeResponse,
  DebateMessage,
  DebateReplyResponse,
  DebateSchool,
} from "./types";
import { SCHOOL_META } from "./types";
import { retrieveArguments, SCHOOL_PROFILES } from "./knowledge";
import { detectExactDuplicate } from "./ledger";
import { validateRoundModelOutput } from "./schema";
import {
  applySemanticUpdate,
  deriveDebateState,
  type DebateState,
} from "./state";
import { evaluateDebateWithFallback } from "./evaluator";
import { refineDebateReply } from "./refine";

const SCHOOL_PERSONAS: Record<DebateSchool, string> = {
  carvaka: CARVAKA_PERSONA,
  advaita: ADVAITA_PERSONA,
  nyaya: NYAYA_PERSONA,
  madhyamika: MADHYAMIKA_PERSONA,
};

function formatNumberedHistory(
  history: DebateMessage[],
  school: DebateSchool,
): string {
  const start = Math.max(0, history.length - 12);
  return history
    .slice(start)
    .map(
      (m, idx) =>
        `[Turn ${start + idx + 1} | ${m.role === "user" ? "Challenger" : SCHOOL_META[school].label}]: ${m.content}`,
    )
    .join("\n\n");
}

const DEBATE_MAX_OUTPUT_TOKENS = 1024;
const DEBATE_SEMANTIC_MAX_OUTPUT_TOKENS = 2400;

async function geminiClarify(
  school: DebateSchool,
  history: DebateMessage[],
): Promise<DebateReplyResponse> {
  const meta = SCHOOL_META[school];
  const latest = latestUserText(history);

  const reply = await generateText({
    systemInstruction: `${SCHOOL_PERSONAS[school]}

${languageMatchInstruction(latest)}

${PLAIN_SPEECH_RULE}

The challenger's latest line is NOT a debate thesis (greeting, small talk, or too vague).
Do NOT analyze it as a philosophical claim and do NOT start arguing.
Stay in character, but be mature: ask what they mean and what claim they want to debate.
2-4 sentences. End with a clarifying question. Match their language.`,
    userPrompt: `Debate transcript so far:\n\n${formatNumberedHistory(history, school)}\n\nAsk the challenger to state a real thesis.`,
    temperature: 0.5,
    maxOutputTokens: DEBATE_MAX_OUTPUT_TOKENS,
  });

  return {
    reply: unwrapSpokenReply(reply),
    school,
    schoolLabel: meta.label,
    analyzer: "gemini",
  };
}

async function geminiReply(
  school: DebateSchool,
  history: DebateMessage[],
  reasoningEffort?: ReasoningEffort,
): Promise<DebateReplyResponse> {
  const meta = SCHOOL_META[school];
  const latest = latestUserText(history);
  const baseState = deriveDebateState(school, history);
  const effectiveState = baseState;
  const relevant = retrieveArguments(
    school,
    `${latest} ${effectiveState.thesis}`,
  );
  const counterTradition =
    school === "carvaka"
      ? "nyaya"
      : school === "nyaya"
        ? "carvaka"
        : school === "advaita"
          ? "vishishtadvaita"
          : undefined;
  const counterpositions = counterTradition
    ? retrieveArguments(counterTradition, latest, 2)
    : [];
  const compact = (items: typeof relevant) =>
    items.map(
      ({ id, proposition, objections, responses, limitations, source }) => ({
        id,
        proposition,
        objections,
        responses,
        limitations,
        source: source.work,
      }),
    );

  const challengerTurn = history.length;
  const replyTurn = history.length + 1;
  const raw = await generateJson<unknown>({
    systemInstruction: `${SCHOOL_PERSONAS[school]}

${languageMatchInstruction(latest)}

${PLAIN_SPEECH_RULE}

You are speaking as ${meta.label}. The challenger is a different participant${counterTradition ? `, arguing from ${counterTradition}` : ""}. Do not attribute a claim to the challenger unless it appears in their actual words. The countertradition notes are objections to consider, not positions for you to endorse. Address the latest question before challenging its premises. Make only historically supportable attributions; if an account belongs to later followers, say so. Do not claim victory from an unanswered objection.

Return a single valid JSON object with two keys:
1. "reply": string — your spoken philosophical response as ${meta.label} (no JSON, no speaker label, natural prose).
2. "semanticUpdate": object — an accurate, neutral semantic extraction of the debate state through Turn ${replyTurn}, with keys:
   - "centralQuestion": string (concise central philosophical question—do NOT copy the raw opening message verbatim)
   - "challengerThesis": string (concise current thesis of the challenger)
   - "philosopherThesis": string (concise current thesis of ${meta.label})
   - "phase": "initialization" | "thesis_definition" | "argument" | "objection" | "counterargument" | "evaluation" | "conclusion"
   - "ledgerEntries": array of new/updated arguments from Turn ${challengerTurn} (speaker: "user") and Turn ${replyTurn} (speaker: "opponent"), each with { id, speaker, turn, proposition, premises, conclusion, evidence, targetArgumentId, relation ("thesis"|"support"|"objection"|"response"|"counterargument"|"concession"|"revision"), status ("unanswered"|"partially_answered"|"answered_disputed"|"conceded"|"revised"|"resolved"), confidence ("high"|"medium"|"low"), excerpt }. The excerpt MUST be a verbatim contiguous phrase from that numbered turn.
   - "statusUpdates": array of { id, status } updating any earlier ledger entry whose status changed this round
   - "admissions": array of { turn, speaker, text, kind ("admission"|"concession"), scope, targetArgumentId } — distinguish explicit admissions (e.g. acknowledging practical usefulness or fallibility) from genuine philosophical concessions
   - "revisions": array of { turn, speaker, previousPosition, newPosition, reason } if either side revised a position
   - "contradictions": array of { earlierTurn, laterTurn, claimA, claimB, kind ("apparent_contradiction"|"legitimate_clarification"|"direct_contradiction"), explanation }
   - "semanticRepetition": { detected: boolean, earlierTurn?: number, laterTurn?: number, kind: "none"|"unproductive_repetition"|"legitimate_reassertion", explanation?: string }
   - "resolvedIssues": string[]
   - "remainingDisagreements": string[]
   - "progress": { progressing: boolean, reason: string, suggestConclusion: boolean, conclusionReason: "thesis_resolved"|"significant_concession"|"epistemological_stalemate"|"unproductive_repetition"|"none" }`,
    userPrompt: `Current central question: ${effectiveState.question}
Current challenger thesis: ${effectiveState.challengerThesis ?? effectiveState.thesis}
Current ${meta.label} thesis: ${effectiveState.philosopherThesis ?? SCHOOL_PROFILES[school]?.metaphysics ?? ""}
Relevant arguments for your school: ${JSON.stringify(compact(relevant))}
Countertradition positions to answer fairly, not adopt: ${JSON.stringify(compact(counterpositions))}
Evidence limits: ${SCHOOL_PROFILES[school]?.evidenceLimits ?? "Use careful attribution."}
${school === "advaita" && /seven|locus|avidy[aā]|ignorance/i.test(latest) ? "Critical unresolved objection: a superimposition is the error to explain, not the subject bearing it. Explaining an apparent knower by that error does not establish who is ignorant and may be circular. In your spoken reply, do not call the bearer/locus objection answered by locating ignorance in the error; state plainly what remains unresolved. A rope-snake illustration cannot independently establish the metaphysical account." : ""}

Numbered transcript:
${formatNumberedHistory(history, school)}

Respond as ${meta.label} (Turn ${replyTurn}) to the latest challenger statement (Turn ${challengerTurn}).`,
    temperature: 0.5,
    maxOutputTokens: DEBATE_SEMANTIC_MAX_OUTPUT_TOKENS,
    reasoningEffort,
  });

  const rawObject = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const refinedReply = typeof rawObject.reply === "string"
    ? refineDebateReply(unwrapSpokenReply(rawObject.reply), history.length)
    : "";
  const validated = validateRoundModelOutput({ ...rawObject, reply: refinedReply }, history);
  const updatedState = applySemanticUpdate(
    baseState,
    validated.semanticUpdate,
  );

  return {
    reply: validated.reply,
    school,
    schoolLabel: meta.label,
    analyzer: "gemini",
    state: updatedState,
  };
}

export async function processDebate(
  action: DebateAction,
  school: DebateSchool,
  history: DebateMessage[],
  priorState?: DebateState,
  reasoningEffort?: ReasoningEffort,
): Promise<DebateReplyResponse | DebateConcludeResponse> {
  if (history.length === 0) {
    throw new Error("Debate history cannot be empty");
  }

  const latest = lastUserMessage(history);
  if (
    action === "conclude" ||
    /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(latest)
  ) {
    const cleanHistory = history.filter(
      (item, index) =>
        !(
          index === history.length - 1 &&
          /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(
            item.content,
          )
        ),
    );
    return evaluateDebateWithFallback(
      school,
      cleanHistory.length > 0 ? cleanHistory : history,
      priorState,
    );
  }

  if (action === "reply") {
    const baseState = deriveDebateState(school, history);
    const exactDup = detectExactDuplicate(history);
    if (exactDup) {
      return {
        reply: `That repeats your exact statement from turn ${exactDup.earlierTurn}. Would you like to press a specific premise, respond to the last objection, or conclude the debate?`,
        school,
        schoolLabel: SCHOOL_META[school].label,
        analyzer: "heuristic",
        state: {
          ...(priorState ?? baseState),
          repeatedArgument: {
            earlierTurn: exactDup.earlierTurn,
            laterTurn: exactDup.laterTurn,
            topic: "exact duplicate",
          },
          suggestConclusion: history.length >= 6,
        },
      };
    }

    if (needsDebateClarification(latest)) {
      return withGeminiFallback(
        () => geminiClarify(school, history),
        () => ({
          reply: heuristicClarification(latest, SCHOOL_META[school].label),
          school,
          schoolLabel: SCHOOL_META[school].label,
          analyzer: "heuristic",
        }),
      );
    }

    const result = await withGeminiFallback(
      () => geminiReply(school, history, reasoningEffort),
      () => ({
        ...heuristicReply(school, history),
        state: priorState ?? baseState,
      }),
    );
    return {
      ...result,
      state: result.state ?? priorState ?? baseState,
    };
  }

  return evaluateDebateWithFallback(school, history, priorState);
}
