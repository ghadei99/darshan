# Debate engine V2 audit and delivery notes

## Baseline findings

- The debate endpoint appended messages but passed the full transcript into a persona prompt. It did not represent thesis, objections, concessions, or open issues separately.
- The old Cārvāka persona and fallback treated every inference as invalid, asserted pleasure as the only good, and included an unattributed Sanskrit phrase as if it were a reliable quotation. This exceeded the surviving evidence.
- The old Advaita persona treated empirical reality as useless and did not distinguish Śaṅkara from later Advaitins.
- The old conclusion fallback declared the Cārvāka challenge successful even when the opponent had not answered it.
- The provider router already supported Gemini, Groq, and OpenRouter with server-side keys and Groq model failover. It was retained.

## Architecture

`knowledge.ts` contains school profiles and argument records, with topics, premises, objections, responses, evidence confidence, source status, and limits. Retrieval selects at most two relevant arguments per model request. `state.ts` derives a provisional issue map from the transcript; it does not trust client-submitted state. `evaluator.ts` produces a school-independent conclusion. The route preserves the existing message and history request shape and adds `state` and richer conclusion fields.

The tracker uses conservative lexical overlap. Its repetition and contradiction alerts are invitations to clarify, not formal proofs. It does not yet reliably recognize paraphrases in every language, equivocation, subtle burden shifts, or genuine logical validity. A later version should use a validated structured extractor with confidence thresholds and human-reviewed transcripts.

## Sources and attribution

- [R. Bhattacharya, *Lokāyata/Cārvāka: A Philosophical Inquiry*](https://academic.oup.com/book/10893) is used for the contested source record and inference debate. Most reported Cārvāka claims survive through opponents; the records avoid fabricated direct quotations.
- [Stanford Encyclopedia of Philosophy, Śaṅkara](https://plato.stanford.edu/entries/shankara/) is used as an overview of Śaṅkara's nondualism and superimposition, alongside named reference to the *Brahma Sūtra Bhāṣya*.
- [M. A. Lakshmithathachar on the seven objections](https://vishvasa.github.io/rAmAnujIyam/tattvam/rAmAnujaH/brahma-sUtrANi/shrI-bhAShyam/en/ma-laxmItAtAchAr_saptavidhAnupapatti/) is used as a secondary guide to Rāmānuja's critique of avidyā. The knowledge entry does not treat the later sevenfold presentation as a direct quotation from Śaṅkara.

These are initial curated records, not an exhaustive textual edition. Nyāya and Mādhyamika remain available through the existing UI but do not yet have V2 profiles or curated argument records.

## Representative fallback exchange

The former Cārvāka fallback for a consciousness question selected a fixed template demanding that a soul be shown “under a knife or microscope,” with no concession that bodily correlation alone does not prove reduction. The new tested fallback says: “Bodily life and conscious experience are associated; a separable surviving self requires its own evidence. The body-consciousness relation is a serious challenge to claims of post-mortem survival. Specific emergence analogies survive mainly in opponents' reports.” It then asks which premise addresses the challenge.

For an explicit conclusion, the former fallback reported that non-empirical claims had been “found wanting.” The new evaluator reports open objections and says that silence does not establish a winner.

## Verification and limitations

- `npm test`: 137 passing tests, 0 failures, including eleven new deterministic debate-engine cases.
- `npm run lint`: passed.
- `npm run build`: passed with network access required by the existing `next/font` setup.
- Local built-server HTTP: reply and explicit `Conclude` returned valid response shapes. No provider key was configured, so the reply used the labeled heuristic fallback.
- Browser: the debate page, mobile width (390 px), generated reply, and conclusion panel were observed. No live-model philosophical evaluation was run, so model quality is unverified.
- Deployment: the changes are committed on local branch `feat/debate-engine-v2`. Publishing was blocked: the local Git remote has no usable credentials, and the connected GitHub integration returned HTTP 403 for branch creation. Production remains unchanged.

The current evaluation is deliberately cautious. It summarizes stated claims, not their independently established strength. Browser storage restores a local session, but there is no account-level persistence or cross-device synchronization. The source library covers the two prioritized schools and a few initial arguments; it must be expanded and reviewed by a subject specialist before claims of comprehensive historical coverage.

## Adding a school

Add a `SchoolProfile` and topic-indexed `DebateArgument` records with traceable source status and limitations. Review the persona for attribution and tone, add deterministic state and fallback scenarios, then include controlled live-model transcripts in the existing evaluation harness. Avoid changing the route or state engine for each school.
