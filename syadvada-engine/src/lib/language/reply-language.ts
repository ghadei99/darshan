/**
 * Reply-language matching. Does not change philosophical analysis —
 * only how prose is written after the analysis is decided.
 */

export type ReplyLanguage =
  | "odia"
  | "hindi"
  | "hinglish"
  | "english"
  | "other";

const HINGLISH_HINTS = [
  "kaise",
  "kaisa",
  "kaisi",
  "kya",
  "kyun",
  "kyon",
  "hai",
  "hain",
  "ho",
  "hun",
  "haan",
  "nahi",
  "nahin",
  "tum",
  "aap",
  "bhai",
  "yaar",
  "matlab",
  "theek",
  "thik",
  "accha",
  "acha",
  "namaste",
  "namaskar",
  "dhanyavad",
  "shukriya",
  "haal",
  "baat",
  "samajh",
  "bolo",
  "suno",
  "karo",
  "kardo",
  "achha",
  "bilkul",
  "zaroor",
  "please batao",
];

const ODIA_ROMAN_HINTS = [
  "kemiti",
  "kemiti achha",
  "kemiti achanti",
  "aapana",
  "aame",
  "tume",
  "tuma",
  "nahi ki",
  "bujhili",
  "kaha",
  "kana",
  "kete",
  "bhala",
  "namaskar",
  "dhanyabad",
];

export function detectReplyLanguage(text: string): ReplyLanguage {
  const raw = text.normalize("NFC");
  if (/\p{Script=Oriya}/u.test(raw)) return "odia";
  if (/\p{Script=Devanagari}/u.test(raw)) return "hindi";

  const folded = raw.toLowerCase();
  const odiaHits = ODIA_ROMAN_HINTS.filter((hint) => folded.includes(hint)).length;
  if (odiaHits >= 1 && /\b(kemiti|aapana|tume|kana|bhala|dhanyabad)\b/.test(folded)) {
    return "odia";
  }
  const hinglishHits = HINGLISH_HINTS.filter((hint) =>
    new RegExp(`\\b${hint}\\b`, "i").test(folded),
  ).length;
  if (hinglishHits >= 1) return "hinglish";

  if (/[àáâãäåæçèéêëìíîïðñòóôõöøùúûüýÿ]/.test(folded)) return "other";
  return "english";
}

export function languageMatchInstruction(userText: string): string {
  const language = detectReplyLanguage(userText);
  return `REPLY LANGUAGE (non-negotiable):
- Detected register for this message: ${language}.
- Detect the language of the user's latest message (Hindi, Hinglish, Odia, English, mixed, or another language).
- Write ALL user-facing prose in that same language. Matching language is more important than matching English fluency.
- Roman script is acceptable for Hindi, Odia, and other Indian languages when the user wrote in Roman.
- Do not translate their question into English and answer only in English.
- Sanskrit technical terms may stay in Sanskrit/IAST, but gloss them in the user's language.`;
}

/** Extra line for JSON analyzers only — do not attach to spoken debate replies. */
export function jsonLanguageMatchInstruction(userText: string): string {
  return `${languageMatchInstruction(userText)}
- JSON keys/schema stay in English. Only string values follow the user's language.`;
}

export const PLAIN_SPEECH_RULE = `OUTPUT FORMAT (non-negotiable):
- Reply as spoken prose the challenger would hear in the arena.
- Do NOT output JSON, YAML, markdown fences, or keys such as analysis, reply, critique, questions.
- Do NOT wrap the message in braces. Write sentences only.`;

export function latestUserText(history: Array<{ role: string; content: string }>): string {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role === "user") return history[i].content;
  }
  return history[0]?.content ?? "";
}
