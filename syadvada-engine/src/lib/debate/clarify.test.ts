import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  heuristicClarification,
  needsDebateClarification,
} from "./clarify";
import { detectReplyLanguage } from "@/lib/language/reply-language";

describe("debate clarification gate", () => {
  it("asks for meaning on greetings and small talk", () => {
    assert.equal(needsDebateClarification("how are you"), true);
    assert.equal(needsDebateClarification("How are you?"), true);
    assert.equal(needsDebateClarification("kaise ho"), true);
    assert.equal(needsDebateClarification("namaste"), true);
    assert.equal(needsDebateClarification("ok"), true);
    assert.equal(needsDebateClarification("thanks"), true);
  });

  it("does not block real theses", () => {
    assert.equal(
      needsDebateClarification("The hill has fire because it has smoke."),
      false,
    );
    assert.equal(needsDebateClarification("The pot exists."), false);
    assert.equal(
      needsDebateClarification("Consciousness survives bodily death."),
      false,
    );
  });

  it("matches Hinglish/Hindi/Odia for heuristic clarifications", () => {
    assert.equal(detectReplyLanguage("kaise ho bhai"), "hinglish");
    assert.equal(detectReplyLanguage("आप कैसे हैं"), "hindi");
    assert.equal(detectReplyLanguage("kemiti achha"), "odia");
    const hinglish = heuristicClarification("kaise ho", "Nyāya");
    assert.match(hinglish, /matlab|claim/i);
    assert.match(hinglish, /Nyāya/);
  });
});
