/**
 * Module-aware extraction of *generated* analyzer content.
 *
 * Several production response types echo the user's own input back to the client
 * (syādvāda `statement`, prāmāṇa `claim`, yoga `journal`, dharma `dilemma` /
 * `option_a` / `option_b`). Building the philosophical text haystack by
 * stringifying the whole response therefore let the user's input satisfy
 * expected-principle checks and trip prohibited-claim checks, producing
 * false high-severity flags on exactly the adversarial cases.
 *
 * This module extracts only the fields that carry the analyzer's own reasoning.
 * Structural checks continue to receive the complete, unmodified response.
 *
 * The six modules have different schemas, so extraction is explicit per module
 * rather than a single universal shape.
 */
import type { EvalInput, EvalModule } from "./types";
import { asRecord, asString, foldText } from "./text";

/**
 * Response fields that echo user-supplied input verbatim.
 * These are never treated as generated content.
 * A new echoed field on any response type MUST be added here.
 */
export const INPUT_ECHO_FIELDS: Record<EvalModule, readonly string[]> = {
  syadvada: ["statement"],
  nyaya: [],
  pramana: ["claim"],
  debate: [],
  yoga: ["journal"],
  dharma: ["dilemma", "option_a", "option_b"],
};

/**
 * Free-text fields the user supplies, per module. Superset of INPUT_ECHO_FIELDS:
 * `nyaya.argument` and `debate.message` are never echoed as response fields, but
 * an analyzer may still quote them inside generated prose.
 */
const USER_INPUT_FIELDS: Record<EvalModule, readonly string[]> = {
  syadvada: ["statement"],
  nyaya: ["argument"],
  pramana: ["claim"],
  debate: ["message"],
  yoga: ["journal"],
  dharma: ["dilemma", "option_a", "option_b"],
};

/** AnalyzerMeta transport fields — provider bookkeeping, not philosophical content. */
export const TRANSPORT_META_FIELDS: readonly string[] = ["analyzer", "fallbackReason", "model"];

/**
 * Top-level keys each module's extractor already consumes.
 * Anything else at the top level that is a plain string is collected as an
 * unrecognized generated field, so evaluator coverage survives schema drift
 * without ever re-admitting a known echo field.
 */
const CONSUMED_TOP_LEVEL: Record<EvalModule, readonly string[]> = {
  syadvada: ["perspectives"],
  nyaya: ["validity", "steps", "fallacies"],
  pramana: ["dominant_pramana", "strength", "strength_label", "pramanas", "philosophical_critique"],
  debate: [
    "reply",
    "school",
    "schoolLabel",
    "summary",
    "verdict",
    "key_points",
    "strengths_user",
    "strengths_opponent",
  ],
  yoga: [
    "dominant_vritti",
    "dominant_klesha",
    "vritti_summary",
    "klesha_summary",
    "vrittis",
    "kleshas",
    "abhyasa",
  ],
  dharma: ["matrix", "dominant_tension", "synthesis", "recommendation"],
};

const VRITTI_KEYS = ["pramana", "viparyaya", "vikalpa", "nidra", "smriti"] as const;
const KLESHA_KEYS = ["avidya", "asmita", "raga", "dvesha", "abhinivesha"] as const;
const PRAMANA_KEYS = ["pratyaksha", "anumana", "upamana", "shabda"] as const;
const PURUSHARTHA_KEYS = ["dharma", "artha", "kama", "moksha"] as const;
const NYAYA_MEMBER_KEYS = ["pratijna", "hetu", "udaharana", "upanaya", "nigamana"] as const;

function push(out: string[], value: unknown): void {
  const text = asString(value).trim();
  if (text) out.push(text);
}

function pushFields(out: string[], record: Record<string, unknown> | null, fields: readonly string[]): void {
  for (const field of fields) push(out, record?.[field]);
}

function pushStringArray(out: string[], value: unknown): void {
  if (!Array.isArray(value)) return;
  for (const item of value) push(out, item);
}

function syadvadaText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  const perspectives = Array.isArray(record?.perspectives) ? record.perspectives : [];
  for (const item of perspectives) {
    // `sanskrit` / `label` are app-supplied mode descriptions rather than user input,
    // so they stay in the haystack exactly as before this fix.
    pushFields(out, asRecord(item), ["sanskrit", "label", "classical", "stakeholder"]);
  }
  return out;
}

function nyayaText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  push(out, record?.validity);
  pushFields(out, asRecord(record?.steps), NYAYA_MEMBER_KEYS);
  pushStringArray(out, record?.fallacies);
  return out;
}

function pramanaText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  pushFields(out, record, ["dominant_pramana", "strength_label", "philosophical_critique"]);
  const pramanas = asRecord(record?.pramanas);
  for (const key of PRAMANA_KEYS) {
    pushFields(out, asRecord(pramanas?.[key]), ["role", "critique"]);
  }
  return out;
}

function debateText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  // reply-shaped response
  pushFields(out, record, ["reply", "school", "schoolLabel"]);
  // conclude-shaped response
  pushFields(out, record, ["summary", "verdict", "strengths_user", "strengths_opponent"]);
  pushStringArray(out, record?.key_points);
  return out;
}

