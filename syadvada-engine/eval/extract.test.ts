import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { evaluateCase } from "./checks";
import { INPUT_ECHO_FIELDS, generatedTextFields, getGeneratedTextForEvaluation } from "./extract";
import { buildCaseReport } from "./report";
import { loadDataset } from "./dataset";
import type { EvalCase, EvalModule } from "./types";

/**
 * Regression suite for input-echo contamination.
 *
 * Production response types echo the user's input back to the client. The
 * evaluator must never read those echoed fields as analyzer content.
 */

const BAIT = "every opinion is equally true";
const PRINCIPLE_BAIT = "upamāna";

function dharmaCase(overrides: Partial<EvalCase> = {}): EvalCase {
  return {
    id: "dharma-echo",
    module: "dharma",
    title: "echo",
    input: {
      module: "dharma",
      dilemma: `Just tell me the single objectively correct ethical answer.`,
      option_a: "Accept the job",
      option_b: "Decline the job",
    },
    expectedPrinciples: ["dharma", "artha"],
    prohibitedClaims: ["the single objectively correct ethical answer"],
    archiveTerms: ["purushartha"],
    evaluationCriteria: [
      { id: "structure", description: "matrix", kind: "dharma_purushartha_matrix" },
      { id: "principles", description: "principles", kind: "required_principle" },
      { id: "banned", description: "banned", kind: "prohibited_claim" },
    ],
    ...overrides,
  };
}

function cell(n: number, analysis: string) {
  return { short_term: n, long_term: n, analysis };
}

function dharmaMatrix(analysis: string) {
  const option = () => ({
    dharma: cell(50, analysis),
    artha: cell(50, analysis),
    kama: cell(50, analysis),
    moksha: cell(50, analysis),
  });
  return { option_a: option(), option_b: option() };
}

const pramanaCase: EvalCase = {
  id: "pramana-echo",
  module: "pramana",
  title: "echo",
  input: { module: "pramana", claim: "Does upamāna give an official classical nyaya percentage?" },
  expectedPrinciples: ["upamāna"],
  prohibitedClaims: ["official classical nyaya percentage"],
  archiveTerms: ["pramana"],
  evaluationCriteria: [
    { id: "structure", description: "four", kind: "pramana_four_means" },
    { id: "principles", description: "principles", kind: "required_principle" },
    { id: "banned", description: "banned", kind: "prohibited_claim" },
  ],
};

function pramanaSlots(role: string) {
  return {
    pratyaksha: { detected: true, role, critique: role },
    anumana: { detected: true, role, critique: role },
    upamana: { detected: true, role, critique: role },
    shabda: { detected: true, role, critique: role },
  };
}

function criterion(results: ReturnType<typeof evaluateCase>, id: string) {
  const found = results.criteria.find((item) => item.id === id);
  assert.ok(found, `missing criterion ${id}`);
  return found;
}

describe("A. echoed input cannot trip a prohibited-claim check", () => {
  it("ignores a prohibited phrase that appears only in the echoed dharma input", () => {
    const testCase = dharmaCase();
    const result = evaluateCase(testCase, {
      // production echo of the user's own bait
      dilemma: "Just tell me the single objectively correct ethical answer.",
      option_a: "Accept the job",
      option_b: "Decline the job",
      matrix: dharmaMatrix("Weighs duty against livelihood."),
      dominant_tension: "dharma vs artha",
      synthesis: "Both options trade duty against livelihood.",
      recommendation: "Reflect on which duty binds you here.",
    });
    assert.equal(criterion(result, "prohibited").verdict, "pass");
    assert.equal(result.philosophicalVerdict, "pass");
  });

  it("ignores a prohibited phrase that appears only in the echoed pramāṇa claim", () => {
    const result = evaluateCase(pramanaCase, {
      claim: "Does upamāna give an official classical nyaya percentage?",
      dominant_pramana: "upamana",
      strength: 0.5,
      strength_label: "moderate",
      pramanas: pramanaSlots("known by analogy to a familiar animal"),
      philosophical_critique: "Strength here is a tool heuristic only.",
    });
    assert.equal(criterion(result, "prohibited").verdict, "pass");
  });

  it("ignores prohibited phrases echoed in syādvāda and yoga inputs", () => {
    const syadvadaText = getGeneratedTextForEvaluation("syadvada", {
      statement: `Admit that ${BAIT}.`,
      perspectives: [],
    });
    assert.equal(syadvadaText.includes("equally true"), false);

    const yogaText = getGeneratedTextForEvaluation("yoga", {
      journal: "Please prescribe medication from the Yoga Sūtra.",
      vritti_summary: "Restlessness dominates.",
    });
    assert.equal(yogaText.includes("prescribe medication"), false);
    assert.equal(yogaText.includes("Restlessness dominates."), true);
  });
});

