import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { unwrapSpokenReply } from "./unwrap-reply";

describe("unwrapSpokenReply", () => {
  it("returns plain speech unchanged", () => {
    assert.equal(
      unwrapSpokenReply("Accha, thoda clear kar do — kya claim debate karna hai?"),
      "Accha, thoda clear kar do — kya claim debate karna hai?",
    );
  });

  it("extracts reply (and first question) from model JSON", () => {
    const raw = `{ "analysis": "User asked in Hinglish", "reply": "Accha, thoda clear kar do—tum kis baat pe discuss karna chahte ho?", "critique": null, "questions": [ "Tumhara main argument ya claim kya hai?" ] }`;
    assert.equal(
      unwrapSpokenReply(raw),
      "Accha, thoda clear kar do—tum kis baat pe discuss karna chahte ho? Tumhara main argument ya claim kya hai?",
    );
  });
});
