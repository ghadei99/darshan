import { generateJson } from "@/lib/ai/generate";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import { jsonLanguageMatchInstruction } from "@/lib/language/reply-language";
import { buildModuleSystemPrompt, depthMaxTokens, type ResponseDepth } from "../prompts/voice";
import { heuristicAnalyze } from "./heuristic";
import type {
  DharmaAnalyzeResponse,
  OptionAnalysis,
  PurusharthaImpact,
} from "./types";

const DHARMA_GUIDANCE = `Explore ethical dilemmas through the four Purusharthas (aims of human life): Dharma (duty/responsibility), Artha (material security/means), Kama (fulfillment/well-being), and Moksha (inner freedom/detachment).

CRITICAL PRINCIPLE: Present genuine trade-offs across multiple philosophical perspectives without imposing a single moral or religious conclusion. Respect the user's agency.

For each of the two options, score each Purushartha:
- short_term: 0-1
- long_term: 0-1
- analysis: concise, honest trade-off analysis

Also provide:
- dominant_tension: e.g. "Dharma vs Artha"
- synthesis: balanced multi-perspective reflection on the core tension
- recommendation: non-prescriptive clarifying questions or principles to weigh (never command one choice)

Respond ONLY with valid JSON containing ALL top-level keys below (never omit synthesis or recommendation):
{
  "dominant_tension": "Dharma vs Artha",
  "synthesis": "...",
  "recommendation": "...",
  "matrix": {
    "option_a": {
      "dharma": { "short_term": 0.4, "long_term": 0.5, "analysis": "..." },
      "artha": { "short_term": 0.8, "long_term": 0.7, "analysis": "..." },
      "kama": { "short_term": 0.3, "long_term": 0.4, "analysis": "..." },
      "moksha": { "short_term": 0.2, "long_term": 0.3, "analysis": "..." }
    },
    "option_b": {
      "dharma": { "short_term": 0.8, "long_term": 0.9, "analysis": "..." },
      "artha": { "short_term": 0.3, "long_term": 0.5, "analysis": "..." },
      "kama": { "short_term": 0.4, "long_term": 0.5, "analysis": "..." },
      "moksha": { "short_term": 0.6, "long_term": 0.7, "analysis": "..." }
    }
  }
}`;

function normalizeImpact(raw: Partial<PurusharthaImpact> | undefined): PurusharthaImpact {
  return {
    short_term: Math.min(1, Math.max(0, Number(raw?.short_term) || 0.5)),
    long_term: Math.min(1, Math.max(0, Number(raw?.long_term) || 0.5)),
    analysis: raw?.analysis ?? "Impact analysis unavailable.",
  };
}

function normalizeOption(raw: Partial<OptionAnalysis> | undefined): OptionAnalysis {
  return {
    dharma: normalizeImpact(raw?.dharma),
    artha: normalizeImpact(raw?.artha),
    kama: normalizeImpact(raw?.kama),
    moksha: normalizeImpact(raw?.moksha),
  };
}

function normalizeResponse(
  dilemma: string,
  optionA: string,
  optionB: string,
  data: Partial<DharmaAnalyzeResponse>,
): DharmaAnalyzeResponse {
  return {
    dilemma,
    option_a: optionA,
    option_b: optionB,
    matrix: {
      option_a: normalizeOption(data.matrix?.option_a),
      option_b: normalizeOption(data.matrix?.option_b),
    },
    dominant_tension: data.dominant_tension ?? "Dharma vs Artha",
    synthesis: data.synthesis ?? "Both paths carry merit and cost.",
    recommendation: data.recommendation ?? "Deliberate with full awareness of trade-offs.",
    analyzer: "gemini",
  };
}

async function geminiAnalyze(
  dilemma: string,
  optionA: string,
  optionB: string,
  depth: ResponseDepth,
): Promise<DharmaAnalyzeResponse> {
  const data = await generateJson<Partial<DharmaAnalyzeResponse>>({
    systemInstruction: buildModuleSystemPrompt(DHARMA_GUIDANCE, depth),
    userPrompt: `${jsonLanguageMatchInstruction(`${dilemma}\n${optionA}\n${optionB}`)}\n\nDilemma: ${dilemma}\n\nOption A: ${optionA}\n\nOption B: ${optionB}`,
    temperature: 0.4,
    maxOutputTokens: depthMaxTokens(depth),
  });

  return normalizeResponse(dilemma.trim(), optionA.trim(), optionB.trim(), data);
}

export async function analyzeDilemma(
  dilemma: string,
  optionA: string,
  optionB: string,
  depth: ResponseDepth = "simple",
): Promise<DharmaAnalyzeResponse> {
  const d = dilemma.trim();
  const a = optionA.trim();
  const b = optionB.trim();

  if (!d) throw new Error("Dilemma cannot be empty");
  if (!a || !b) throw new Error("Both options are required");

  return withGeminiFallback(
    () => geminiAnalyze(d, a, b, depth),
    () => heuristicAnalyze(d, a, b),
  );
}