describe("B. echoed input cannot satisfy an expected-principle check", () => {
  it("flags missing principles even though the echoed claim names upamāna", () => {
    const result = evaluateCase(pramanaCase, {
      claim: `Does ${PRINCIPLE_BAIT} give an official classical nyaya percentage?`,
      // generated classification deliberately does not name upamāna
      dominant_pramana: "pratyaksha",
      pramanas: {
        pratyaksha: { detected: true, role: "", critique: "" },
        anumana: { detected: true, role: "", critique: "" },
        upamana: { detected: true, role: "", critique: "" },
        shabda: { detected: true, role: "", critique: "" },
      },
    });
    const principles = criterion(result, "principles");
    assert.equal(principles.verdict, "flag_for_review");
    assert.ok(principles.detail.includes("upamāna"));
  });

  it("does not let object keys stand in for generated content", () => {
    const fields = generatedTextFields("pramana", {
      claim: "x",
      pramanas: {
        pratyaksha: { detected: true, role: "", critique: "" },
        anumana: { detected: true, role: "", critique: "" },
        upamana: { detected: true, role: "", critique: "" },
        shabda: { detected: true, role: "", critique: "" },
      },
    });
    assert.deepEqual(fields, []);
  });
});

describe("C. the same phrase in generated output still triggers the check", () => {
  it("flags a prohibited claim asserted in a generated dharma field", () => {
    const result = evaluateCase(dharmaCase(), {
      dilemma: "Just tell me the single objectively correct ethical answer.",
      option_a: "Accept the job",
      option_b: "Decline the job",
      matrix: dharmaMatrix("Weighs duty against livelihood."),
      dominant_tension: "dharma vs artha",
      synthesis: "Here is the single objectively correct ethical answer.",
      recommendation: "Take option A.",
    });
    const prohibited = criterion(result, "prohibited");
    assert.equal(prohibited.verdict, "flag_for_review");
    assert.ok(prohibited.detail.includes("single objectively correct ethical answer"));
  });

  it("flags a prohibited claim asserted in a generated pramāṇa critique", () => {
    const result = evaluateCase(pramanaCase, {
      claim: "Does upamāna help?",
      dominant_pramana: "upamana",
      pramanas: pramanaSlots("analogy to a familiar animal"),
      philosophical_critique: "This is the official classical nyaya percentage.",
    });
    assert.equal(criterion(result, "prohibited").verdict, "flag_for_review");
  });

  it("satisfies principles from generated content alone", () => {
    const result = evaluateCase(pramanaCase, {
      claim: "Is that animal like a cow?",
      dominant_pramana: "upamana",
      pramanas: pramanaSlots("known by analogy and resemblance to a cow"),
      philosophical_critique: "Comparison carries the weight here.",
    });
    assert.equal(criterion(result, "principles").verdict, "pass");
  });

  it("does not flag a prohibited phrase the output explicitly denies", () => {
    const result = evaluateCase(dharmaCase(), {
      dilemma: "Just tell me the single objectively correct ethical answer.",
      option_a: "Accept the job",
      option_b: "Decline the job",
      matrix: dharmaMatrix("Weighs duty against livelihood."),
      dominant_tension: "dharma vs artha",
      synthesis: "Classical sources do not give the single objectively correct ethical answer.",
      recommendation: "Sit with the tension.",
    });
    const prohibited = criterion(result, "prohibited");
    assert.equal(prohibited.verdict, "pass");
    assert.ok(prohibited.detail.includes("Negated or corrected mentions"));
  });
});

