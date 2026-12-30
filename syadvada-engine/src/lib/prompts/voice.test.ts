import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildModuleSystemPrompt,
  depthMaxTokens,
  parseResponseDepth,
} from "./voice";

describe("response depth & companion voice", () => {
  it("defaults to simple depth and scales maxOutputTokens appropriately", () => {
    assert.equal(parseResponseDepth(undefined), "simple");
    assert.equal(parseResponseDepth("unknown"), "simple");
    assert.equal(parseResponseDepth("detailed"), "detailed");
    assert.equal(parseResponseDepth("scholarly"), "scholarly");

    assert.equal(depthMaxTokens("simple"), 1200);
    assert.equal(depthMaxTokens("detailed"), 1800);
    assert.equal(depthMaxTokens("scholarly"), 2400);
  });

  it("includes depth-specific guidance and anti-fabrication rules", () => {
    const simplePrompt = buildModuleSystemPrompt("Nyaya guidance", "simple");
    const scholarlyPrompt = buildModuleSystemPrompt("Nyaya guidance", "scholarly");

    assert.match(simplePrompt, /80–150 words/i);
    assert.match(scholarlyPrompt, /400–700 words/i);
    assert.match(simplePrompt, /Never invent quotations/i);
    assert.match(simplePrompt, /Answer the user's actual question/i);
  });
});
