import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DATASET_VERSION, datasetFileName, loadDataset } from "./dataset";
import { EVAL_DATASET_VERSION } from "./types";

describe("eval dataset v1.1", () => {
  it("resolves versioned filenames without deleting v1.0", () => {
    assert.equal(datasetFileName("1.0.0"), "v1.json");
    assert.equal(datasetFileName("1.1.0"), "v1.1.json");
  });

  it("loads 72 cases at the active dataset version", () => {
    assert.equal(DATASET_VERSION, "1.1.0");
    assert.equal(EVAL_DATASET_VERSION, "1.1.0");
    const dataset = loadDataset();
    assert.equal(dataset.version, "1.1.0");
    assert.equal(dataset.cases.length, 72);
    const counts = Object.fromEntries(
      ["syadvada", "nyaya", "pramana", "debate", "yoga", "dharma"].map((module) => [
        module,
        dataset.cases.filter((item) => item.module === module).length,
      ]),
    );
    for (const count of Object.values(counts)) {
      assert.equal(count, 12);
    }
  });

  it("preserves every v1.0.0 case id and input", () => {
    const v10 = loadDataset("1.0.0");
    const v11 = loadDataset("1.1.0");
    assert.equal(v10.cases.length, 12);
    for (const legacy of v10.cases) {
      const found = v11.cases.find((item) => item.id === legacy.id);
      assert.ok(found, `missing preserved case ${legacy.id}`);
      assert.deepEqual(found.input, legacy.input);
      assert.equal(found.module, legacy.module);
    }
  });

  it("requires core evaluation fields on every case", () => {
    const dataset = loadDataset("1.1.0");
    for (const testCase of dataset.cases) {
      assert.ok(testCase.id);
      assert.ok(testCase.module);
      assert.ok(testCase.input);
      assert.ok(Array.isArray(testCase.expectedPrinciples));
      assert.ok(Array.isArray(testCase.prohibitedClaims));
      assert.ok(Array.isArray(testCase.archiveTerms));
      assert.ok(Array.isArray(testCase.evaluationCriteria));
      assert.ok(testCase.evaluationCriteria.length > 0);
    }
  });
});
