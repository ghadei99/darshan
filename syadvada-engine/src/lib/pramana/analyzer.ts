import { generateJson } from "@/lib/ai/generate";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import { jsonLanguageMatchInstruction } from "@/lib/language/reply-language";
import { buildModuleSystemPrompt, depthMaxTokens, type ResponseDepth } from "../prompts/voice";
import { heuristicAnalyze } from "./heuristic";
import type { PramanaAnalyzeResponse, PramanaId } from "./types";

const PRAMANA_GUIDANCE = `Examine how the user's claim is justified through four classical pramanas (means of valid knowledge):
1. Pratyaksha — direct perception (observation, measurement, sensory experience)
2. Anumana — inference (reasoning from signs and general relations)
3. Upamana — comparison or analogy
4. Shabda — testimony (experts, texts, tradition)

Important philosophical accuracy:
- Distinguish how different Indian schools view these means of knowledge (for example, Charvaka prioritizes direct perception and questions unverified metaphysical inference; Nyaya accepts all four; Sankhya and Advaita Vedanta accept perception, inference, and testimony, with Advaita also recognizing comparison and other pramanas).
- Answer the user's claim directly in "philosophical_critique", noting where schools would agree or disagree.

For each pramana provide:
- detected: boolean
- role: clear explanation of how it appears in the claim
- critique: fair, specific epistemic scrutiny

Also provide:
- dominant_pramana: "pratyaksha" | "anumana" | "upamana" | "shabda"
- strength: number from 0 to 1
- strength_label: "very weak" | "weak" | "moderate" | "moderately strong" | "strong" | "very strong"
- philosophical_critique: direct assessment tailored to the chosen depth mode

Respond ONLY with valid JSON:
{
  "dominant_pramana": "anumana",
  "strength": 0.75,
  "strength_label": "moderately strong",
  "pramanas": {
    "pratyaksha": { "detected": true, "role": "...", "critique": "..." },
    "anumana": { "detected": true, "role": "...", "critique": "..." },
    "upamana": { "detected": false, "role": "...", "critique": "..." },
    "shabda": { "detected": false, "role": "...", "critique": "..." }
  },
  "philosophical_critique": "..."
}`;

const PRAMANA_IDS: PramanaId[] = ["pratyaksha", "anumana", "upamana", "shabda"];

function normalizeResponse(
  claim: string,
  data: Partial<{
    dominant_pramana: string;
    strength: number;
    strength_label: string;
    pramanas: Record<string, { detected?: boolean; role?: string; critique?: string }>;
    philosophical_critique: string;
  }>,
): PramanaAnalyzeResponse {
  const pramanas = {
    pratyaksha: {
      detected: Boolean(data.pramanas?.pratyaksha?.detected),
      role: data.pramanas?.pratyaksha?.role ?? "[Unidentified]",
      critique: data.pramanas?.pratyaksha?.critique ?? "[Unidentified]",
    },
    anumana: {
      detected: Boolean(data.pramanas?.anumana?.detected),
      role: data.pramanas?.anumana?.role ?? "[Unidentified]",
      critique: data.pramanas?.anumana?.critique ?? "[Unidentified]",
    },
    upamana: {
      detected: Boolean(data.pramanas?.upamana?.detected),
      role: data.pramanas?.upamana?.role ?? "[Unidentified]",
      critique: data.pramanas?.upamana?.critique ?? "[Unidentified]",
    },
    shabda: {
      detected: Boolean(data.pramanas?.shabda?.detected),
      role: data.pramanas?.shabda?.role ?? "[Unidentified]",
      critique: data.pramanas?.shabda?.critique ?? "[Unidentified]",
    },
  };

  const dominant = PRAMANA_IDS.includes(data.dominant_pramana as PramanaId)
    ? (data.dominant_pramana as PramanaId)
    : "anumana";

  const strength = Math.min(1, Math.max(0, Number(data.strength) || 0.5));

  return {
    claim,
    dominant_pramana: dominant,
    strength,
    strength_label: data.strength_label ?? "moderate",
    pramanas,
    philosophical_critique:
      data.philosophical_critique ?? "Epistemic analysis unavailable.",
    analyzer: "gemini",
  };
}

async function geminiAnalyze(
  claim: string,
  depth: ResponseDepth,
): Promise<PramanaAnalyzeResponse> {
  const data = await generateJson<Partial<{
    dominant_pramana: string;
    strength: number;
    strength_label: string;
    pramanas: Record<string, { detected?: boolean; role?: string; critique?: string }>;
    philosophical_critique: string;
  }>>({
    systemInstruction: buildModuleSystemPrompt(PRAMANA_GUIDANCE, depth),
    userPrompt: `${jsonLanguageMatchInstruction(claim)}\n\nAnalyze this claim:\n\n${claim}`,
    temperature: 0.3,
    maxOutputTokens: depthMaxTokens(depth),
  });

  return normalizeResponse(claim.trim(), data);
}

export async function analyzeClaim(
  claim: string,
  depth: ResponseDepth = "simple",
): Promise<PramanaAnalyzeResponse> {
  const text = claim.trim();
  if (!text) throw new Error("Claim cannot be empty");

  return withGeminiFallback(
    () => geminiAnalyze(text, depth),
    () => heuristicAnalyze(text),
  );
}
