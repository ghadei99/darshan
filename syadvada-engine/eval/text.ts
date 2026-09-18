export function flattenOutput(output: unknown): string {
  try {
    return JSON.stringify(output);
  } catch {
    return String(output);
  }
}

export function foldText(value: string): string {
  const stripped = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

  return stripped
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f]/g, '"')
    .replaceAll("vrtti", "vritti")
    .replaceAll("klesa", "klesha")
    .replaceAll("pratyaksa", "pratyaksha")
    .replaceAll("moksa", "moksha")
    .replaceAll("sunyata", "shunyata")
    .replaceAll("sunya", "shunya");
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Indices (in the folded haystack) at which needle occurs, either as a substring
 * or as a stemmed word (empty → emptiness). Empty needles match nothing.
 */
export function phraseOccurrences(haystack: string, needle: string): number[] {
  const h = foldText(haystack);
  const n = foldText(needle).trim();
  if (!n) return [];

  const indices: number[] = [];
  let at = h.indexOf(n);
  while (at !== -1) {
    indices.push(at);
    at = h.indexOf(n, at + 1);
  }
  if (indices.length > 0) return indices;

  if (n.length >= 4) {
    const stemmed = new RegExp(`\\b${escapeRegExp(n)}\\w*`, "gi");
    let match = stemmed.exec(h);
    while (match !== null) {
      indices.push(match.index);
      if (match.index === stemmed.lastIndex) stemmed.lastIndex += 1;
      match = stemmed.exec(h);
    }
  }
  return indices;
}

/** True if needle appears as a substring or as a stemmed word (empty → emptiness). */
export function containsPhrase(haystack: string, needle: string): boolean {
  if (!foldText(needle).trim()) return true;
  return phraseOccurrences(haystack, needle).length > 0;
}

const NEGATION_CUE =
  /\b(not|no|never|none|neither|nor|cannot|cant|without|avoid|avoids|reject|rejects|rejecting|rejected|deny|denies|denying|denied|false|mistaken|mistake|myth|misconception|wrong|rather|instead|unlike|contrary)\b|n't/;

/**
 * True when the text immediately preceding an occurrence carries a negation cue,
 * i.e. the phrase is being denied or corrected rather than asserted.
 * Deliberately narrow: a fixed lookbehind window, no parsing.
 */
export function negatedBefore(haystack: string, index: number, window = 48): boolean {
  const h = foldText(haystack);
  const start = Math.max(0, index - window);
  return NEGATION_CUE.test(h.slice(start, index));
}

export function containsAny(haystack: string, needles: readonly string[]): boolean {
  return needles.some((needle) => containsPhrase(haystack, needle));
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "this",
  "with",
  "from",
  "some",
  "respect",
  "in",
  "of",
  "to",
  "a",
  "an",
  "is",
  "it",
  "not",
  "or",
]);

export function significantTokens(text: string): Set<string> {
  const folded = foldText(text);
  const tokens = folded.match(/[a-z]{4,}/g) ?? [];
  return new Set(tokens.filter((token) => !STOPWORDS.has(token)));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const token of a) {
    if (b.has(token)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}
