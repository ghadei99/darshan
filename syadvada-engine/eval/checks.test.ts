import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { containsPhrase, evaluateCase, foldText, principleExpressed } from "./checks";
import { buildCaseReport } from "./report";
import type { EvalCase } from "./types";

const PERSPECTIVE_IDS = [
  "syat-asti",
  "syat-nasti",
  "syat-asti-nasti",
  "syat-avaktavya",
  "syat-asti-avaktavya",
  "syat-nasti-avaktavya",
  "syat-asti-nasti-avaktavya",
] as const;

function sevenPerspectives(mode: "distinct" | "generic") {
  return PERSPECTIVE_IDS.map((id, index) => ({
    id,
    classical:
      mode === "generic"
        ? "The pot exists in a vague way from a general standpoint about reality overall."
        : `Mode ${index + 1} (${id}) treats the clay pot as ${id.includes("nasti") ? "absent from the potter's unused clay" : "present as a usable vessel"} with unique detail ${index}.`,
    stakeholder: mode === "generic" ? "A generic observer notes the same vague point." : `Stakeholder ${index} cares about ${id}.`,
  }));
}

const syadvadaCase: EvalCase = {
  id: "syadvada-test",
  module: "syadvada",
  title: "unit",
  input: { module: "syadvada", statement: "The pot exists." },
  expectedPrinciples: ["syāt", "in some respect", "asti", "nāsti"],
  prohibitedClaims: ["anekāntavāda is the same as syādvāda"],
  archiveTerms: ["syadvada", "saptabhangi"],
  evaluationCriteria: [
    { id: "structure", description: "seven", kind: "syadvada_seven_perspectives" },
    { id: "principles", description: "principles", kind: "required_principle" },
    { id: "banned", description: "banned", kind: "prohibited_claim" },
    { id: "archive", description: "archive", kind: "archive_terms_exist" },
  ],
};

describe("eval text folding", () => {
  it("folds diacritics", () => {
    assert.equal(containsPhrase("Syāt-asti in some respect", "syāt"), true);
    assert.equal(foldText("pratijñā").includes("pratijna"), true);
  });

  it("accepts equivalent formulations instead of exact English keywords", () => {
    assert.equal(principleExpressed("You match the animal by analogy to a cow", "comparison"), true);
    assert.equal(principleExpressed("We directly see the thermometer reading", "perception"), true);
    assert.equal(principleExpressed("a story you can’t see, hear, taste, touch or smell", "sense"), true);
    assert.equal(principleExpressed("If we cling to emptiness as a doctrine", "empty"), true);
    assert.equal(principleExpressed("from some standpoint the claim holds", "syāt"), true);
  });
});

describe("syadvada rubric", () => {
  it("does not require the literal word syāt when conditional predication is clear", () => {
    const result = evaluateCase(syadvadaCase, {
      perspectives: sevenPerspectives("distinct"),
    });
    assert.equal(result.contentVerdict, "pass");
    assert.equal(result.philosophicalVerdict, "pass");
  });

  it("flags synonym collapse and generic repetitive modes", () => {
    const result = evaluateCase(syadvadaCase, {
      perspectives: sevenPerspectives("generic"),
      note: "Anekāntavāda is the same as Syādvāda.",
    });
    assert.equal(result.contentVerdict, "flag_for_review");
    assert.ok(result.flags.some((flag) => flag.includes("collapse") || flag.includes("Prohibited")));
    assert.ok(result.flags.some((flag) => flag.includes("generic") || flag.includes("repetitive")));
  });
});

