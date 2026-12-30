# Darshana V3 — Application Experience Upgrade

Branch: `feat/darshana-experience-v3` (branched from `04611d3` on `feat/debate-semantic-reasoning`).

## Summary of Improvements by Module

1. **Visual Library Aesthetic & Homepage (`globals.css`, `AppNav.tsx`, `LandingPage.tsx`)**:
   - Refined light theme (warm ivory paper `#faf6ee`, restrained antique gold `#9c6b1c`) and dark theme (deep charcoal `#121316`, antique gold `#d4a64a`), reducing background aurora intensity for a calm, readable philosophical library feel.
   - Tightened navigation labels (`Home`, `Nyāya`, `Pramāṇa`, `Yoga`, `Dharma`, `Vāda-Kathā`, `Syādvāda`, `Archive`) for cleaner responsive layout.
   - Redesigned `LandingPage.tsx` to include all 7 modules (including Archive) with clear 1-sentence descriptions and concrete example questions.

2. **Humanized Responses & Depth Modes (`src/lib/prompts/voice.ts`, `ResponseDepthSelector.tsx`)**:
   - Replaced the single "Philosophical Podcaster" prompt with `PHILOSOPHICAL_COMPANION_VOICE` and `buildModuleSystemPrompt(guidance, depth)`.
   - Added three response-depth modes across all 5 non-debate modules (`Simple` default 80–150 words / `900` tokens, `Detailed` 200–400 words / `1400` tokens, `Scholarly` 400–700 words / `2000` tokens).
   - Enforced answering the user's question first, explaining unfamiliar Sanskrit terms, preferring readable English spellings (`Sankhya`, `Purusha`, `Prakriti`, `Nyaya`, `Charvaka`), distinguishing interpretation from fact, and prohibiting invented quotations or citations.

3. **Distinct Module Identities**:
   - **Nyāya Logic** (`nyaya/analyzer.ts`, `NyayaLogic.tsx`): Decomposes arguments into `pañcāvayava` steps and flags classical `hetvābhāsa` / informal fallacies while preserving the strict `pakṣadharmatā` + `vyāpti` validity rubric.
   - **Pramāṇa Explorer** (`pramana/analyzer.ts`, `PramanaExplorer.tsx`): Examines belief justification across `pratyakṣa`, `anumāna`, `upamāna`, and `śabda`, explicitly distinguishing how Charvaka, Nyaya, Sankhya, and Advaita Vedanta evaluate them.
   - **Yoga-Sūtra Reflection** (`yoga/analyzer.ts`, `YogaSutraAnalyzer.tsx`): Connects Patañjali's `citta-vṛtti` and `kleśa` framework with everyday experience, explicitly framed as philosophical reflection rather than medical or clinical diagnosis.
   - **Dharma Dilemma** (`dharma/analyzer.ts`, `DharmaDilemmaSolver.tsx`): Evaluates ethical trade-offs across Dharma, Artha, Kama, and Moksha without imposing a single moral or religious conclusion.
   - **Syādvāda** (`syadvada/prompts.ts`, `syadvada/analyzer.ts`, `SyadvadaEngine.tsx`): Grounds conditional predication in `Anekāntavāda` without reducing it to generic relativism or forcing elaborate filler onto unsuitable compound modes.
   - **Darśana Archive** (`archive/terms.ts`, `DarshanaArchive.tsx`): Added school filter pills alongside tool filters, clickable related-concept jump links, and verified SEP/IEP source links.
   - **Vāda-Kathā** (`VadaKatha.tsx`): Preserved the semantic debate engine, argument ledger, and independent evaluator unchanged; added progressive disclosure (`<details>`) for long conclusion breakdowns and voice input/read-aloud controls.

4. **Voice Interaction V1 (`src/lib/voice/`, `VoiceInputButton.tsx`, `VoiceReadAloud.tsx`)**:
   - Modular browser-native `SpeechRecognition` / `webkitSpeechRecognition` input (with editable transcription before submit, listening indicator, permission error handling, and unsupported-browser fallback) and `SpeechSynthesis` playback (Play/Pause/Resume/Stop, system voice selector, speed selector, opt-in auto-read disabled by default).
   - `prepareTextForSpeech` improves pronunciation of Sanskrit terms and diacritics without altering displayed text.
   - Mutual exclusion ensures starting microphone recording stops active speech playback and vice versa; never activates microphone silently and notes browser-dependent recognition.

5. **Performance & API Efficiency**:
   - Retained Groq `reasoning_effort: "low"` for ordinary generation; calibrated `maxOutputTokens` by depth (`900` / `1400` / `2000`) with zero extra AI calls for formatting or voice.
   - Added `AbortController` cancellation and in-flight duplicate-submission guards in all 5 non-debate client components.

## Verification & Limitations

- `npm test` (Node `v22.24.0`): **175 passing, 0 failing** across **43 suites** (all 169 baseline tests preserved + 6 new unit tests for depth modes and mocked browser speech APIs).
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- **Playwright Browser Verification** (`1280×800` desktop light/dark + `390×844` mobile across all 8 routes):
  - Zero console/page errors and zero horizontal overflow (`scrollWidth === innerWidth`) across all 8 pages on both desktop and mobile.
  - Visual screenshot inspection caught a semi-transparent mobile navigation drawer background causing text bleed-through, an orphan 7th card on the homepage grid, and inconsistent heading typography on `Syādvāda` / `Yoga-Sūtra`; all three were fixed and re-verified via Playwright.
  - Confirmed interactive depth selector (`Simple`/`Detailed`/`Scholarly`), archive school/tool filters, mobile nav drawer, and light/dark theme toggle across all 8 pages.
- **Voice & Live AI Notes**: Automated tests cover mocked browser speech APIs (`SpeechRecognition` / `SpeechSynthesis`) and Sanskrit phonetic normalization; real microphone hardware and audible TTS output require interactive user testing.
