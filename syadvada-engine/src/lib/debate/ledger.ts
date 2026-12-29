import type { DebateMessage } from "./types";

export type ArgumentStatus =
  | "unanswered"
  | "partially_answered"
  | "answered_disputed"
  | "conceded"
  | "revised"
  | "resolved";

export type ArgumentRelation =
  | "thesis"
  | "support"
  | "objection"
  | "response"
  | "counterargument"
  | "concession"
  | "revision";

export interface ArgumentLedgerEntry {
  id: string;
  speaker: "user" | "opponent";
  turn: number;
  proposition: string;
  premises: string[];
  conclusion: string;
  evidence: string[];
  targetArgumentId?: string;
  relation: ArgumentRelation;
  status: ArgumentStatus;
  confidence: "high" | "medium" | "low";
  excerpt: string;
}

export interface DebateAdmission {
  turn: number;
  speaker: "user" | "opponent";
  text: string;
  kind: "admission" | "concession";
  scope: string;
  targetArgumentId?: string;
}

export interface PositionRevision {
  turn: number;
  speaker: "user" | "opponent";
  previousPosition: string;
  newPosition: string;
  reason: string;
}

export interface ApparentContradiction {
  earlierTurn: number;
  laterTurn: number;
  claimA: string;
  claimB: string;
  kind: "apparent_contradiction" | "legitimate_clarification" | "direct_contradiction";
  explanation: string;
}

export type ConclusionTriggerReason =
  | "thesis_resolved"
  | "significant_concession"
  | "epistemological_stalemate"
  | "unproductive_repetition"
  | "none";

export interface ProgressAssessment {
  progressing: boolean;
  reason: string;
  suggestConclusion: boolean;
  conclusionReason: ConclusionTriggerReason;
}

export function makeArgumentId(
  turn: number,
  speaker: "user" | "opponent",
  seq = 1,
): string {
  return `arg-t${Math.max(1, Math.floor(turn))}-${speaker}-${Math.max(1, Math.floor(seq))}`;
}

function normalizeForExactCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Deterministic exact-duplicate detector (only literal/normalized duplicates, not semantic repetition). */
export function detectExactDuplicate(
  history: DebateMessage[],
): { earlierTurn: number; laterTurn: number } | undefined {
  if (history.length < 2) return undefined;
  const latestIndex = history.length - 1;
  const latest = history[latestIndex];
  if (latest.role !== "user") return undefined;
  const normalizedLatest = normalizeForExactCheck(latest.content);
  if (!normalizedLatest) return undefined;

  for (let i = latestIndex - 1; i >= 0; i--) {
    if (history[i].role !== "user") continue;
    if (normalizeForExactCheck(history[i].content) === normalizedLatest) {
      return { earlierTurn: i + 1, laterTurn: latestIndex + 1 };
    }
  }
  return undefined;
}

export function mergeLedgerEntries(
  existing: ArgumentLedgerEntry[],
  incoming: ArgumentLedgerEntry[],
): ArgumentLedgerEntry[] {
  const byId = new Map<string, ArgumentLedgerEntry>();
  for (const entry of existing) {
    byId.set(entry.id, entry);
  }
  for (const entry of incoming) {
    const prev = byId.get(entry.id);
    if (prev) {
      byId.set(entry.id, {
        ...prev,
        ...entry,
        premises: entry.premises.length > 0 ? entry.premises : prev.premises,
        evidence: entry.evidence.length > 0 ? entry.evidence : prev.evidence,
        excerpt: entry.excerpt || prev.excerpt,
      });
    } else {
      byId.set(entry.id, entry);
    }
  }
  return [...byId.values()].sort((a, b) => a.turn - b.turn || a.id.localeCompare(b.id));
}
