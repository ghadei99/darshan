import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { detectReplyLanguage } from "./reply-language";

describe("detectReplyLanguage", () => {
  it("detects Devanagari as Hindi", () => {
    assert.equal(detectReplyLanguage("घट मौजूद है"), "hindi");
  });

  it("detects Odia script", () => {
    assert.equal(detectReplyLanguage("ଘଟ ଅଛି"), "odia");
  });

  it("detects Hinglish in Roman script", () => {
    assert.equal(detectReplyLanguage("yeh claim theek hai kya"), "hinglish");
  });

  it("defaults English for unmixed Latin prose", () => {
    assert.equal(detectReplyLanguage("The pot exists in some respect."), "english");
  });
});
