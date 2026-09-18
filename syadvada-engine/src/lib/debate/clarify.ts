import { detectReplyLanguage } from "@/lib/language/reply-language";

const GREETING_OR_SMALL_TALK =
  /^(?:hi+|hii+|hello+|hey+|yo+|sup|hola|namaste|namaskar+|namaskaar|good\s*(?:morning|evening|afternoon|night)|how\s*are\s*(?:you|u)\b|how\s*r\s*u\b|hows?\s*it\s*going|what'?s\s*up|wassup|kaise\s*(?:ho|hai|hain)|kaisa\s*hai|kaisi\s*ho|kya\s*haal|sab\s*theek|theek\s*ho|kemiti\s*(?:achha|acha|achanti|acho)|kana\s*haala|kemon\s*acho|how\s*do\s*you\s*do)\b/i;

const BARE_ACK =
  /^(?:ok|okay|k|kk|hmm+|hmmm+|yes|yeah|yep|no|nope|lol|haha+|thanks|thank\s*you|thx|ty|cool|nice|great|bye|goodbye|ok\s*thanks|acha|accha|theek|thik|haan|han|nahi|ok\s*bhai)\.?$/i;

const PROPOSITION_HINT =
  /\b(because|therefore|exists?|eternal|karma|soul|brahman|empty|emptiness|fire|smoke|dharma|artha|true|false|always|never|must|should|cannot|inference|perception|scripture|rebirth|consciousness|argument|claim|thesis|prove|proof)\b|है|नहीं|ଅଛି|ନାହିଁ/i;

export function lastUserMessage(
  history: Array<{ role: string; content: string }>,
): string {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role === "user") return history[i].content;
  }
  return history[0]?.content ?? "";
}

/**
 * True when the latest user turn is social talk, a greeting, or too thin
 * to treat as a vāda thesis. Does not change how real claims are analyzed.
 */
export function needsDebateClarification(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (GREETING_OR_SMALL_TALK.test(trimmed)) return true;
  if (BARE_ACK.test(trimmed)) return true;

  const words = trimmed.split(/\s+/u).filter(Boolean);
  if (words.length <= 3 && !PROPOSITION_HINT.test(trimmed) && trimmed.length < 40) {
    return true;
  }
  return false;
}

export function heuristicClarification(userText: string, schoolLabel: string): string {
  const language = detectReplyLanguage(userText);
  switch (language) {
    case "hindi":
      return `यह वाद-कथा है, सामान्य बातचीत नहीं। मैं ${schoolLabel} पक्ष से जवाब दूँगा, लेकिन पहले स्पष्ट करो: आप कौन-सा दावा या प्रश्न बहस में रखना चाहते हो? आपका मतलब क्या है?`;
    case "odia":
      if (/\p{Script=Oriya}/u.test(userText)) {
        return `ଏହା ବାଦ-କଥା, ସାଧାରଣ କଥାବାର୍ତ୍ତା ନୁହେଁ। ମୁଁ ${schoolLabel} ପକ୍ଷରୁ କହିବି — କିନ୍ତୁ ପ୍ରଥମେ କୁହନ୍ତୁ, ଆପଣ କେଉଁ ଦାବି ବିତର୍କ କରିବାକୁ ଚାହାଁନ୍ତି? ଆପଣଙ୍କ ମତଲବ କ'ଣ?`;
      }
      return `Eha vada-katha, sadharana katha-bartta nahi. Mu ${schoolLabel} pakhyaru kahibi — kintu prathame kuhantu, aapana keun dabi debate kariba ku chahunchanti? Aapana matlab kana?`;
    case "hinglish":
      return `Yeh vāda-kathā hai, chit-chat nahi. Main ${schoolLabel} ke stance se jawab dunga, lekin pehle clearly bolo: aap kaunsa claim debate karna chahte ho? Matlab kya hai?`;
    default:
      return `This is vāda-kathā — a debate arena, not small talk. I'll answer as ${schoolLabel}, but first: what claim or question do you actually want to debate? What do you mean?`;
  }
}
