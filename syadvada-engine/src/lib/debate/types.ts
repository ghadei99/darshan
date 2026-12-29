import type { AnalyzerMeta } from "@/lib/ai/types";
import type { DebateState } from "./state";

export type DebateSchool = "carvaka" | "advaita" | "nyaya" | "madhyamika";

export type DebateAction = "reply" | "conclude";

export interface DebateMessage {
  role: "user" | "opponent";
  content: string;
}

export interface DebateReplyResponse extends AnalyzerMeta {
  reply: string;
  school: DebateSchool;
  schoolLabel: string;
  state?: DebateState;
}

export interface DebateConcludeResponse extends AnalyzerMeta {
  summary: string;
  verdict: string;
  key_points: string[];
  strengths_user: string;
  strengths_opponent: string;
  original_question?: string;
  positions?: { challenger: string; philosopher: string };
  development?: { challenger: string; philosopher: string };
  strongest_arguments?: string[];
  admissions?: string[];
  concessions?: string[];
  revisions?: string[];
  resolved_questions?: string[];
  unresolved_questions?: string[];
  contradictions?: string[];
  remaining_disagreement?: string;
  reason_for_ending?: string;
  further_study?: string[];
  state?: DebateState;
}

export interface SchoolMeta {
  id: DebateSchool;
  label: string;
  sanskrit: string;
  description: string;
  badgeClass: string;
  avatar: string;
}

export const SCHOOL_META: Record<DebateSchool, SchoolMeta> = {
  carvaka: {
    id: "carvaka",
    label: "Cārvāka",
    sanskrit: "लोकायत",
    description:
      "Materialist and skeptical traditions; perception is central, while the status of inference is debated",
    badgeClass: "debate-badge--carvaka",
    avatar: "⚱",
  },
  advaita: {
    id: "advaita",
    label: "Advaita Vedānta",
    sanskrit: "अद्वैत",
    description: "Non-dual Brahman — consciousness as ultimate reality",
    badgeClass: "debate-badge--advaita",
    avatar: "ॐ",
  },
  nyaya: {
    id: "nyaya",
    label: "Nyāya",
    sanskrit: "न्याय",
    description: "Logical realism — inference and debate as paths to truth",
    badgeClass: "debate-badge--nyaya",
    avatar: "⚖",
  },
  madhyamika: {
    id: "madhyamika",
    label: "Mādhyamika",
    sanskrit: "माध्यमिक",
    description: "Middle Way — emptiness and dependent origination",
    badgeClass: "debate-badge--madhyamika",
    avatar: "☸",
  },
};

export const DEBATE_SCHOOLS: DebateSchool[] = [
  "carvaka",
  "advaita",
  "nyaya",
  "madhyamika",
];