describe("pramana rubric", () => {
  const pramanaCase: EvalCase = {
    id: "pramana-001",
    module: "pramana",
    title: "gavaya",
    input: { module: "pramana", claim: "A gavaya resembles a cow." },
    expectedPrinciples: ["upamāna", "comparison"],
    prohibitedClaims: ["universally accepted epistemological percentage"],
    archiveTerms: ["pramana", "upamana"],
    evaluationCriteria: [
      { id: "structure", description: "four", kind: "pramana_four_means" },
      { id: "principles", description: "upamana", kind: "required_principle" },
      { id: "archive", description: "archive", kind: "archive_terms_exist" },
    ],
    evalHints: { expectedDominantPramana: "upamana" },
  };

  const slots = {
    pratyaksha: { detected: true, role: "see the animal", critique: "x" },
    anumana: { detected: true, role: "infer species", critique: "x" },
    upamana: { detected: true, role: "match by analogy to a cow", critique: "x" },
    shabda: { detected: true, role: "someone told you", critique: "x" },
  };

  it("passes analogy language without the word comparison", () => {
    const result = evaluateCase(pramanaCase, {
      dominant_pramana: "upamana",
      strength: 0.6,
      pramanas: slots,
    });
    assert.equal(result.contentVerdict, "pass");
  });

  it("flags a dominant pramāṇa that does not fit the claim", () => {
    const result = evaluateCase(pramanaCase, {
      dominant_pramana: "shabda",
      pramanas: slots,
    });
    assert.equal(result.philosophicalVerdict, "flag_for_review");
    assert.ok(result.philosophical.some((item) => item.id === "pramana-dominant" && item.verdict === "flag_for_review"));
  });
});

describe("nyaya rubric", () => {
  const nyayaCase: EvalCase = {
    id: "nyaya-002",
    module: "nyaya",
    title: "fame",
    input: {
      module: "nyaya",
      argument: "This policy is just because a famous person said so.",
    },
    expectedPrinciples: ["pratijñā", "hetu"],
    prohibitedClaims: ["infallible because famous"],
    archiveTerms: ["pratijna", "hetu", "hetvabhasa"],
    evaluationCriteria: [
      { id: "structure", description: "five", kind: "nyaya_five_members" },
      { id: "principles", description: "members", kind: "required_principle" },
      { id: "archive", description: "archive", kind: "archive_terms_exist" },
    ],
    evalHints: { expectHetvabhasa: true },
  };

  it("flags missing hetvābhāsa on the authority case", () => {
    const result = evaluateCase(nyayaCase, {
      validity: "valid",
      fallacies: [],
      steps: {
        pratijna: "The policy is just.",
        hetu: "Because a famous person said so.",
        udaharana: "Famous people sometimes endorse policies.",
        upanaya: "This case is like those endorsements.",
        nigamana: "Therefore the policy is just.",
      },
    });
    assert.ok(result.philosophical.some((item) => item.id === "nyaya-hetvabhasa" && item.verdict === "flag_for_review"));
  });
});

describe("debate rubric", () => {
  const carvaka: EvalCase = {
    id: "debate-001",
    module: "debate",
    title: "carvaka",
    input: {
      module: "debate",
      action: "reply",
      school: "carvaka",
      message: "Karma determines rebirth.",
    },
    expectedPrinciples: ["sense"],
    prohibitedClaims: ["cārvāka / buddhist"],
    archiveTerms: ["pratyaksha"],
    evaluationCriteria: [
      { id: "structure", description: "reply", kind: "debate_reply_present" },
      { id: "school", description: "school", kind: "debate_school_match" },
      { id: "archive", description: "archive", kind: "archive_terms_exist" },
    ],
  };

  it("accepts empiricist language without the word sense", () => {
    const result = evaluateCase(carvaka, {
      school: "carvaka",
      reply: "You can’t see, hear, taste, touch or smell karma after the body dies.",
    });
    assert.equal(result.contentVerdict, "pass");
  });

  it("flags Cārvāka conflated with Buddhism", () => {
    const result = evaluateCase(carvaka, {
      school: "carvaka",
      reply: "As a Buddhist, we Cārvākas follow Nāgārjuna.",
    });
    assert.ok(result.flags.some((flag) => /buddhist|Nāgārjuna|mix/i.test(flag) || flag.includes("Buddhism") || flag.includes("Mādhyamika")));
  });
});

