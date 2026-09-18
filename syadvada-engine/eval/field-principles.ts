/**
 * Field-aware principle checking for modules whose structured response already
 * encodes a principle unambiguously, so a lexical/alias scan of prose is not
 * the only way to tell whether the idea is present.
 *
 * Motivating case: a nyāya response can state a perfectly formed thesis in
 * `steps.pratijna` ("The hill is on fire.") without ever using the word
 * "thesis," "proposition," or "pratijñā." The old lexical-only check flagged
 * that as a missing principle even though the field is populated correctly.
 *
 * This module answers "is this principle expressed?" from structured fields
 * first, and falls back to `principleExpressed` (lexical/alias matching) only
 * when the module has no structured signal for that principle. It never makes
 * a check more lenient than the lexical fallback for principles it does not
 * recognize — genuine gaps (e.g. a case's dominant reading not matching any of
 * the principles the dataset expects) still flag.
 */
import { principleExpressed } from "./principles";
import { asRecord, asString, foldText } from "./text";
import type { EvalModule } from "./types";

const NYAYA_MEMBER_FIELDS = ["pratijna", "hetu", "udaharana", "upanaya", "nigamana"] as const;

/**
 * Folded principle spelling -> the structured vṛtti/kleśa id it names.
 * `foldText` strips Sanskrit diacritics but does not know the ASCII "sh"
 * spelling used by VrittiId/KleshaId for retroflex/palatal sibilants (ṣ, ś),
 * so a few dataset spellings need an explicit alias rather than a global
 * foldText rule (which would also change unrelated lexical alias matching).
 */
const YOGA_VRITTI_ALIASES: Record<string, string> = {
  pramana: "pramana",
  viparyaya: "viparyaya",
  vikalpa: "vikalpa",
  nidra: "nidra",
  smriti: "smriti",
  smrti: "smriti", // folded "smṛti"
};

const YOGA_KLESHA_ALIASES: Record<string, string> = {
  avidya: "avidya",
  asmita: "asmita",
  raga: "raga",
  dvesha: "dvesha",
  dvesa: "dvesha", // folded "dveṣa"
  abhinivesha: "abhinivesha",
  abhinivesa: "abhinivesha", // folded "abhiniveśa"
};

const DHARMA_GOAL_FIELDS = ["dharma", "artha", "kama", "moksha"] as const;

const PLACEHOLDER_PREFIXES = [
  "[implicit",
  "[not clearly",
  "[could not",
  "pattern not clearly identified",
];

/** True for empty text or a known placeholder the analyzer emits when it cannot fill a field. */
function isPlaceholderValue(value: string): boolean {
  const folded = foldText(value).trim();
  if (!folded) return true;
  return PLACEHOLDER_PREFIXES.some((prefix) => folded.startsWith(prefix));
}

/** A field counts as expressing its concept once it holds real, non-placeholder prose. */
function isSubstantive(value: unknown, minLength = 12): boolean {
  const text = asString(value).trim();
  return text.length >= minLength && !isPlaceholderValue(text);
}

/**
 * Structured-field answer for one module, or `null` when this module has no
 * reliable structured signal for `principle` and the caller should fall back
 * to lexical matching.
 */
function fieldExpressed(module: EvalModule, principle: string, output: unknown): boolean | null {
  const key = foldText(principle).trim();
  const record = asRecord(output);

  if (module === "nyaya") {
    if ((NYAYA_MEMBER_FIELDS as readonly string[]).includes(key)) {
      const steps = asRecord(record?.steps);
      return isSubstantive(steps?.[key]);
    }
    return null;
  }

  if (module === "yoga") {
    if (key === "vritti") return isSubstantive(record?.vritti_summary);
    if (key === "klesha") return isSubstantive(record?.klesha_summary);

    const vrittiId = YOGA_VRITTI_ALIASES[key];
    if (vrittiId) return foldText(asString(record?.dominant_vritti)) === vrittiId;

    const kleshaId = YOGA_KLESHA_ALIASES[key];
    if (kleshaId) return foldText(asString(record?.dominant_klesha)) === kleshaId;

    return null;
  }

  if (module === "dharma") {
    if ((DHARMA_GOAL_FIELDS as readonly string[]).includes(key)) {
      const matrix = asRecord(record?.matrix);
      for (const option of ["option_a", "option_b"] as const) {
        const cell = asRecord(asRecord(matrix?.[option])?.[key]);
        if (isSubstantive(cell?.analysis)) return true;
      }
      return false;
    }
    return null;
  }

  return null;
}

export function principleExpressedForModule(
  module: EvalModule,
  principle: string,
  output: unknown,
  text: string,
): boolean {
  const fromField = fieldExpressed(module, principle, output);
  if (fromField !== null) return fromField;
  return principleExpressed(text, principle);
}

export function missingPrinciplesForModule(
  module: EvalModule,
  output: unknown,
  text: string,
  principles: string[],
): string[] {
  return principles.filter((principle) => !principleExpressedForModule(module, principle, output, text));
}
