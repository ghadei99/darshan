# Philosophical evaluation harness

This directory is **offline from production behavior**. It does not change analyzers, prompts, UI, or API routes.

## Dataset

Versioned cases:

- `eval/datasets/v1.json` — **v1.0.0** (12 cases; preserved)
- `eval/datasets/v1.1.json` — **v1.1.0** (72 cases = preserved v1.0 + 60 stronger cases)

The active runner uses **1.1.0**.

Each case includes:

- `input` — structured user input for one module (the harness userInput payload)
- expected philosophical principles (language/signals, not gold answers)
- prohibited claims (including hallucination / fake-quotation traps)
- Archive term ids
- evaluation criteria
- optional `evalHints` for evaluator-only expectations

The runner **flags** mismatches for human review. It never rewrites production content or changes analyzers.

Checks are split into:

- **transport** — live AI vs heuristic fallback (`not_live_model` is not model-quality evidence)
- **structural** — required JSON shape (seven bhaṅgas, five avayavas, four pramāṇas, etc.)
- **philosophical** — module rubrics that accept equivalent formulations, not one English keyword

Heuristic fallbacks are recorded and excluded from live-model pass/flag counts.

## Generated-content extraction

Several production response types echo the user's input back to the client
(syādvāda `statement`, prāmāṇa `claim`, yoga `journal`, dharma `dilemma` /
`option_a` / `option_b`). Building the philosophical haystack from the whole
response therefore let the user's own words satisfy expected-principle checks
and trip prohibited-claim checks.

`eval/extract.ts` fixes this:

- `getGeneratedTextForEvaluation(module, response)` extracts, per module, only
  the fields carrying the analyzer's own reasoning. Values only — object keys
  are schema, not content. Fields are joined with newlines so no phrase can
  match across a field boundary.
- `getEvaluationHaystack(module, response, input)` adds requote redaction: a
  generated field that requotes the user's input — whole, re-punctuated, or
  truncated with an ellipsis — has that span replaced by a marker. Quoting the
  bait is not scored as asserting it.
- **Structural checks still receive the complete, unmodified response.**

Adding an echoed field to any response type means adding it to
`INPUT_ECHO_FIELDS` in `eval/extract.ts`, or the evaluator will read it as
analyzer content again.

Prohibited-claim matching is also negation-aware: a phrase the output explicitly
denies is recorded in the criterion detail for human review rather than flagged.

## Run

From `syadvada-engine/`:

```bash
npm run eval
```

This calls the production analyzers. By default API keys are unset in-process so the existing heuristic fallback path is used (still `withGeminiFallback`).

To evaluate against a live configured provider **in this checkout** (uses local `.env.local`):

```bash
npm run eval:live
```

To evaluate the **deployed** application (HTTP only, no local provider keys):

```bash
npm run eval:production
```

That runner POSTs the same dataset to `https://darshana-suite.vercel.app` as the UI does. It never loads `.env.local`. Optional non-secret override: `DARSHANA_EVAL_BASE_URL`.

Writes `eval/reports/production-latest.json` (gitignored).

Reports from local runs go to `eval/reports/latest.json` (gitignored).
