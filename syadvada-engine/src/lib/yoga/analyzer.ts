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

Map their reflection through ALL five Citta-Vrittis and ALL five Klesas:
- vrittis: pramana, viparyaya, vikalpa, nidra, smriti
- kleshas: avidya, asmita, raga, dvesha, abhinivesha

For EVERY single vritti and klesha key, provide { "detected": boolean, "intensity": number (0 to 1), "insight": string (1-2 specific sentences tied to their words, or brief reason if not prominent) }.

Also provide:
- dominant_vritti, dominant_klesha
- vritti_summary, klesha_summary (clear, concise summary)
- abhyasa.practices: 3-4 practical reflective practices ({ "name": string, "sanskrit": string, "description": string }). For "sanskrit", ONLY use well-attested Yoga Sutra terms (such as abhyasa, vairagya, pratipaksha-bhavana, maitri-karuna, pranayama, dhyana, svadhyaya) or "" — NEVER invent Sanskrit compounds.
- abhyasa.philosophical_alignment: how this connects to Patanjali's framework
- abhyasa.psychological_insight: everyday experiential insight without clinical/medical claims

Respond ONLY with valid JSON matching this exact structure:
{
  "dominant_vritti": "smriti",
  "dominant_klesha": "dvesha",
  "vritti_summary": "...",
  "klesha_summary": "...",
  "vrittis": {
    "pramana": { "detected": false, "intensity": 0.2, "insight": "..." },
    "viparyaya": { "detected": true, "intensity": 0.6, "insight": "..." },
    "vikalpa": { "detected": false, "intensity": 0.2, "insight": "..." },
    "nidra": { "detected": false, "intensity": 0.1, "insight": "..." },
    "smriti": { "detected": true, "intensity": 0.8, "insight": "..." }
  },
  "kleshas": {
    "avidya": { "detected": true, "intensity": 0.5, "insight": "..." },
    "asmita": { "detected": false, "intensity": 0.2, "insight": "..." },
    "raga": { "detected": false, "intensity": 0.1, "insight": "..." },
    "dvesha": { "detected": true, "intensity": 0.8, "insight": "..." },
    "abhinivesha": { "detected": false, "intensity": 0.1, "insight": "..." }
  },
  "abhyasa": {
    "practices": [
      { "name": "...", "sanskrit": "pratipaksha-bhavana", "description": "..." }
    ],
    "philosophical_alignment": "...",
    "psychological_insight": "..."
  }
}`;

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
