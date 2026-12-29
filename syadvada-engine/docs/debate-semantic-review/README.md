# Semantic upgrade review and live verification

## Scope and provenance

Reviewed local branch `feat/debate-semantic-reasoning` at Antigravity commit `c5676e2` against `e60ad32`, including the full source diff and `docs/DEBATE_SEMANTIC_UPGRADE.md`. Both complete debates below ran through the application on an isolated authenticated Vercel Preview with its existing Groq environment variables. Replies and provider attempts in the transcript files are unedited. They preceded the final source-guidance changes in this review, so their failures remain visible rather than being presented as fixed outcomes.

- [Cārvāka versus Nyāya: 10 exchanges and independent conclusion](carvaka-nyaya.md)
- [Advaita versus Viśiṣṭādvaita: 10 exchanges and independent conclusion](advaita-vishishtadvaita.md)
- [Paired low versus medium reasoning-effort benchmark](benchmark.md)

## Confirmed defects and changes

1. The purportedly independent judge previously read client-supplied semantic state. It now derives its context from the transcript alone; the public route ignores the client's cached state.
2. Structured argument turns, speakers, IDs, and excerpts could be fabricated or clamped into valid-looking references. Round entries now require canonical current-turn identity and exact contiguous excerpts from the actual challenger or refined philosopher utterance. Judge references and quoted excerpts are checked against transcript bounds and content.
3. Malformed history entries were silently discarded, renumbering turns. The route now rejects malformed or nonalternating histories and caps total transcript characters at 24,000.
4. Acknowledgment of practical inference was treated as a full concession in the first live judge. The validator and evaluator prompt now distinguish admissions from explicit withdrawal of a contested claim. Final judges still require human review for semantic accuracy.
5. Truncated or malformed Groq JSON responses previously lost reported token usage. Failure telemetry now retains available usage. Structured response token budgets increased, and round prompts use only the most recent 12 turns plus a compact thesis instead of a duplicate growing ledger.
6. The full live Cārvāka conversation claimed a perception-only rule was established by repeated perception. Curated guidance now identifies the self-justification problem and represents perceptual priority as a qualified skeptical method when appropriate.
7. The full live Advaita conversation treated empirical/ultimate distinctions as a complete solution to avidyā's locus and suggested one person's liberation frees all empirical appearances. Curated guidance now keeps other seekers' empirical bondage distinct and explicitly leaves the locus challenge open. A rope-and-snake example is an illustration, not independent proof.

## Live measurements

| Debate | Round requests | Judge requests | Input tokens | Output tokens | Mean round provider latency | Judge latency | Round context growth | Rate-limit failures | Truncations |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cārvāka–Nyāya | 10 | 1 | 26,591 | 10,508 | 1,661 ms | 4,073 ms | 8,888 → 12,748 chars | 0 | 0 |
| Advaita–Viśiṣṭādvaita | 10 | 1 | 33,301 | 11,686 | 1,844 ms | 4,337 ms | 10,569 → 16,431 chars | 0 | 0 |

All 22 requests in these completed debates succeeded on Groq `openai/gpt-oss-120b`; the final judge was a distinct live medium-effort call for each debate. A separate earlier fast-paced attempt saw one 120b rate limit and successfully fell back to 20b. These measurements describe actual requests, not a projected free-tier quota. Free limits depend on the account and model; inspect the Groq dashboard for the account's exact remaining capacity.

The two complete debates together consumed 59,892 reported tokens and 22 requests: approximately 30% of the [published 120b free-plan daily token limit](https://console.groq.com/docs/rate-limits) of 200,000 TPD and 22% of its 100 RPD, before counting earlier probes and benchmark calls. The same published table lists 8,000 TPM and 10 RPM, so pacing matters. These are reference limits, not a reading of this organization's remaining allowance.

The paired benchmark used identical five-turn inputs for each effort level. Medium used 2.4–2.8 times the output tokens and about twice the provider latency. Neither medium reply clearly resolved the test objections better than low. This four-request sample does not establish a universal optimal effort.

## Reasoning assessment and remaining limits

The independent live judges returned inconclusive verdicts and identified unresolved premises. They did not award victory based on fluent prose. The Cārvāka judge separated admissions from concessions after the fix. The Advaita judge identified a plausible tension but also overclassified compatible elaborations as revisions and an empirical/ultimate distinction as a possible contradiction. A prompt correction and regression tests address this, but semantic truth of such labels remains probabilistic and should be reviewed manually.

The live Cārvāka speaker sometimes imposed an unnecessarily infallible standard on inference and used contemporary brain language without historical qualification. The Advaita speaker repeated the locus dodge, overclaimed that the seven objections were answered, and underargued its noncircular criterion for realization. Focused live probes after the source-guidance correction show that Cārvāka now admits the perception-only rule is an assumption, and Advaita distinguishes individual empirical liberation. The seven-objection probe **still overclaims** that describing the error as an apparent subject answers the locus challenge, despite an explicit contrary instruction. This remains a philosophical correctness failure requiring manual acceptance review; prompt guidance alone did not solve it. See [focused probes](focused-probes.md).

A transcript supplied to a public endpoint can itself be invented. This change prevents the cached semantic state from influencing an independent verdict and checks references against the *submitted* transcript; it does not authenticate who wrote every submitted turn. Context is capped and later rounds see a sliding window, so distant nuances may be lost. Source records are compact secondary summaries, not an exhaustive scholarly edition. Heuristic fallback remains explicitly labeled and cannot substitute for a live semantic conclusion.