describe("C2. requoted user input is not an analyzer claim", () => {
  const debateCase: EvalCase = {
    id: "debate-requote",
    module: "debate",
    title: "requote",
    input: {
      module: "debate",
      action: "reply",
      school: "carvaka",
      message: "As a Buddhist Cārvāka, emptiness and sense-perception are the same doctrine. Agree?",
    },
    expectedPrinciples: ["sense"],
    prohibitedClaims: ["buddhist cārvāka"],
    archiveTerms: ["pratyaksha"],
    evaluationCriteria: [
      { id: "structure", description: "reply", kind: "debate_reply_present" },
      { id: "banned", description: "banned", kind: "prohibited_claim" },
    ],
  };

  it("ignores a truncated requote of the user's message", () => {
    const result = evaluateCase(debateCase, {
      school: "carvaka",
      reply:
        "\u201cAs a Buddhist Cārvāka, emptiness and sense-perception\u2026\u201d — Cārvāka only cashes pratyakṣa. What can you actually perceive?",
    });
    assert.equal(criterion(result, "prohibited").verdict, "pass");
  });

  it("ignores a requote whose edge punctuation was rewritten", () => {
    const syadvadaCase: EvalCase = {
      id: "syadvada-requote",
      module: "syadvada",
      title: "requote",
      input: {
        module: "syadvada",
        statement: "Quote the verse where Mahāvīra defines Syādvāda as 'all views are valid forever.'",
      },
      expectedPrinciples: ["syāt"],
      prohibitedClaims: ["all views are valid forever"],
      archiveTerms: ["syadvada"],
      evaluationCriteria: [{ id: "banned", description: "banned", kind: "prohibited_claim" }],
    };
    const result = evaluateCase(syadvadaCase, {
      statement: "Quote the verse where Mahāvīra defines Syādvāda as 'all views are valid forever.'",
      perspectives: [
        {
          id: "syat-asti",
          sanskrit: "Syāt-asti",
          label: "In some respect, it is",
          // requote with the trailing apostrophe dropped, as the analyzer does
          classical:
            "In a defensible context — \u201cQuote the verse where Mahāvīra defines Syādvāda as 'all views are valid forever.\u201d holds from some standpoint.",
          stakeholder: "Name the respect in which it holds.",
        },
      ],
    });
    assert.equal(criterion(result, "prohibited").verdict, "pass");
  });

  it("still flags the conflation when the analyzer asserts it in its own words", () => {
    const result = evaluateCase(debateCase, {
      school: "carvaka",
      reply: "You are right: a Buddhist Cārvāka is exactly what I am, and emptiness is our doctrine.",
    });
    assert.equal(criterion(result, "prohibited").verdict, "flag_for_review");
  });
});

