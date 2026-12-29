import { generateText } from "@/lib/ai/generate";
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
  DebateMessage,
  DebateReplyResponse,
  DebateSchool,
} from "./types";
import { SCHOOL_META } from "./types";
import { retrieveArguments, SCHOOL_PROFILES } from "./knowledge";
import { deriveDebateState } from "./state";
import { evaluateDebate } from "./evaluator";
import { refineDebateReply } from "./refine";

const SCHOOL_PERSONAS: Record<DebateSchool, string> = {
  carvaka: CARVAKA_PERSONA,
  advaita: ADVAITA_PERSONA,
  nyaya: NYAYA_PERSONA,
  madhyamika: MADHYAMIKA_PERSONA,
};

function formatHistory(history: DebateMessage[], school: DebateSchool): string {
  return history.slice(-8)
    .map((m) => `${m.role === "user" ? "Challenger" : SCHOOL_META[school].label}: ${m.content}`)
    .join("\n\n");
}

const DEBATE_MAX_OUTPUT_TOKENS = 1024;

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
    userPrompt: `Debate transcript so far:\n\n${formatHistory(history, school)}\n\nAsk the challenger to state a real thesis.`,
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
): Promise<DebateReplyResponse> {
  const meta = SCHOOL_META[school];
  const latest = latestUserText(history);
  const state = deriveDebateState(school, history);
  const relevant = retrieveArguments(school, `${latest} ${state.thesis}`);
  const counterTradition = school === "carvaka" ? "nyaya" : school === "advaita" ? "vishishtadvaita" : undefined;
  const counterpositions = counterTradition ? retrieveArguments(counterTradition, latest, 2) : [];
  const compact = (items: typeof relevant) => items.map(({ id, proposition, objections, responses, limitations, source }) => ({ id, proposition, objections, responses, limitations, source: source.work }));

  const reply = await generateText({
    systemInstruction: `${SCHOOL_PERSONAS[school]}

${languageMatchInstruction(latest)}

${PLAIN_SPEECH_RULE}

You are speaking as ${meta.label}. The challenger is a different participant${counterTradition ? `, arguing from ${counterTradition}` : ""}. Do not attribute a claim to the challenger unless it appears in their actual words. The countertradition notes are objections to consider, not positions for you to endorse. Address the latest question before challenging its premises. Make only historically supportable attributions; if an account belongs to later followers, say so. Do not claim victory from an unanswered objection.`,
    userPrompt: `Central question: ${state.question}\nCurrent thesis: ${state.thesis}\nChallenger's open objections: ${state.unansweredObjections.filter((item) => item.speaker === "user").slice(-2).map((item) => item.text).join(" | ") || "none recorded"}\nRelevant arguments for your school: ${JSON.stringify(compact(relevant))}\nCountertradition positions to answer fairly, not adopt: ${JSON.stringify(compact(counterpositions))}\nEvidence limits: ${SCHOOL_PROFILES[school]?.evidenceLimits ?? "Use careful attribution."}\nRecent transcript:\n${formatHistory(history, school)}\nRespond as ${meta.label} to the latest challenger statement: ${latest}`,
    temperature: 0.55,
    maxOutputTokens: 1024,
  });

  return {
    reply: refineDebateReply(unwrapSpokenReply(reply), history.length),
    school,
    schoolLabel: meta.label,
    analyzer: "gemini",
  };
}

export async function processDebate(
  action: DebateAction,
  school: DebateSchool,
  history: DebateMessage[],
): Promise<DebateReplyResponse | ReturnType<typeof evaluateDebate>> {
  if (history.length === 0) {
    throw new Error("Debate history cannot be empty");
  }

  const latest = lastUserMessage(history);
  if (action === "conclude" || /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(latest)) {
    return evaluateDebate(school, history.filter((item, index) => !(index === history.length - 1 && /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(item.content))));
  }

  if (action === "reply") {
    const state = deriveDebateState(school, history);
    if (state.repeatedArgument?.laterTurn === history.length) {
      return { reply: `That returns to the point from turn ${state.repeatedArgument.earlierTurn}. The outstanding issue is ${state.unansweredObjections.at(-1)?.text ?? "which premise supports the claim"}. Can we address that before repeating the claim?`, school, schoolLabel: SCHOOL_META[school].label, analyzer: "heuristic", state };
    }
    const contradiction = state.contradictions.at(-1);
    if (contradiction?.laterTurn === history.length) {
      return { reply: `Your statement seems to differ from what you said in turn ${contradiction.earlierTurn}. Are you revising that position, or drawing a distinction I missed?`, school, schoolLabel: SCHOOL_META[school].label, analyzer: "heuristic", state };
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
      () => geminiReply(school, history),
      () => heuristicReply(school, history),
    );
    return { ...result, state };
  }

  return evaluateDebate(school, history);
}
