import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/debate/route";
import { setGroqFetchForTests } from "@/lib/ai/groq/impl";
import { processDebate } from "./analyzer";
import { evaluateDebate, evaluateDebateWithFallback } from "./evaluator";
import { detectExactDuplicate, makeArgumentId } from "./ledger";
import {
  validateEvaluatorOutput,
  validateRoundModelOutput,
} from "./schema";
import { applySemanticUpdate, deriveDebateState } from "./state";
import type { DebateMessage } from "./types";

/** Exact 6-round Nyāya vs Cārvāka manual acceptance failure fixture. */
const MANUAL_NYAYA_CARVAKA_HISTORY: DebateMessage[] = [
  {
    role: "user",
    content:
      "I am arguing from Nyāya: can inference constitute an independent means of valid knowledge alongside perception?",
  },
  {
    role: "opponent",
    content:
      "Inference is useful in everyday life—seeing smoke and expecting fire helps us act—but without direct sensory verification it cannot establish knowledge on its own.",
  },
  {
    role: "user",
    content:
      "If perception is your sole standard, can perception itself be mistaken, as in a mirage, and was your own epistemic rule established by perception?",
  },
  {
    role: "opponent",
    content:
      "Perception can certainly err in particular cases, and our rule that only perception yields knowledge is a pragmatic guideline rather than a demonstrated metaphysical truth.",
  },
  {
    role: "user",
    content:
      "If inference is practically useful and perception can err, what standard would ever satisfy you?",
  },
  {
    role: "opponent",
    content:
      "To count as independent knowledge, inference must give us a universal relation whose truth no subsequent perception could ever falsify.",
  },
  {
    role: "user",
    content:
      "Demanding an inference that no future perception could ever falsify sets an impossible standard that even perception does not meet.",
  },
  {
    role: "opponent",
    content:
      "Even so, an inference still requires sensory verification before we can treat its conclusion as knowledge.",
  },
  {
    role: "user",
    content:
      "Are you still demanding an inference whose truth can never be overturned by future perception?",
  },
  {
    role: "opponent",
    content:
      "I am not demanding an inference that could never be overturned; I only ask for defeasible sensory confirmation of the inferred claim.",
  },
  {
    role: "user",
    content:
      "In turn 6 you demanded an unfalsifiable universal relation, yet in turn 10 you denied making that demand. Which standard do you hold?",
  },
  {
    role: "opponent",
    content:
      "Practical inference is a revisable guide when checked by observation, whereas unobservable metaphysical claims remain unestablished.",
  },
];

