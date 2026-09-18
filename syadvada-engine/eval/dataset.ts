import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { EvalDataset } from "./types";

const here = dirname(fileURLToPath(import.meta.url));

/** Active evaluation dataset version. */
export const DATASET_VERSION = "1.1.0";

/**
 * Resolve dataset file for a semantic version.
 * - 1.0.0 → datasets/v1.json (legacy 12-case set, preserved)
 * - 1.1.0 → datasets/v1.1.json
 */
export function datasetFileName(version: string): string {
  const [major, minor = "0"] = version.split(".");
  if (major === "1" && minor === "0") return "v1.json";
  return `v${major}.${minor}.json`;
}

export function loadDataset(version = DATASET_VERSION): EvalDataset {
  const path = join(here, "datasets", datasetFileName(version));
  const parsed = JSON.parse(readFileSync(path, "utf8")) as EvalDataset;
  if (parsed.version !== version) {
    throw new Error(`Dataset version mismatch: file ${parsed.version} vs requested ${version}`);
  }
  return parsed;
}
