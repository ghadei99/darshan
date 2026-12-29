import { retrieveArguments } from "./knowledge";
import { SCHOOL_META, type DebateMessage, type DebateReplyResponse, type DebateSchool } from "./types";

export function heuristicReply(school: DebateSchool, history: DebateMessage[]): DebateReplyResponse {
  const latest = [...history].reverse().find((message) => message.role === "user")?.content ?? "";
  const opening = history.find((message) => message.role === "user")?.content ?? "";
  if (school === "carvaka" && /\bcorrelation\b/i.test(latest) && /\b(alone|not|cannot|can't|doesn't)\b/i.test(latest) && /\b(prove|establish|show)\b/i.test(latest)) {
    return {
      reply: "I concede that bodily correlation alone does not prove consciousness is nothing but matter. It still challenges a claim that consciousness survives the body. What independent evidence supports survival?",
      school, schoolLabel: SCHOOL_META[school].label, analyzer: "heuristic",
    };
  }
  const argument = retrieveArguments(school, `${latest} ${opening}`)[0];
  const reply = argument
    ? `${argument.proposition} ${argument.conclusion} ${argument.limitations} Which premise of your claim answers that challenge?`
    : `What evidence or reasoning supports your latest claim? I want to understand which premise carries the conclusion.`;
  return { reply, school, schoolLabel: SCHOOL_META[school].label, analyzer: "heuristic" };
}