describe("semantic reasoning engine & manual failure regression", () => {
  const prevProvider = process.env.AI_PROVIDER;
  const prevKey = process.env.GROQ_API_KEY;

  afterEach(() => {
    setGroqFetchForTests(undefined);
    if (prevProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prevKey;
  });

  it("reproduces the legacy lexical failures on the 6-round Nyāya-Cārvāka fixture", () => {
    const legacyState = deriveDebateState("carvaka", MANUAL_NYAYA_CARVAKA_HISTORY);
    const legacyConclusion = evaluateDebate("carvaka", MANUAL_NYAYA_CARVAKA_HISTORY);

    // Legacy tracker copied Turn 1 verbatim and missed implicit admissions/contradictions
    assert.equal(legacyState.question, MANUAL_NYAYA_CARVAKA_HISTORY[0].content);
    assert.equal(legacyConclusion.concessions?.length, 0);
    assert.equal(legacyConclusion.contradictions?.length, 0);
    assert.equal(legacyConclusion.resolved_questions?.length, 0);
    assert.match(legacyConclusion.summary, /Limited heuristic analysis/i);
  });

  it("captures concise theses, ledger, admissions vs concessions, and apparent contradictions in one round call", async () => {
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "gsk_test_valid_key_123456";

    setGroqFetchForTests(async () => {
      const payload = {
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                reply:
                  "You are right to press that tension. I withdraw the demand for an unfalsifiable inference; what remains is that unobservable claims lack sensory confirmation.",
                semanticUpdate: {
                  centralQuestion:
                    "Can inference constitute an independent means of valid knowledge?",
                  challengerThesis:
                    "Inference can produce valid knowledge distinct from perception.",
                  philosopherThesis:
                    "Inference is practically useful but does not independently establish knowledge without direct sensory confirmation.",
                  phase: "evaluation",
                  ledgerEntries: [
                    {
                      id: makeArgumentId(11, "user", 1),
                      speaker: "user",
                      turn: 11,
                      proposition:
                        "Cārvāka's turn 10 denial conflicts with its turn 6 demand for an unfalsifiable universal relation.",
                      premises: [
                        "Turn 6 demanded an inference no subsequent perception could falsify.",
                        "Turn 10 denied demanding an inference that could never be overturned.",
                      ],
                      conclusion: "Cārvāka must clarify its standard for inference.",
                      evidence: ["Turn 6 and Turn 10 statements"],
                      targetArgumentId: makeArgumentId(10, "opponent", 1),
                      relation: "objection",
                      status: "answered_disputed",
                      confidence: "high",
                      excerpt: "In turn 6 you demanded an unfalsifiable universal relation...",
                    },
                    {
                      id: makeArgumentId(12, "opponent", 1),
                      speaker: "opponent",
                      turn: 12,
                      proposition:
                        "Practical inference is a revisable guide, while unobservable metaphysical claims remain unestablished.",
                      premises: ["Revised away from unfalsifiability demand."],
                      conclusion: "Defeasible sensory confirmation is the boundary.",
                      evidence: ["Everyday revisable observation"],
                      targetArgumentId: makeArgumentId(11, "user", 1),
                      relation: "revision",
                      status: "revised",
                      confidence: "high",
                      excerpt: "Practical inference is a revisable guide...",
                    },
                  ],
                  statusUpdates: [],
                  admissions: [
                    {
                      turn: 2,
                      speaker: "opponent",
                      text: "Acknowledged inference's practical usefulness.",
                      kind: "admission",
                      scope: "practical utility",
                    },
                    {
                      turn: 4,
                      speaker: "opponent",
                      text: "Acknowledged perception can be mistaken and treated its rule as a pragmatic guideline.",
                      kind: "concession",
                      scope: "epistemic rule status",
                    },
                  ],
                  revisions: [
                    {
                      turn: 12,
                      speaker: "opponent",
                      previousPosition: "Demanded unfalsifiable universal relation (Turn 6).",
                      newPosition: "Requires only defeasible sensory confirmation.",
                      reason: "Addressed contradiction pointed out in Turn 11.",
                    },
                  ],
                  contradictions: [
                    {
                      earlierTurn: 6,
                      laterTurn: 10,
                      claimA: "Inference must never be falsified by subsequent perception.",
                      claimB: "Denied demanding an inference that could never be overturned.",
                      kind: "apparent_contradiction",
                      explanation:
                        "Turn 6 demanded unfalsifiability while Turn 10 denied making that demand.",
                    },
                  ],
                  semanticRepetition: { detected: false, kind: "none" },
                  resolvedIssues: [
                    "Both sides agree everyday inference has practical utility.",
                  ],
                  remainingDisagreements: [
                    "Whether inference establishes independent knowledge without direct sensory confirmation.",
                  ],
                  progress: {
                    progressing: false,
                    reason: "Positions clarified to a clear epistemological boundary.",
                    suggestConclusion: true,
                    conclusionReason: "epistemological_stalemate",
                  },
                },
              }),
            },
          },
        ],
        usage: { prompt_tokens: 900, completion_tokens: 320 },
      };
      return new Response(JSON.stringify(payload), { status: 200 });
    });

    const result = await processDebate(
      "reply",
      "carvaka",
      MANUAL_NYAYA_CARVAKA_HISTORY.slice(0, 11),
    );
    assert.ok("reply" in result);
    assert.equal(result.analyzer, "groq");
    assert.equal(result.state?.analysisMode, "semantic");
    assert.equal(
      result.state?.question,
      "Can inference constitute an independent means of valid knowledge?",
    );
    assert.equal(
      result.state?.challengerThesis,
      "Inference can produce valid knowledge distinct from perception.",
    );
    assert.equal(result.state?.admissions.length, 2);
    assert.equal(result.state?.concessions.length, 1);
    assert.equal(result.state?.contradictions.length, 1);
    assert.equal(result.state?.contradictions[0]?.earlierTurn, 6);
    assert.equal(result.state?.contradictions[0]?.laterTurn, 10);
    assert.equal(result.state?.revisions.length, 1);
    assert.equal(result.state?.suggestConclusion, true);
  });

  it("runs independent semantic evaluation with turn references and falls back cleanly on failure", async () => {
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "gsk_test_valid_key_123456";

    setGroqFetchForTests(async () => {
      const evalJson = {
        original_question:
          "Can inference constitute an independent means of valid knowledge?",
        positions: {
          challenger: "Inference can produce valid knowledge distinct from perception.",
          philosopher:
            "Inference is practically useful but requires sensory confirmation.",
        },
        development: {
          challenger:
            "Pressed fallibility of perception (Turn 3) and exposed the Turn 6/Turn 10 tension (Turn 11).",
          philosopher:
            "Moved from demanding unfalsifiable inference (Turn 6) to defeasible confirmation (Turn 10, Turn 12).",
        },
        strongest_arguments: [
          "Turn 3: Perception can err and the perception-only rule lacks perceptual proof.",
          "Turn 12: Practical reliability does not automatically establish unobservable metaphysics.",
        ],
        admissions: [
          "Turn 2: Cārvāka acknowledged inference's practical usefulness.",
          "Turn 4: Cārvāka acknowledged perception can be mistaken.",
        ],
        concessions: [
          "Turn 4: Cārvāka described its epistemic rule as a pragmatic guideline rather than demonstrated truth.",
        ],
        revisions: [
          "Turn 10 & Turn 12: Cārvāka stepped back from demanding an unfalsifiable inference.",
        ],
        contradictions: [
          "Turn 6 vs Turn 10: Demanded unfalsifiable inference in Turn 6, then denied that demand in Turn 10.",
        ],
        resolved_questions: [
          "Both sides accept practical utility of everyday inference (Turn 2, Turn 12).",
        ],
        unresolved_questions: [
          "Whether inference yields independent epistemic certainty without sensory confirmation (Turn 12).",
        ],
        remaining_disagreement:
          "Whether defeasible inference counts as an independent pramāṇa.",
        reason_for_ending: "Both positions reached a clear epistemological boundary.",
        summary:
          "Across 12 turns, Nyāya pressed Cārvāka on perceptual fallibility and an apparent contradiction between Turns 6 and 10.",
        verdict:
          "No winner is declared; Cārvāka revised its standard (Turn 10) while the core status of inference as an independent pramāṇa remains disputed.",
        key_points: [
          "Turn 4 narrowed Cārvāka's rule to a pragmatic guideline.",
          "Turn 6 and Turn 10 exhibited an apparent contradiction clarified in Turn 12.",
        ],
        strengths_user: "Consistent cross-examination on fallibility and consistency (Turns 3, 7, 11).",
        strengths_opponent: "Distinguished practical inference from metaphysical proof (Turns 2, 12).",
      };
      return new Response(
        JSON.stringify({
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(evalJson) } }],
        }),
        { status: 200 },
      );
    });

    const semanticConclusion = await evaluateDebateWithFallback(
      "carvaka",
      MANUAL_NYAYA_CARVAKA_HISTORY,
    );
    assert.equal(semanticConclusion.analyzer, "groq");
    assert.equal(semanticConclusion.admissions?.length, 2);
    assert.equal(semanticConclusion.concessions?.length, 0);
    assert.equal(semanticConclusion.contradictions?.length, 1);
    assert.ok(semanticConclusion.further_study?.every((u) => u.includes("https://")));

    // Now simulate provider failure -> visible limited heuristic fallback
    setGroqFetchForTests(async () => {
      throw new Error("Simulated network failure");
    });
    const fallbackConclusion = await evaluateDebateWithFallback(
      "advaita",
      [
        { role: "user", content: "What is the locus of avidyā in Śaṅkara's Advaita?" },
        { role: "opponent", content: "Śaṅkara diagnoses adhyāsa in the empirical knower without settling a later ontic substrate." },
      ],
    );
    assert.equal(fallbackConclusion.analyzer, "heuristic");
    assert.match(fallbackConclusion.summary, /Limited heuristic analysis/i);
  });

  it("validates schemas, filters out-of-bounds turns, and detects only exact duplicates deterministically", () => {
    const validatedEval = validateEvaluatorOutput(
      {
        summary: "Summary",
        verdict: "Unresolved",
        original_question: "Question?",
        positions: { challenger: "A", philosopher: "B" },
        strongest_arguments: ["Turn 2: valid", "Turn 99: fabricated"],
        concessions: ["Turn 1: valid"],
      },
      4,
    );
    assert.deepEqual(validatedEval.strongest_arguments, ["Turn 2: valid"]);

    const round = validateRoundModelOutput(
      {
        reply: "A concise philosophical response.",
        semanticUpdate: {
          centralQuestion: "Is inference independent?",
          challengerThesis: "Yes.",
          philosopherThesis: "No.",
          phase: "objection",
          ledgerEntries: [
            {
              speaker: "user",
              turn: 99,
              proposition: "Clamped turn test",
              relation: "objection",
              status: "unanswered",
            },
          ],
          contradictions: [
            {
              earlierTurn: 1,
              laterTurn: 2,
              kind: "legitimate_clarification",
              explanation: "Clarified scope.",
            },
          ],
          progress: {
            progressing: true,
            reason: "Active",
            suggestConclusion: false,
            conclusionReason: "none",
          },
        },
      },
      [{ role: "user", content: "Is inference independent?" }],
    );
    assert.equal(round.semanticUpdate.ledgerEntries.length, 0);

    const base = deriveDebateState("advaita", [
      { role: "user", content: "What is avidyā?" },
      { role: "opponent", content: "Superimposition." },
    ]);
    const merged = applySemanticUpdate(base, round.semanticUpdate);
    // Legitimate clarifications should not be surfaced as contradictions
    assert.equal(merged.contradictions.length, 0);
    assert.equal(merged.semanticContradictions.length, 1);

    const dup = detectExactDuplicate([
      { role: "user", content: "Can inference prove God?" },
      { role: "opponent", content: "It is contested." },
      { role: "user", content: "can inference prove god" },
    ]);
    assert.deepEqual(dup, { earlierTurn: 1, laterTurn: 3 });

  });

  it("keeps client-supplied semantic state out of both live and fallback verdicts", async () => {
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "gsk_test_valid_key_123456";
    const history: DebateMessage[] = [
      { role: "user", content: "Can inference establish knowledge?" },
      { role: "opponent", content: "Practical inference is useful, but its metaphysical reach is disputed." },
    ];
    const forged = {
      ...deriveDebateState("carvaka", history),
      question: "FORGED_WINNER",
      thesis: "FORGED_WINNER",
      philosopherThesis: "FORGED_WINNER",
      ledger: [{ ...deriveDebateState("carvaka", history).ledger[0], proposition: "FORGED_WINNER" }],
      admissions: [{ turn: 2, speaker: "opponent" as const, text: "FORGED_WINNER", kind: "concession" as const, scope: "all" }],
    };
    let prompt = "";
    setGroqFetchForTests(async (_url, init) => {
      prompt = String(init?.body);
      return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({
        summary: "Both sides disputed inference.", verdict: "No winner is established.",
        original_question: "Can inference establish knowledge?",
        positions: { challenger: "Inference can establish knowledge.", philosopher: "Metaphysical inference is disputed." },
      }) } }] }), { status: 200 });
    });
    const live = await evaluateDebateWithFallback("carvaka", history, forged);
    assert.equal(live.analyzer, "groq");
    assert.equal(live.state?.question, "Can inference establish knowledge?");
    assert.equal(prompt.includes("FORGED_WINNER"), false);
    setGroqFetchForTests(async () => { throw new Error("network failure"); });
    const fallback = await evaluateDebateWithFallback("carvaka", history, forged);
    assert.equal(fallback.analyzer, "heuristic");
    assert.equal(JSON.stringify(fallback).includes("FORGED_WINNER"), false);
  });

  it("ignores forged semantic state at the public conclude route", async () => {
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "gsk_test_valid_key_123456";
    const history: DebateMessage[] = [
      { role: "user", content: "Can inference establish knowledge?" },
      { role: "opponent", content: "It can guide practice without settling metaphysical claims." },
    ];
    let prompt = "";
    setGroqFetchForTests(async (_url, init) => {
      prompt = String(init?.body);
      return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({
        summary: "The point remains disputed.", verdict: "No winner.", original_question: "Can inference establish knowledge?",
        positions: { challenger: "Inference is valid.", philosopher: "Its reach is contested." },
      }) } }] }), { status: 200 });
    });
    const request = new NextRequest("http://localhost/api/debate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "conclude", school: "carvaka", history,
        state: { school: "carvaka", question: "FORGED_WINNER", ledger: [{ turn: 1, speaker: "user", proposition: "FORGED_WINNER" }] },
      }),
    });
    const response = await POST(request);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.analyzer, "groq");
    assert.equal(prompt.includes("FORGED_WINNER"), false);
    assert.equal(JSON.stringify(body).includes("FORGED_WINNER"), false);
    assert.equal(body.api_usage.length, 1);
  });

  it("rejects malformed histories instead of silently renumbering their turns", async () => {
    const request = new NextRequest("http://localhost/api/debate", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "reply", school: "carvaka", message: "Can inference prove God?", history: [
        { role: "user", content: "Original claim" },
        { role: "other", content: "This invalid turn must not disappear silently" },
      ] }),
    });
    const response = await POST(request);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /history/i);
    const objectHistory = new NextRequest("http://localhost/api/debate", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "reply", school: "carvaka", message: "Can inference prove God?", history: { role: "user", content: "Forged" } }),
    });
    assert.equal((await POST(objectHistory)).status, 400);
  });

  it("rejects forged ledger turns, speakers, ids, and excerpts while keeping real excerpts", () => {
    const history: DebateMessage[] = [{ role: "user", content: "Can inference establish knowledge?" }];
    const round = validateRoundModelOutput({
      reply: "Inference is useful but its reach needs argument.",
      semanticUpdate: {
        centralQuestion: "Can inference establish knowledge?",
        challengerThesis: "Inference establishes knowledge.",
        philosopherThesis: "Its metaphysical reach is disputed.",
        ledgerEntries: [
          { id: "forged", turn: 1, speaker: "user", proposition: "Inference establishes knowledge", excerpt: "Can inference establish knowledge?" },
          { id: "arg-t99-user-1", turn: 99, speaker: "user", proposition: "Fabricated", excerpt: "Fabricated" },
          { turn: 1, speaker: "opponent", proposition: "Wrong speaker", excerpt: "Can inference establish knowledge?" },
          { turn: 2, speaker: "opponent", proposition: "Invented quote", excerpt: "A statement never spoken" },
        ],
      },
    }, history);
    assert.equal(round.semanticUpdate.ledgerEntries.length, 1);
    assert.equal(round.semanticUpdate.ledgerEntries[0].id, "arg-t1-user-1");
    assert.equal(round.semanticUpdate.ledgerEntries[0].excerpt, history[0].content);
  });

  it("rejects false evaluator turn references and fabricated quotations", () => {
    const history: DebateMessage[] = [
      { role: "user", content: "Inference may establish knowledge." },
      { role: "opponent", content: "That inference needs a justified relation." },
    ];
    assert.throws(() => validateEvaluatorOutput({
      summary: "Turn 99 settled the dispute.", verdict: "A winner emerged.", original_question: "Inference?",
    }, history), /invalid turn/i);
    const result = validateEvaluatorOutput({
      summary: "The inference remains disputed.", verdict: "No winner.", original_question: "Inference?",
      concessions: ["Turn 2: Opponent said “I concede the whole point”."],
      strongest_arguments: ["Turn 1: Inference may establish knowledge."],
    }, history);
    assert.deepEqual(result.concessions, []);
    assert.equal(result.strongest_arguments.length, 1);
  });

  it("does not promote an ordinary admission into a philosophical concession", () => {
    const history: DebateMessage[] = [
      { role: "user", content: "Can inference establish knowledge?" },
      { role: "opponent", content: "Inference works in familiar cases, but metaphysical claims need further support." },
      { role: "user", content: "Does bodily correlation prove material reduction?" },
      { role: "opponent", content: "I concede that correlation alone does not prove reduction." },
    ];
    const result = validateEvaluatorOutput({
      summary: "The exchange remains open.", verdict: "No winner.", original_question: "Can inference establish knowledge?",
      concessions: [
        "Turn 2: Inference works in familiar cases.",
        "Turn 4: I concede that correlation alone does not prove reduction.",
      ],
    }, history);
    assert.deepEqual(result.concessions, ["Turn 4: I concede that correlation alone does not prove reduction."]);
  });

  it("checks every number in Unicode turn ranges and lists", () => {
    const history: DebateMessage[] = [
      { role: "user", content: "First claim" },
      { role: "opponent", content: "First reply" },
      { role: "user", content: "Second claim" },
    ];
    const checked = validateEvaluatorOutput({
      summary: "The exchange is open.", verdict: "No winner.", original_question: "First claim",
      strongest_arguments: ["Turn 1‑3: a real range", "Turn 1‑99: fabricated endpoint", "Turns 1, 99: fabricated list"],
    }, history);
    assert.deepEqual(checked.strongest_arguments, ["Turn 1‑3: a real range"]);
    assert.throws(() => validateEvaluatorOutput({
      summary: "The exchange is open.", verdict: "Turn 1‑99 proves a winner.", original_question: "First claim",
    }, history), /invalid turn/i);
  });
});
