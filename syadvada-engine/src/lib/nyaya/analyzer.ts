import { generateJson } from "@/lib/ai/generate";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import { jsonLanguageMatchInstruction } from "@/lib/language/reply-language";
import { buildModuleSystemPrompt, depthMaxTokens, type ResponseDepth } from "../prompts/voice";
import { heuristicAnalyze } from "./heuristic";
import type { NyayaAnalyzeResponse, NyayaSteps } from "./types";

const NYAYA_GUIDANCE = `Help the user understand arguments, premises, conclusions, hidden assumptions, and logical errors through practical examples using Nyaya's five-membered syllogism (pancavayava):
1. Pratijna (thesis) — what is being claimed
2. Hetu (reason) — the logical bridge
3. Udaharana (example) — a concrete shared case grounding the rule
4. Upanaya (application) — applying the rule to the present case
5. Nigamana (conclusion) — the resulting inference

VALIDITY RUBRIC — apply the actual Nyaya standard:
A hetu proves its sadhya (target property) when paksadharmata (the hetu genuinely qualifies the subject) and vyapti (invariable concomitance between hetu and sadhya, grounded in a positive instance and free of counter-instances) both hold and no hetvabhasa applies. When both hold, the inference is "valid" — do not downgrade a sound classical inference (such as hill-smoke-fire via a kitchen example) out of generic induction skepticism.

The five classical hetvabhasas (name the specific one when flagging a defect):
- Asiddha — the hetu is unestablished (e.g. based on a guess, dream, or unobserved premise).
- Viruddha — the hetu proves the opposite of the stated thesis.
- Anaikantika / savyabhicara — the hetu is inconclusive (occurs where the target property is absent).
- Satpratipaksa — counterbalanced by an equally strong opposing reason.
- Badhita — contradicted by a stronger means of knowledge.

Also flag genuine informal fallacies in the prose (hasty generalization, false dichotomy, circular reasoning, appeal to authority, etc.) in plain English.

Calibrate "validity":
- "valid" — paksadharmata and vyapti hold, no hetvabhasa applies.
- "partially valid" — reconstructable and roughly on track, but has an identifiable weakness or missing grounding example.
- "invalid" — a genuine hetvabhasa applies or the reasoning fails to support the thesis.

Respond ONLY with valid JSON:
{
  "validity": "valid" | "partially valid" | "invalid",
  "explanation": "Direct, depth-appropriate explanation of why the argument holds or breaks down, with practical examples (and classical Nyaya distinctions / Nyaya Sutra context in Detailed and Scholarly modes).",
  "steps": {
    "pratijna": "...",
    "hetu": "...",
    "udaharana": "...",
    "upanaya": "...",
    "nigamana": "..."
  },
  "fallacies": ["...", ...]
}`;

async function geminiAnalyze(
  argument: string,
  depth: ResponseDepth,
): Promise<NyayaAnalyzeResponse> {
  const data = await generateJson<{
    validity?: string;
    explanation?: string;
    steps?: Partial<NyayaSteps>;
    fallacies?: string[];
  }>({
    systemInstruction: buildModuleSystemPrompt(NYAYA_GUIDANCE, depth),
    userPrompt: `${jsonLanguageMatchInstruction(argument)}\n\nAnalyze this argument:\n\n${argument}`,
    temperature: 0.3,
    maxOutputTokens: depthMaxTokens(depth),
  });

  const stepsData = data.steps ?? {};
  return {
    validity: String(data.validity ?? "partially valid"),
    steps: {
      pratijna: stepsData.pratijna ?? "[Unidentified]",
      hetu: stepsData.hetu ?? "[Unidentified]",
      udaharana: stepsData.udaharana ?? "[Unidentified]",
      upanaya: stepsData.upanaya ?? "[Unidentified]",
      nigamana: stepsData.nigamana ?? "[Unidentified]",
    },
    fallacies: data.fallacies ?? [],
    explanation: typeof data.explanation === "string" && data.explanation.trim() ? data.explanation.trim() : undefined,
    analyzer: "gemini",
  };
}

export async function analyzeArgument(
  argument: string,
  depth: ResponseDepth = "simple",
): Promise<NyayaAnalyzeResponse> {
  const text = argument.trim();
  if (!text) throw new Error("Argument cannot be empty");

  return withGeminiFallback(
    () => geminiAnalyze(text, depth),
    () => heuristicAnalyze(text),
  );
}
