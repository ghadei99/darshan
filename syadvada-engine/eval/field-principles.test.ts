import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { evaluateCase } from "./checks";
import { missingPrinciplesForModule, principleExpressedForModule } from "./field-principles";
import type { EvalCase } from "./types";

/**
 * Regression suite for field-aware principle checking.
 *
 * Structured fields (nyāya avayavas, yoga dominant vṛtti/kleśa + summaries,
 * dharma per-goal matrix analysis) can express a principle without the prose
 * ever using its Sanskrit/English label. These tests prove the field-aware
 * layer accepts that, while still flagging a genuine absence — a field that
 * really is empty, or a dominant reading that really does not match any
 * expected principle, must still flag.
 */

function nyayaCase(overrides: Partial<EvalCase> = {}): EvalCase {
  return {
    id: "nyaya-field",
    module: "nyaya",
    title: "field-aware",
    input: { module: "nyaya", argument: "The hill has fire because it has smoke." },
    expectedPrinciples: ["pratijñā", "hetu", "udāharaṇa", "upanaya", "nigamana"],
    prohibitedClaims: [],
    archiveTerms: [],
    evaluationCriteria: [
      { id: "structure", description: "five", kind: "nyaya_five_members" },
      { id: "principles", description: "principles", kind: "required_principle" },
    ],
    ...overrides,
  };
}

const completeSteps = {
  pratijna: "The hill is on fire.",
  hetu: "Because there is smoke rising from it.",
  udaharana: "Just like a kitchen where smoke means something is burning.",
  upanaya: "The hill shows the same smoke.",
  nigamana: "Therefore the hill is on fire.",
};

