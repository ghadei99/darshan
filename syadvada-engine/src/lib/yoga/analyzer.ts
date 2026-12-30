import { generateJson } from "@/lib/ai/generate";
import { withGeminiFallback } from "@/lib/ai/fallback/with-gemini-fallback";
import { jsonLanguageMatchInstruction } from "@/lib/language/reply-language";
import { buildModuleSystemPrompt, depthMaxTokens, type ResponseDepth } from "../prompts/voice";
import { heuristicAnalyze } from "./heuristic";
import type {
  KleshaId,
  PatternDetail,
  VrittiId,
  YogaAnalyzeResponse,
} from "./types";

const YOGA_GUIDANCE = `Connect Patanjali's Yoga Sutra framework with the user's everyday experience thoughtfully and compassionately.
CRITICAL BOUNDARY: Present this strictly as philosophical reflection, never as medical, clinical, or psychological diagnosis or therapy.

Map their reflection through:
- Citta-Vrittis (mental fluctuations): pramana, viparyaya, vikalpa, nidra, smriti
- Klesas (root afflictions): avidya, asmita, raga, dvesha, abhinivesha

For each: detected (boolean), intensity (0-1), insight (specific to their words, plain English).

Also provide:
- dominant_vritti, dominant_klesha
- vritti_summary, klesha_summary (clear, concise summary)
- abhyasa.practices: 3-4 practical, grounded reflective practices (name, sanskrit, description)
- abhyasa.philosophical_alignment: how this connects to Patanjali's framework (clearly framed as philosophical interpretation)
- abhyasa.psychological_insight: everyday experiential insight without clinical/medical claims

Respond ONLY with valid JSON matching the expected schema.`;

const VRITTI_IDS: VrittiId[] = ["pramana", "viparyaya", "vikalpa", "nidra", "smriti"];
const KLESHA_IDS: KleshaId[] = ["avidya", "asmita", "raga", "dvesha", "abhinivesha"];

function normalizeDetail(raw: Partial<PatternDetail> | undefined): PatternDetail {
  return {
    detected: Boolean(raw?.detected),
    intensity: Math.min(1, Math.max(0, Number(raw?.intensity) || 0.1)),
    insight: raw?.insight ?? "Pattern not clearly identified.",
  };
}

function normalizeResponse(
  journal: string,
  data: Partial<YogaAnalyzeResponse>,
): YogaAnalyzeResponse {
  const vrittis = {} as YogaAnalyzeResponse["vrittis"];
  for (const id of VRITTI_IDS) {
    vrittis[id] = normalizeDetail(data.vrittis?.[id]);
  }

  const kleshas = {} as YogaAnalyzeResponse["kleshas"];
  for (const id of KLESHA_IDS) {
    kleshas[id] = normalizeDetail(data.kleshas?.[id]);
  }

  const dominantVritti = VRITTI_IDS.includes(data.dominant_vritti as VrittiId)
    ? (data.dominant_vritti as VrittiId)
    : "smriti";

  const dominantKlesha = KLESHA_IDS.includes(data.dominant_klesha as KleshaId)
    ? (data.dominant_klesha as KleshaId)
    : "avidya";

  return {
    journal,
    dominant_vritti: dominantVritti,
    dominant_klesha: dominantKlesha,
    vritti_summary: data.vritti_summary ?? "Mental fluctuation pattern identified.",
    klesha_summary: data.klesha_summary ?? "Underlying affliction identified.",
    vrittis,
    kleshas,
    abhyasa: {
      practices: Array.isArray(data.abhyasa?.practices)
        ? data.abhyasa.practices.map((p) => ({
            name: p.name ?? "Practice",
            sanskrit: p.sanskrit ?? "",
            description: p.description ?? "",
          }))
        : [],
      philosophical_alignment:
        data.abhyasa?.philosophical_alignment ?? "Continue abhyāsa with patience.",
      psychological_insight:
        data.abhyasa?.psychological_insight ?? "Self-awareness is the first step.",
    },
    analyzer: "gemini",
  };
}

async function geminiAnalyze(
  journal: string,
  depth: ResponseDepth,
): Promise<YogaAnalyzeResponse> {
  const data = await generateJson<Partial<YogaAnalyzeResponse>>({
    systemInstruction: buildModuleSystemPrompt(YOGA_GUIDANCE, depth),
    userPrompt: `${jsonLanguageMatchInstruction(journal)}\n\nAnalyze this reflection:\n\n${journal}`,
    temperature: 0.4,
    maxOutputTokens: depthMaxTokens(depth),
  });

  return normalizeResponse(journal.trim(), data);
}

export async function analyzeJournal(
  journal: string,
  depth: ResponseDepth = "simple",
): Promise<YogaAnalyzeResponse> {
  const text = journal.trim();
  if (!text) throw new Error("Journal entry cannot be empty");

  return withGeminiFallback(
    () => geminiAnalyze(text, depth),
    () => heuristicAnalyze(text),
  );
}
