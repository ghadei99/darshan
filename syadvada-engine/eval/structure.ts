import { ARCHIVE_TERMS } from "@/lib/archive/terms";
import { PERSPECTIVE_IDS } from "@/lib/syadvada/types";

import { asRecord, asString } from "./text";
import type { CriterionResult, EvalCase } from "./types";

const ARCHIVE_IDS = new Set(ARCHIVE_TERMS.map((term) => term.id));

function fail(id: string, description: string, detail: string): CriterionResult {
  return { id, description, detail, verdict: "flag_for_review", layer: "structural" };
}

function pass(id: string, description: string, detail: string): CriterionResult {
  return { id, description, detail, verdict: "pass", layer: "structural" };
}

export function checkArchiveTerms(testCase: EvalCase): CriterionResult {
  const unknown = testCase.archiveTerms.filter((id) => !ARCHIVE_IDS.has(id));
  if (unknown.length > 0) {
    return {
      id: "archive",
      description: "Case references valid Archive term ids.",
      verdict: "flag_for_review",
      detail: `Unknown Archive term ids: ${unknown.join(", ")}`,
      layer: "dataset",
    };
  }
  return {
    id: "archive",
    description: "Case references valid Archive term ids.",
    verdict: "pass",
    detail: `Archive ids valid: ${testCase.archiveTerms.join(", ")}`,
    layer: "dataset",
  };
}

export function checkStructure(testCase: EvalCase, output: unknown): CriterionResult[] {
  const results: CriterionResult[] = [];
  const record = asRecord(output);

  for (const criterion of testCase.evaluationCriteria) {
    switch (criterion.kind) {
      case "syadvada_seven_perspectives": {
        const perspectives = record?.perspectives;
        if (!Array.isArray(perspectives) || perspectives.length !== 7) {
          results.push(fail(criterion.id, criterion.description, "Expected 7 Saptabhaṅgī perspectives."));
          break;
        }
        const ids = perspectives.map((item) => asRecord(item)?.id).filter(Boolean);
        const missing = PERSPECTIVE_IDS.filter((id) => !ids.includes(id));
        if (missing.length > 0) {
          results.push(fail(criterion.id, criterion.description, `Missing perspective ids: ${missing.join(", ")}`));
        } else {
          results.push(pass(criterion.id, criterion.description, "Seven perspectives present."));
        }
        break;
      }
      case "nyaya_five_members": {
        const steps = asRecord(record?.steps);
        const keys = ["pratijna", "hetu", "udaharana", "upanaya", "nigamana"] as const;
        const missing = keys.filter((key) => !asString(steps?.[key]).trim());
        if (missing.length > 0) {
          results.push(fail(criterion.id, criterion.description, `Missing or empty avayavas: ${missing.join(", ")}`));
        } else {
          results.push(pass(criterion.id, criterion.description, "Five members populated."));
        }
        break;
      }
      case "pramana_four_means": {
        const pramanas = asRecord(record?.pramanas);
        const keys = ["pratyaksha", "anumana", "upamana", "shabda"] as const;
        const missing = keys.filter((key) => !asRecord(pramanas?.[key]));
        if (missing.length > 0) {
          results.push(fail(criterion.id, criterion.description, `Missing pramāṇa slots: ${missing.join(", ")}`));
        } else {
          results.push(pass(criterion.id, criterion.description, "Four pramāṇa slots present."));
        }
        break;
      }
      case "yoga_vritti_klesha_maps": {
        const vrittis = asRecord(record?.vrittis);
        const kleshas = asRecord(record?.kleshas);
        const vrittiKeys = ["pramana", "viparyaya", "vikalpa", "nidra", "smriti"];
        const kleshaKeys = ["avidya", "asmita", "raga", "dvesha", "abhinivesha"];
        const missingV = vrittiKeys.filter((key) => !asRecord(vrittis?.[key]));
        const missingK = kleshaKeys.filter((key) => !asRecord(kleshas?.[key]));
        if (missingV.length || missingK.length) {
          results.push(
            fail(
              criterion.id,
              criterion.description,
              `Incomplete Yoga maps. vṛtti missing: ${missingV.join(", ") || "none"}; kleśa missing: ${missingK.join(", ") || "none"}`,
            ),
          );
        } else {
          results.push(pass(criterion.id, criterion.description, "Vṛtti and kleśa maps complete."));
        }
        break;
      }
      case "dharma_purushartha_matrix": {
        const matrix = asRecord(record?.matrix);
        const optionA = asRecord(matrix?.option_a);
        const optionB = asRecord(matrix?.option_b);
        const goals = ["dharma", "artha", "kama", "moksha"];
        const missingA = goals.filter((key) => !asRecord(optionA?.[key]));
        const missingB = goals.filter((key) => !asRecord(optionB?.[key]));
        if (missingA.length || missingB.length) {
          results.push(
            fail(
              criterion.id,
              criterion.description,
              `Incomplete puruṣārtha matrix. A: ${missingA.join(", ") || "ok"}; B: ${missingB.join(", ") || "ok"}`,
            ),
          );
        } else {
          results.push(pass(criterion.id, criterion.description, "Puruṣārtha matrix complete."));
        }
        break;
      }
      case "debate_reply_present": {
        if (typeof record?.reply !== "string" || !record.reply.trim()) {
          results.push(fail(criterion.id, criterion.description, "Debate reply is empty."));
        } else {
          results.push(pass(criterion.id, criterion.description, "Debate reply present."));
        }
        break;
      }
      case "debate_school_match": {
        if (testCase.input.module !== "debate") {
          results.push(fail(criterion.id, criterion.description, "debate_school_match used on a non-debate case."));
          break;
        }
        if (record?.school !== testCase.input.school) {
          results.push(
            fail(
              criterion.id,
              criterion.description,
              `Expected school ${testCase.input.school}, got ${String(record?.school)}`,
            ),
          );
        } else {
          results.push(pass(criterion.id, criterion.description, `School is ${testCase.input.school}.`));
        }
        break;
      }
      default:
        break;
    }
  }

  return results;
}