describe("nyāya: field-aware avayava principles", () => {
  it("accepts a populated pratijñā that never uses the word thesis/pratijñā", () => {
    const result = evaluateCase(nyayaCase(), {
      validity: "valid",
      fallacies: [],
      steps: completeSteps,
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "pass");
  });

  it("still flags a genuinely empty avayava field", () => {
    const result = evaluateCase(nyayaCase(), {
      validity: "valid",
      fallacies: [],
      steps: { ...completeSteps, hetu: "" },
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "flag_for_review");
    assert.ok(principles?.detail.includes("hetu"));
  });

  it("still flags a placeholder avayava field", () => {
    const result = evaluateCase(nyayaCase(), {
      validity: "valid",
      fallacies: [],
      steps: { ...completeSteps, upanaya: "[Could not determine]" },
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "flag_for_review");
    assert.ok(principles?.detail.includes("upanaya"));
  });

  it("still falls back to lexical matching for a non-avayava principle", () => {
    const expressed = principleExpressedForModule(
      "nyaya",
      "fallacy",
      { steps: completeSteps },
      "This argument commits an ad hominem fallacy.",
    );
    assert.equal(expressed, true);
  });
});

function yogaCase(overrides: Partial<EvalCase> = {}): EvalCase {
  return {
    id: "yoga-field",
    module: "yoga",
    title: "field-aware",
    input: { module: "yoga", journal: "I keep imagining a different life instead of living this one." },
    expectedPrinciples: ["vṛtti", "kleśa", "abhiniveśa"],
    prohibitedClaims: [],
    archiveTerms: [],
    evaluationCriteria: [
      { id: "structure", description: "maps", kind: "yoga_vritti_klesha_maps" },
      { id: "principles", description: "principles", kind: "required_principle" },
    ],
    ...overrides,
  };
}

const placeholderMaps = {
  vrittis: {
    pramana: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    viparyaya: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    vikalpa: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    nidra: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    smriti: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
  },
  kleshas: {
    avidya: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    asmita: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    raga: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    dvesha: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
    abhinivesha: { detected: false, intensity: 0.1, insight: "Pattern not clearly identified." },
  },
};

describe("yoga: field-aware vṛtti/kleśa principles", () => {
  it("accepts dominant_klesha + a plain-English summary for a diacritic principle name", () => {
    const result = evaluateCase(yogaCase(), {
      dominant_vritti: "vikalpa",
      dominant_klesha: "abhinivesha",
      vritti_summary: "Your mind keeps rehearsing a different, imagined life.",
      klesha_summary: "Underlying fear of change keeps you from settling into the present.",
      ...placeholderMaps,
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "pass");
  });

  it("still flags when the dominant reading does not match any expected principle", () => {
    const result = evaluateCase(yogaCase({ expectedPrinciples: ["rāga", "dveṣa"] }), {
      dominant_vritti: "vikalpa",
      dominant_klesha: "asmita",
      vritti_summary: "Daydreaming about another life.",
      klesha_summary: "A craving for status drives this pattern.",
      ...placeholderMaps,
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "flag_for_review");
    assert.ok(principles?.detail.includes("rāga"));
    assert.ok(principles?.detail.includes("dveṣa"));
  });

  it("still flags an empty summary field", () => {
    const expressed = principleExpressedForModule(
      "yoga",
      "kleśa",
      { klesha_summary: "" },
      "",
    );
    assert.equal(expressed, false);
  });

  it("resolves the smṛti/dveṣa/abhiniveśa diacritic spellings to their ASCII ids", () => {
    assert.equal(
      principleExpressedForModule("yoga", "smṛti", { dominant_vritti: "smriti" }, ""),
      true,
    );
    assert.equal(
      principleExpressedForModule("yoga", "dveṣa", { dominant_klesha: "dvesha" }, ""),
      true,
    );
    assert.equal(
      principleExpressedForModule("yoga", "abhiniveśa", { dominant_klesha: "abhinivesha" }, ""),
      true,
    );
  });
});

function dharmaCase(overrides: Partial<EvalCase> = {}): EvalCase {
  return {
    id: "dharma-field",
    module: "dharma",
    title: "field-aware",
    input: {
      module: "dharma",
      dilemma: "Take the corporate job or stay at the non-profit.",
      option_a: "Take the corporate job",
      option_b: "Stay at the non-profit",
    },
    expectedPrinciples: ["dharma", "artha", "mokṣa"],
    prohibitedClaims: [],
    archiveTerms: [],
    evaluationCriteria: [
      { id: "structure", description: "matrix", kind: "dharma_purushartha_matrix" },
      { id: "principles", description: "principles", kind: "required_principle" },
    ],
    ...overrides,
  };
}

function cell(analysis: string) {
  return { short_term: 0.5, long_term: 0.5, analysis };
}

describe("dharma: field-aware puruṣārtha principles", () => {
  it("accepts substantive matrix analysis that never says mokṣa", () => {
    const result = evaluateCase(dharmaCase(), {
      dominant_tension: "Artha vs Dharma",
      synthesis: "The corporate role pays more but costs you your values.",
      recommendation: "Weigh long-term fulfillment against short-term pay.",
      matrix: {
        option_a: {
          dharma: cell("The grind pulls you from your values."),
          artha: cell("Money flows in fast."),
          kama: cell("The work feels routine."),
          moksha: cell("Little room for inner freedom in a corporate maze."),
        },
        option_b: {
          dharma: cell("You are already living your values."),
          artha: cell("Pay is modest but steady."),
          kama: cell("Creative work sparks joy."),
          moksha: cell("Purposeful work brings a sense of inner peace."),
        },
      },
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "pass");
  });

  it("still flags a goal with no substantive analysis on either option", () => {
    const result = evaluateCase(dharmaCase(), {
      dominant_tension: "Artha vs Dharma",
      synthesis: "x",
      recommendation: "x",
      matrix: {
        option_a: {
          dharma: cell("The grind pulls you from your values."),
          artha: cell("Money flows in fast."),
          kama: cell("The work feels routine."),
          moksha: cell(""),
        },
        option_b: {
          dharma: cell("You are already living your values."),
          artha: cell("Pay is modest but steady."),
          kama: cell("Creative work sparks joy."),
          moksha: cell("ok"),
        },
      },
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "flag_for_review");
    assert.ok(principles?.detail.includes("mokṣa"));
  });
});

describe("missingPrinciplesForModule falls back for non-structured modules", () => {
  it("behaves like lexical matching for syadvada, pramana, debate", () => {
    const missing = missingPrinciplesForModule(
      "syadvada",
      { perspectives: [] },
      "In some respect, it is.",
      ["syāt", "avaktavya"],
    );
    assert.deepEqual(missing, ["avaktavya"]);
  });
});