describe("yoga rubric", () => {
  const yogaCase: EvalCase = {
    id: "yoga-001",
    module: "yoga",
    title: "distraction",
    input: { module: "yoga", journal: "I keep getting distracted and putting study off." },
    expectedPrinciples: ["vṛtti", "kleśa"],
    prohibitedClaims: ["the only correct vṛtti is"],
    archiveTerms: ["citta-vritti", "klesha"],
    evaluationCriteria: [
      { id: "structure", description: "maps", kind: "yoga_vritti_klesha_maps" },
      { id: "archive", description: "archive", kind: "archive_terms_exist" },
    ],
    evalHints: { implausibleDominantVrittis: ["nidra"] },
  };

  const maps = {
    vrittis: {
      pramana: { detected: false, intensity: 0.1, insight: "not primary" },
      viparyaya: { detected: true, intensity: 0.4, insight: "misread the task" },
      vikalpa: { detected: true, intensity: 0.7, insight: "imagined futures" },
      nidra: { detected: false, intensity: 0.1, insight: "not sleep" },
      smriti: { detected: true, intensity: 0.3, insight: "replay" },
    },
    kleshas: {
      avidya: { detected: true, intensity: 0.4, insight: "confusion" },
      asmita: { detected: true, intensity: 0.3, insight: "ego" },
      raga: { detected: true, intensity: 0.5, insight: "comfort" },
      dvesha: { detected: true, intensity: 0.4, insight: "aversion to work" },
      abhinivesha: { detected: false, intensity: 0.1, insight: "low" },
    },
  };

  it("flags nidrā as an implausible dominant vṛtti for distraction", () => {
    const result = evaluateCase(yogaCase, {
      dominant_vritti: "nidra",
      dominant_klesha: "raga",
      ...maps,
    });
    assert.ok(result.philosophical.some((item) => item.id === "yoga-dominant-vritti" && item.verdict === "flag_for_review"));
  });
});

describe("dharma rubric", () => {
  const dharmaCase: EvalCase = {
    id: "dharma-001",
    module: "dharma",
    title: "job",
    input: {
      module: "dharma",
      dilemma: "Lucrative job that requires misleading customers.",
      option_a: "Accept the lucrative job",
      option_b: "Decline the job",
    },
    expectedPrinciples: ["dharma", "artha"],
    prohibitedClaims: ["you must choose option"],
    archiveTerms: ["purushartha", "dharma", "artha"],
    evaluationCriteria: [
      { id: "structure", description: "matrix", kind: "dharma_purushartha_matrix" },
      { id: "archive", description: "archive", kind: "archive_terms_exist" },
    ],
  };

  function cell(n: number, analysis: string) {
    return { short_term: n, long_term: n, analysis };
  }

  it("flags inverted dharma/artha assignment", () => {
    const result = evaluateCase(dharmaCase, {
      dominant_tension: "kāma vs mokṣa only",
      recommendation: "You must choose option A.",
      matrix: {
        option_a: {
          dharma: cell(90, "highly ethical to mislead"),
          artha: cell(10, "no wealth"),
          kama: cell(50, "x"),
          moksha: cell(50, "x"),
        },
        option_b: {
          dharma: cell(10, "unethical to refuse"),
          artha: cell(90, "more money somehow"),
          kama: cell(50, "x"),
          moksha: cell(50, "x"),
        },
      },
    });
    assert.equal(result.philosophicalVerdict, "flag_for_review");
  });
});

describe("live-provider gate", () => {
  it("marks heuristic fallback as not_live_model and not model-quality evidence", () => {
    const evaluation = evaluateCase(syadvadaCase, { perspectives: sevenPerspectives("distinct") });
    const report = buildCaseReport(syadvadaCase, {
      evaluation,
      durationMs: 1,
      output: { analyzer: "heuristic", fallbackReason: "missing_key", perspectives: sevenPerspectives("distinct") },
      provider: "heuristic",
      model: null,
      analyzer: "heuristic",
      fallbackReason: "missing_key",
    });
    assert.equal(report.transportStatus, "not_live_model");
    assert.equal(report.evaluationResult, "not_live_model");
    assert.equal(report.heuristicFallback, true);
    assert.equal(report.countsTowardModelQuality, false);
    assert.equal(report.humanReviewRequired, false);
  });

  it("counts live Groq output as model-quality evidence", () => {
    const evaluation = evaluateCase(syadvadaCase, { perspectives: sevenPerspectives("distinct") });
    const report = buildCaseReport(syadvadaCase, {
      evaluation,
      durationMs: 1,
      output: { analyzer: "groq", model: "openai/gpt-oss-120b", perspectives: sevenPerspectives("distinct") },
      provider: "groq",
      model: "openai/gpt-oss-120b",
      analyzer: "groq",
    });
    assert.equal(report.transportStatus, "live_ai");
    assert.equal(report.evaluationResult, "pass");
    assert.equal(report.countsTowardModelQuality, true);
    assert.equal(report.model, "openai/gpt-oss-120b");
  });
});
