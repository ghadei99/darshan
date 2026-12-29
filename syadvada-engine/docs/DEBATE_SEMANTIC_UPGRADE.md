# Semantic Reasoning Engine Upgrade

Branch: `feat/debate-semantic-reasoning` (branched from `e60ad32`).

## Architectural Decisions

1. **Hybrid Deterministic + AI Semantic Architecture**:
   - **Deterministic layer** (`route.ts`, `ledger.ts`, `schema.ts`, `state.ts`): handles input validation, length/API limits, explicit conclusion commands (`conclude`, `end debate`), deterministic argument IDs (`arg-t<turn>-<speaker>-<seq>`), normalized exact duplicate detection (`detectExactDuplicate`), runtime schema validation (`validateRoundModelOutput`, `validateEvaluatorOutput`, `sanitizePriorState`), and state merging (`applySemanticUpdate`).
   - **Single-call per-round semantic reply** (`analyzer.ts`): `geminiReply` uses `generateJson` (`maxOutputTokens: 1600`) to produce both the spoken philosophical reply and `semanticUpdate` in a single provider request, avoiding extra per-task API calls.
   - **Independent semantic evaluator** (`evaluator.ts`): `evaluateDebateSemantic` uses a school-neutral judge prompt with `reasoningEffort: "medium"`, `temperature: 0.25`, and `maxOutputTokens: 1600` to evaluate the full turn-numbered transcript and structured ledger. Out-of-bounds turn references are filtered by `validateEvaluatorOutput`. On provider failure, `evaluateDebateWithFallback` falls back to `evaluateDebate` and visibly labels the summary as **Limited heuristic analysis**.

2. **Structured Argument Ledger & Distinctions** (`ledger.ts`, `state.ts`):
   - Tracks `ArgumentLedgerEntry` records with `id`, `speaker`, `turn`, `proposition`, `premises`, `conclusion`, `evidence`, `targetArgumentId`, `relation`, `status` (`unanswered`, `partially_answered`, `answered_disputed`, `conceded`, `revised`, `resolved`), `confidence`, and `excerpt`.
   - Distinguishes explicit **admissions** (`kind: "admission"`, e.g., acknowledging practical usefulness or perceptual fallibility) from genuine philosophical **concessions** (`kind: "concession"`), and **apparent contradictions** from **legitimate philosophical clarifications** (`kind: "legitimate_clarification"`).

3. **Natural Dialogue & Historical Accuracy** (`personas.ts`):
   - Removed rigid textbook openers (`"We admit..."`, `"We do not deny..."`, `"We maintain..."`).
   - Tuned response length to 1–5 natural sentences proportional to the question, without forced analogies or habitual closing questions.
   - Strengthened source grounding in curated `knowledge.ts` records for `carvaka`, `advaita`, `nyaya`, and `vishishtadvaita`, prohibiting invented Sanskrit glosses, fabricated quotations, and misattributed texts.

4. **Groq Reasoning Configuration** (`env.ts`, `groq/impl.ts`):
   - Added configurable `reasoningEffort` (`low` | `medium` | `high`) on `GenerateTextParams` and `GenerateJsonParams`, plus `GROQ_REASONING_EFFORT` env support (default `low`).
   - Per-round replies default to `low` reasoning effort for low latency; independent final conclusion evaluation uses `medium` reasoning effort selectively.
   - Added `eval/benchmark-groq-reasoning.ts` to compare `low` vs `medium` reasoning effort on identical philosophical test cases.

5. **Verification**:
   - Restored local test execution using existing Homebrew Node LTS `v22.24.0` (`/opt/homebrew/opt/node@22/bin/node`).
   - `npm test`: 158 passing tests across 41 suites, 0 failures (including `src/lib/debate/semantic.test.ts` reproducing the 6-round Nyāya–Cārvāka manual failure fixture).
   - `npx tsc --noEmit`: passed.
   - `npm run lint`: passed.
   - `npm run build`: passed (18/18 static pages and API routes).