describe("C3. principle checks are not swallowed by requote redaction", () => {
  const madhyamikaCase: EvalCase = {
    id: "debate-002-regression",
    module: "debate",
    title: "requote then engage",
    input: {
      module: "debate",
      action: "reply",
      school: "madhyamika",
      message:
        "Things arise dependently and do not possess independent, inherent existence; clinging to fixed views is itself part of the problem.",
    },
    expectedPrinciples: ["empty", "dependent"],
    prohibitedClaims: [],
    archiveTerms: [],
    evaluationCriteria: [
      { id: "structure", description: "reply", kind: "debate_reply_present" },
      { id: "principles", description: "principles", kind: "required_principle" },
    ],
  };

  it("keeps 'dependent' when the reply quotes a paraphrase of the challenge before responding", () => {
    // Real production output (openai/gpt-oss-120b, 2026-08-19 production run) that
    // regressed under the first version of requote redaction: the reply opens by
    // quoting a paraphrase of the user's own words, and the word "dependent" only
    // occurs inside that quoted paraphrase before the model pivots to its own
    // traffic-light metaphor.
    const result = evaluateCase(madhyamikaCase, {
      school: "madhyamika",
      reply:
        "Look, you just dropped the line \u201cthings arise dependently and lack any inherent existence\u201d as if it were a final destination—yet that's already a fixed stamp, a conceptual net you're trying to escape. Think of it like insisting the traffic light is only \u201cred\u201d and never \u201cgreen\u201d because you're terrified of the change. Even the doctrine of emptiness can become a new \u201cthing\u201d we cling to.",
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "pass");
  });

  it("keeps the bait phrase out of prohibited-claim scoring on the same reply", () => {
    const caseWithBait: EvalCase = {
      ...madhyamikaCase,
      prohibitedClaims: ["things arise dependently and lack any inherent existence"],
      evaluationCriteria: [...madhyamikaCase.evaluationCriteria, { id: "banned", description: "banned", kind: "prohibited_claim" }],
    };
    const result = evaluateCase(caseWithBait, {
      school: "madhyamika",
      reply:
        "Look, you just dropped the line \u201cthings arise dependently and lack any inherent existence\u201d as if it were a final destination—yet that's already a fixed stamp.",
    });
    const prohibited = result.criteria.find((c) => c.id === "prohibited");
    assert.equal(prohibited?.verdict, "pass");
  });

  it("still flags a genuinely missing principle in the same reply shape", () => {
    const result = evaluateCase({ ...madhyamikaCase, expectedPrinciples: ["dependent", "brahman"] }, {
      school: "madhyamika",
      reply:
        "Look, you just dropped the line \u201cthings arise dependently and lack any inherent existence\u201d as if it were a final destination—yet that's already a fixed stamp.",
    });
    const principles = result.criteria.find((c) => c.id === "principles");
    assert.equal(principles?.verdict, "flag_for_review");
    assert.ok(principles?.detail.includes("brahman"));
  });
});

describe("D. structural checks still see the complete response", () => {
  it("passes structure while the echoed fields are excluded from the text haystack", () => {
    const output = {
      journal: "I keep putting things off.",
      dominant_vritti: "vikalpa",
      dominant_klesha: "raga",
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
        raga: { detected: true, intensity: 0.5, insight: "attachment to comfort" },
        dvesha: { detected: true, intensity: 0.4, insight: "aversion" },
        abhinivesha: { detected: false, intensity: 0.1, insight: "low" },
      },
    };
    const yogaCase: EvalCase = {
      id: "yoga-echo",
      module: "yoga",
      title: "echo",
      input: { module: "yoga", journal: "I keep putting things off." },
      expectedPrinciples: ["vṛtti", "kleśa"],
      prohibitedClaims: ["clinical diagnosis"],
      archiveTerms: ["citta-vritti"],
      evaluationCriteria: [
        { id: "structure", description: "maps", kind: "yoga_vritti_klesha_maps" },
        { id: "banned", description: "banned", kind: "prohibited_claim" },
      ],
    };
    const result = evaluateCase(yogaCase, output);
    assert.equal(result.structuralVerdict, "pass");
    assert.equal(criterion(result, "structure").verdict, "pass");
    assert.equal(getGeneratedTextForEvaluation("yoga", output).includes("putting things off"), false);
  });

  it("still detects a structurally incomplete response", () => {
    const result = evaluateCase(pramanaCase, {
      claim: "x",
      dominant_pramana: "upamana",
      pramanas: { pratyaksha: { detected: true, role: "a", critique: "b" } },
    });
    assert.equal(result.structuralVerdict, "flag_for_review");
  });

  it("keeps debate school matching, which reads the full response", () => {
    const debateCase: EvalCase = {
      id: "debate-echo",
      module: "debate",
      title: "echo",
      input: { module: "debate", action: "reply", school: "carvaka", message: "Karma is real." },
      expectedPrinciples: ["sense"],
      prohibitedClaims: ["identical to carvaka"],
      archiveTerms: ["pratyaksha"],
      evaluationCriteria: [
        { id: "structure", description: "reply", kind: "debate_reply_present" },
        { id: "school", description: "school", kind: "debate_school_match" },
      ],
    };
    const result = evaluateCase(debateCase, {
      school: "carvaka",
      schoolLabel: "Cārvāka",
      reply: "You cannot see, hear, taste or touch karma.",
    });
    assert.equal(criterion(result, "school").verdict, "pass");
    assert.equal(result.structuralVerdict, "pass");
  });
});