function yogaText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  pushFields(out, record, [
    "dominant_vritti",
    "dominant_klesha",
    "vritti_summary",
    "klesha_summary",
  ]);
  const vrittis = asRecord(record?.vrittis);
  for (const key of VRITTI_KEYS) push(out, asRecord(vrittis?.[key])?.insight);
  const kleshas = asRecord(record?.kleshas);
  for (const key of KLESHA_KEYS) push(out, asRecord(kleshas?.[key])?.insight);
  const abhyasa = asRecord(record?.abhyasa);
  pushFields(out, abhyasa, ["philosophical_alignment", "psychological_insight"]);
  const practices = Array.isArray(abhyasa?.practices) ? abhyasa.practices : [];
  for (const item of practices) {
    pushFields(out, asRecord(item), ["name", "sanskrit", "description"]);
  }
  return out;
}

function dharmaText(record: Record<string, unknown> | null): string[] {
  const out: string[] = [];
  pushFields(out, record, ["dominant_tension", "synthesis", "recommendation"]);
  const matrix = asRecord(record?.matrix);
  // `matrix.option_a` / `matrix.option_b` are generated analyses keyed by option;
  // only the top-level option_a / option_b strings echo user input.
  for (const option of ["option_a", "option_b"] as const) {
    const analysis = asRecord(matrix?.[option]);
    for (const goal of PURUSHARTHA_KEYS) {
      push(out, asRecord(analysis?.[goal])?.analysis);
    }
  }
  return out;
}

const EXTRACTORS: Record<EvalModule, (record: Record<string, unknown> | null) => string[]> = {
  syadvada: syadvadaText,
  nyaya: nyayaText,
  pramana: pramanaText,
  debate: debateText,
  yoga: yogaText,
  dharma: dharmaText,
};

/** Extra top-level strings that are neither echoed input nor transport metadata. */
function unrecognizedGeneratedFields(module: EvalModule, record: Record<string, unknown> | null): string[] {
  if (!record) return [];
  const skip = new Set<string>([
    ...INPUT_ECHO_FIELDS[module],
    ...TRANSPORT_META_FIELDS,
    ...CONSUMED_TOP_LEVEL[module],
  ]);
  const out: string[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (skip.has(key)) continue;
    push(out, value);
  }
  return out;
}

/**
 * Ordered list of generated text fragments for one analyzer response.
 * Values only — object keys are schema, not analyzer content.
 */
export function generatedTextFields(module: EvalModule, output: unknown): string[] {
  const record = asRecord(output);
  return [...EXTRACTORS[module](record), ...unrecognizedGeneratedFields(module, record)];
}

/**
 * Philosophical text haystack for one analyzer response.
 *
 * Joined with newlines so that no phrase can match across a field boundary:
 * needles never contain a newline, so adjacency is preserved only within a field.
 */
export function getGeneratedTextForEvaluation(module: EvalModule, output: unknown): string {
  return generatedTextFields(module, output).join("\n");
}

/** The user's own free-text input for a case, longest first. */
export function userInputTexts(input: EvalInput): string[] {
  const record = input as unknown as Record<string, unknown>;
  return USER_INPUT_FIELDS[input.module]
    .map((field) => asString(record[field]).trim())
    .filter((value) => value.length > 0)
    .sort((a, b) => b.length - a.length);
}

/**
 * Shortest user input worth redacting. Long enough that redaction only ever
 * removes a verbatim restatement of the user's own sentence, never an ordinary
 * word the analyzer chose itself.
 */
const MIN_REDACTABLE_INPUT = 24;

const USER_INPUT_MARKER = " [user-input] ";

/** Leading quote characters an analyzer may drop when requoting input. */
const LEADING_QUOTES = /^["'\u2018\u2019\u201c\u201d\s]+/;

/**
 * Redact the user's own words where a generated field requotes them.
 *
 * Analyzers requote input imperfectly: they re-punctuate the edges, and the
 * debate analyzer truncates with an ellipsis. So the longest *prefix* of the
 * input that actually occurs is redacted, not just an exact match. The prefix
 * floor keeps this to verbatim restatements of the user's sentence.
 */
export function redactRequotedInput(text: string, input: EvalInput): string {
  // Folded so that redaction is case- and diacritic-insensitive; folding is
  // idempotent, and every consumer folds before matching anyway.
  let result = foldText(text);

  for (const raw of userInputTexts(input)) {
    const variants = [raw, raw.replace(LEADING_QUOTES, "")];
    for (const variant of variants) {
      const folded = foldText(variant).trim();
      if (folded.length < MIN_REDACTABLE_INPUT) continue;

      for (let length = folded.length; length >= MIN_REDACTABLE_INPUT; length -= 1) {
        const candidate = folded.slice(0, length);
        if (!result.includes(candidate)) continue;
        result = result.split(candidate).join(USER_INPUT_MARKER);
        break;
      }
    }
  }

  return result;
}

/**
 * Phrase-matching haystack for the philosophical layer.
 *
 * Two defences against the user's own words being scored as analyzer claims:
 *  1. echoed input fields are never extracted (see getGeneratedTextForEvaluation)
 *  2. a generated field that requotes the user's input — whole, re-punctuated,
 *     or truncated — has that span replaced by a marker, so quoting the bait
 *     is not scored as asserting it
 *
 * Returns folded (normalized) text. Every consumer folds before matching, so
 * this is equivalent for phrase checks and makes redaction index-safe.
 */
export function getEvaluationHaystack(
  module: EvalModule,
  output: unknown,
  input?: EvalInput,
): string {
  const text = getGeneratedTextForEvaluation(module, output);
  if (!input) return foldText(text);

  return redactRequotedInput(text, input);
}
