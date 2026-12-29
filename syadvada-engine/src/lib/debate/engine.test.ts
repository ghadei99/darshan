import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ARGUMENTS, retrieveArguments, SCHOOL_PROFILES } from "./knowledge";
import { deriveDebateState } from "./state";
import { evaluateDebate } from "./evaluator";
import { heuristicReply } from "./heuristic";

describe("sourced debate engine", () => {
  it("retrieves topic-specific arguments without mixing schools", () => {
    const found = retrieveArguments("carvaka", "Can inference establish an unseen soul?");
    assert.ok(found.length > 0);
    assert.ok(found.every((item) => item.school === "carvaka"));
    assert.ok(ARGUMENTS.every((item) => item.source.url && item.limitations && item.confidence));
    assert.match(SCHOOL_PROFILES.carvaka!.evidenceLimits, /opponents/i);
  });

  it("flags a rephrased argument and points to its earlier turn", () => {
    const state = deriveDebateState("advaita", [
      { role: "user", content: "Consciousness emerges from the brain." },
      { role: "opponent", content: "Does that explain awareness itself?" },
      { role: "user", content: "The brain produces consciousness." },
    ]);
    assert.equal(state.repeatedArgument?.earlierTurn, 1);
  });

  it("marks polarity changes as possible contradictions, not proven fallacies", () => {
    const state = deriveDebateState("advaita", [
      { role: "user", content: "Consciousness is produced by the brain." },
      { role: "opponent", content: "Why do you say that?" },
      { role: "user", content: "Consciousness is not produced by the brain." },
    ]);
    assert.equal(state.contradictions[0]?.earlierTurn, 1);
    assert.match(state.contradictions[0]?.explanation ?? "", /Possible/);
  });

  it("tracks thesis changes and unresolved objections", () => {
    const state = deriveDebateState("carvaka", [
      { role: "user", content: "The self survives death." },
      { role: "opponent", content: "What evidence establishes survival?" },
      { role: "user", content: "Instead I claim that inference is sometimes useful." },
    ]);
    assert.ok(state.thesisShift);
    assert.ok(state.unansweredObjections.length > 0);
  });

  it("concludes immediately without awarding a win from silence", () => {
    const history = [
      { role: "user" as const, content: "Consciousness survives bodily death." },
      { role: "opponent" as const, content: "What evidence supports survival?" },
    ];
    const result = evaluateDebate("carvaka", history);
    assert.equal(result.original_question, history[0].content);
    assert.match(result.verdict, /no winner|no.*established/i);
    assert.equal(result.state?.phase, "conclusion");
    assert.ok(result.further_study?.length);
  });

  it("fallback acknowledges the limits of a materialist claim", () => {
    const result = heuristicReply("carvaka", [{ role: "user", content: "Does brain activity prove consciousness is only matter?" }]);
    assert.match(result.reply, /limit|insufficient|evidence/i);
    assert.doesNotMatch(result.reply, /only honest good|priestcraft|bṛhaspati-vākya/i);
  });

  it("concedes a valid correlation objection without abandoning the school position", () => {
    const result = heuristicReply("carvaka", [{ role: "user", content: "Correlation alone does not prove that consciousness is matter." }]);
    assert.match(result.reply, /^I concede/);
    assert.match(result.reply, /independent evidence/);
  });

  it("distinguishes Advaita's empirical and ultimate claims", () => {
    const found = retrieveArguments("advaita", "Is the physical world empirically real or ultimately real?");
    assert.equal(found[0]?.id, "advaita-levels");
    assert.match(found[0]?.conclusion ?? "", /ordinary experience/);
  });

  it("records concessions without converting them into a win", () => {
    const result = evaluateDebate("advaita", [
      { role: "user", content: "Consciousness is only brain activity." },
      { role: "opponent", content: "Does that establish an identity rather than a correlation?" },
      { role: "user", content: "I concede correlation alone cannot prove identity." },
    ]);
    assert.equal(result.concessions?.length, 1);
    assert.match(result.verdict, /not (been )?established/i);
  });

  it("reports a stalemate when epistemic premises remain different", () => {
    const result = evaluateDebate("carvaka", [
      { role: "user", content: "Scriptural testimony establishes an immortal self." },
      { role: "opponent", content: "Why accept testimony without independent evidence?" },
      { role: "user", content: "I accept testimony as an independent source of knowledge." },
    ]);
    assert.match(result.verdict, /no winner|not (been )?established/i);
    assert.ok(result.unresolved_questions?.length);
  });

  it("contains no purported direct historical quotations in the curated records", () => {
    assert.ok(ARGUMENTS.every((item) => !/[“”]/.test(item.proposition + item.conclusion)));
    assert.ok(ARGUMENTS.every((item) => item.source.status !== "primary" || item.source.url));
  });

  it("retrieves the God inference and a fair Nyāya counterposition", () => {
    assert.equal(retrieveArguments("nyaya", "Can God be inferred?")[0]?.id, "nyaya-god");
    assert.ok(retrieveArguments("carvaka", "Can God be inferred?").some((item) => item.id === "carvaka-inference"));
  });

  it("retrieves Rāmānuja's locus and seven-objection challenges", () => {
    assert.ok(retrieveArguments("vishishtadvaita", "What is the locus of avidya?").some((item) => item.id === "vishishtadvaita-locus"));
    assert.ok(retrieveArguments("vishishtadvaita", "What are Ramanuja's seven objections to avidya?").some((item) => item.id === "vishishtadvaita-seven"));
  });

  it("does not call an answered objection resolved merely because it received a response", () => {
    const state = deriveDebateState("carvaka", [
      { role: "user", content: "Perception alone is reliable." },
      { role: "opponent", content: "Why reject inference about smoke and fire?" },
      { role: "user", content: "Because its conclusion may fail without a stable relation." },
    ]);
    assert.equal(state.resolvedIssues.length, 0);
    assert.ok(state.remainingDisagreements.length > 0);
  });

  it("does not flag a question or 'not only' refinement as a contradiction", () => {
    const state = deriveDebateState("advaita", [
      { role: "user", content: "Knowledge is empirical." },
      { role: "opponent", content: "What else counts as knowledge?" },
      { role: "user", content: "Is knowledge not only empirical?" },
    ]);
    assert.equal(state.contradictions.length, 0);
  });
});