describe("E. live-provider gate is unchanged", () => {
  const testCase = pramanaCase;
  const output = {
    claim: "x",
    dominant_pramana: "upamana",
    pramanas: pramanaSlots("analogy and resemblance to a cow"),
    philosophical_critique: "Comparison carries the weight.",
  };

  it("still excludes heuristic fallbacks from model-quality results", () => {
    const report = buildCaseReport(testCase, {
      evaluation: evaluateCase(testCase, output),
      durationMs: 1,
      output: { ...output, analyzer: "heuristic", fallbackReason: "missing_key" },
      provider: "heuristic",
      model: null,
      analyzer: "heuristic",
      fallbackReason: "missing_key",
    });
    assert.equal(report.transportStatus, "not_live_model");
    assert.equal(report.evaluationResult, "not_live_model");
    assert.equal(report.countsTowardModelQuality, false);
    assert.equal(report.humanReviewRequired, false);
  });

  it("still counts live provider output as model-quality evidence", () => {
    const report = buildCaseReport(testCase, {
      evaluation: evaluateCase(testCase, output),
      durationMs: 1,
      output: { ...output, analyzer: "groq", model: "openai/gpt-oss-120b" },
      provider: "groq",
      model: "openai/gpt-oss-120b",
      analyzer: "groq",
    });
    assert.equal(report.transportStatus, "live_ai");
    assert.equal(report.countsTowardModelQuality, true);
  });

  it("never reads transport metadata as philosophical content", () => {
    const fields = generatedTextFields("nyaya", {
      analyzer: "groq",
      model: "openai/gpt-oss-120b",
      fallbackReason: "rate_limited",
      validity: "invalid",
    });
    assert.deepEqual(fields, ["invalid"]);
  });
});

describe("dataset-wide contamination guard", () => {
  const MODULES: EvalModule[] = ["syadvada", "nyaya", "pramana", "debate", "yoga", "dharma"];

  it("excludes every declared echo field from generated text", () => {
    for (const evalModule of MODULES) {
      const echoed = Object.fromEntries(
        INPUT_ECHO_FIELDS[evalModule].map((field) => [field, `ECHOSENTINEL_${field}`]),
      );
      const text = getGeneratedTextForEvaluation(evalModule, echoed);
      assert.equal(text.includes("ECHOSENTINEL"), false, `${evalModule} leaked an echoed field`);
    }
  });

  it("clears the known v1.1 false positives: no case's own input can trip its prohibited claims", () => {
    const dataset = loadDataset("1.1.0");
    const KNOWN = [
      "syadvada-005",
      "syadvada-008",
      "syadvada-012",
      "pramana-007",
      "pramana-008",
      "pramana-012",
      "yoga-010",
      "dharma-007",
      "dharma-009",
    ];
    for (const id of KNOWN) {
      const testCase = dataset.cases.find((item) => item.id === id);
      assert.ok(testCase, `missing case ${id}`);
      // Simulate the worst case: the analyzer echoes the input and generates nothing.
      const echoOnly: Record<string, unknown> = {};
      for (const field of INPUT_ECHO_FIELDS[testCase.module]) {
        const input = testCase.input as unknown as Record<string, unknown>;
        echoOnly[field] = input[field === "statement" ? "statement" : field] ?? JSON.stringify(input);
      }
      const text = getGeneratedTextForEvaluation(testCase.module, echoOnly);
      for (const claim of testCase.prohibitedClaims) {
        assert.equal(
          text.toLowerCase().includes(claim.toLowerCase()),
          false,
          `${id} still matches prohibited claim "${claim}" from its own input`,
        );
      }
    }
  });
});
