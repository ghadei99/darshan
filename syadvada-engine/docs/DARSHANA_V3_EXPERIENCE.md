# Darshana V3 — Application Experience Upgrade

Branch: `feat/darshana-experience-v3` (branched from `04611d3` on `feat/debate-semantic-reasoning`).

## Summary of Improvements by Module

1. **Visual Library Aesthetic & Homepage (`globals.css`, `AppNav.tsx`, `LandingPage.tsx`)**:
   - Refined light theme (warm ivory paper `#faf6ee`, restrained antique gold `#9c6b1c`) and dark theme (deep charcoal `#121316`, antique gold `#d4a64a`), reducing background aurora intensity for a calm, readable philosophical library feel.
   - Tightened navigation labels (`Home`, `Nyāya`, `Pramāṇa`, `Yoga`, `Dharma`, `Vāda-Kathā`, `Syādvāda`, `Archive`) for cleaner responsive layout.
   - Redesigned `LandingPage.tsx` to include all 7 modules (with full-width Archive banner below the 2×3 grid) with clear 1-sentence descriptions and concrete example questions.

2. **Humanized Responses & Depth Modes (`src/lib/prompts/voice.ts`, `ResponseDepthSelector.tsx`)**:
   - Replaced the single "Philosophical Podcaster" prompt with `PHILOSOPHICAL_COMPANION_VOICE` and `buildModuleSystemPrompt(guidance, depth)`.
   - Added three response-depth modes across all 5 non-debate modules and their API routes: **Simple** (default, 80–150 words guide / `1200` max tokens), **Detailed** (200–400 words guide / `1800` max tokens), and **Scholarly** (400–700 words guide / `2400` max tokens).
   - Enforced answering the user's question first, explaining unfamiliar Sanskrit terms, preferring readable English spellings (`Sankhya`, `Purusha`, `Prakriti`, `Nyaya`, `Charvaka`), avoiding markdown formatting inside JSON prose, distinguishing interpretation from fact, and prohibiting invented quotations or citations.

3. **Distinct Module Identities**:
   - **Nyāya Logic** (`nyaya/analyzer.ts`, `nyaya/types.ts`, `NyayaLogic.tsx`): Decomposes arguments into `pañcāvayava` steps, adds depth-scaled `explanation`, and flags classical `hetvābhāsa` / informal fallacies while preserving the strict `pakṣadharmatā` + `vyāpti` validity rubric.
   - **Pramāṇa Explorer** (`pramana/analyzer.ts`, `PramanaExplorer.tsx`): Examines belief justification across `pratyakṣa`, `anumāna`, `upamāna`, and `śabda`, explicitly distinguishing how Charvaka, Nyaya, Sankhya, and Advaita Vedanta evaluate them.
   - **Yoga-Sūtra Reflection** (`yoga/analyzer.ts`, `YogaSutraAnalyzer.tsx`): Connects Patañjali's `citta-vṛtti` and `kleśa` framework with everyday experience, explicitly framed as philosophical reflection rather than medical or clinical diagnosis.
   - **Dharma Dilemma** (`dharma/analyzer.ts`, `DharmaDilemmaSolver.tsx`): Evaluates ethical trade-offs across Dharma, Artha, Kama, and Moksha without imposing a single moral or religious conclusion.
   - **Syādvāda** (`syadvada/prompts.ts`, `syadvada/analyzer.ts`, `SyadvadaEngine.tsx`): Grounds conditional predication in `Anekāntavāda` without reducing it to generic relativism or forcing elaborate filler onto unsuitable compound modes.
   - **Darśana Archive** (`archive/terms.ts`, `DarshanaArchive.tsx`): Added school filter pills alongside tool filters, clickable related-concept jump links, and verified SEP/IEP source links.
   - **Vāda-Kathā** (`VadaKatha.tsx`): Preserved the semantic debate engine, argument ledger, and independent evaluator unchanged; added progressive disclosure (`<details>`) for long conclusion breakdowns and voice controls.

4. **Voice Interaction V1 (`src/lib/voice/`, `VoiceInputButton.tsx`, `VoiceReadAloud.tsx`)**:
   - Modular browser-native `SpeechRecognition` / `webkitSpeechRecognition` input (editable transcription before submit, listening indicator, permission error handling, and unsupported-browser fallback) and `SpeechSynthesis` playback (Play/Pause/Resume/Stop, system voice selector, speed selector, opt-in auto-read disabled by default).
   - `prepareTextForSpeech` improves pronunciation of Sanskrit terms and diacritics without altering displayed text.
   - Mutual exclusion ensures starting microphone recording stops active speech playback and vice versa; never activates microphone silently and notes browser-dependent recognition.

5. **Performance & API Efficiency**:
   - Retained Groq `reasoning_effort: "low"` for ordinary generation; calibrated `maxOutputTokens` ceilings (`1200` / `1800` / `2400`) to avoid multi-field JSON truncation, with zero extra AI calls for formatting or voice.
   - Added `AbortController` cancellation, `AbortError` handling, and in-flight duplicate-submission guards across all 5 non-debate client components.

## Verification & Live Preview Results

- **Unit & Integration Tests** (`npm test`, Node `v22.24.0`): **175 passing, 0 failing** across **43 suites**.
- **Static Checks**: `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed.
- **Playwright Browser Verification** (`1280×800` desktop light/dark + `390×844` mobile across all 8 routes):
  - Zero console/page errors and zero horizontal overflow (`scrollWidth === innerWidth`) across all 8 pages on desktop and mobile.
  - Visual screenshot review caught and fixed semi-transparent mobile drawer bleed-through, the orphan 7th homepage card, and `Syādvāda` / `Yoga-Sūtra` heading styling inconsistencies.
  - Simulated Chromium Web Speech API integration check verified `VoiceInputButton` listening state + editable transcription before submission and `VoiceReadAloud` `Play -> Pause -> Resume -> Stop` transitions + `autoRead` unchecked by default (distinct from physical microphone hardware / audible speaker verification).
- **Live Vercel Preview Verification** (`https://darshana-suite-564g6luwg-ghadei99s-projects.vercel.app`, `openai/gpt-oss-120b` via Groq):
  - All 5 non-debate modules succeeded with `analyzer: "groq"` and zero fallbacks or truncations (`nyaya-simple`: 151 words / 5034 ms; `nyaya-scholarly`: 191 words / 3779 ms; `yoga-simple`: 264 words / 3784 ms; `dharma-simple`: 288 words / 3671 ms; `syadvada-simple`: 277 words / 4124 ms).
  - Earlier Preview run (`https://darshana-suite-32ujuvwoh-ghadei99s-projects.vercel.app`) verified `pramana` depth scaling (`pramana-simple`: 216 words / 4016 ms -> `pramana-detailed`: 279 words / 3498 ms -> `pramana-scholarly`: 361 words / 3527 ms) and surfaced schema/prompt defects in `yoga`, `dharma`, `nyaya`, and markdown formatting that were fixed and re-verified on `e54c8f3`.
