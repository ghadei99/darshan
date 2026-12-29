import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { refineDebateReply } from "./refine";

describe("debate surface refinement", () => {
  it("removes repeat greetings and generic closers", () => {
    assert.equal(refineDebateReply("Hello, **Response:** The inference needs a pervasion. What do you think?", 3), "The inference needs a pervasion.");
  });
  it("preserves concessions and specific philosophical questions", () => {
    const text = "I concede that correlation alone is insufficient. What establishes the independent self?";
    assert.equal(refineDebateReply(text, 4), text);
  });
  it("keeps an opening greeting", () => {
    assert.equal(refineDebateReply("Hello, what thesis should we examine?", 1), "Hello, what thesis should we examine?");
  });
});
