import { NextRequest, NextResponse } from "next/server";

import { processDebate } from "@/lib/debate/analyzer";
import type {
  DebateAction,
  DebateMessage,
  DebateReplyResponse,
  DebateSchool,
} from "@/lib/debate/types";
import { DEBATE_SCHOOLS } from "@/lib/debate/types";
import { deriveDebateState } from "@/lib/debate/state";
import { withAITelemetry } from "@/lib/ai/telemetry";

function parseHistory(raw: unknown): DebateMessage[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const parsed: DebateMessage[] = [];
  for (const [index, item] of raw.entries()) {
    if (!item || typeof item !== "object" ||
        item.role !== (index % 2 === 0 ? "user" : "opponent") ||
        typeof item.content !== "string" || !item.content.trim()) return null;
    parsed.push({ role: item.role, content: item.content.trim() });
  }
  return parsed;
}

function parseSchool(raw: unknown): DebateSchool | null {
  return typeof raw === "string" &&
    DEBATE_SCHOOLS.includes(raw as DebateSchool)
    ? (raw as DebateSchool)
    : null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid debate request" }, { status: 400 });
    }
    const action: DebateAction =
      body.action === "conclude" ? "conclude" : "reply";
    const school = parseSchool(body.school);
    const history = parseHistory(body.history);
    if (!history) {
      return NextResponse.json({ error: "Invalid debate history" }, { status: 400 });
    }
    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (
      history.length > 60 ||
      history.some((item) => item.content.length > 4000) ||
      message.length > 4000 ||
      history.reduce((total, item) => total + item.content.length, 0) + message.length > 24000
    ) {
      return NextResponse.json(
        { error: "Debate exceeds the supported length" },
        { status: 400 },
      );
    }

    if (!school) {
      return NextResponse.json(
        { error: "Invalid or missing 'school' field" },
        { status: 400 },
      );
    }

    let fullHistory = history;

    if (action === "reply") {
      if (history.length % 2 !== 0) {
        return NextResponse.json({ error: "Debate history must end with a philosopher reply" }, { status: 400 });
      }
      if (!message) {
        return NextResponse.json(
          { error: "Missing or empty 'message' field" },
          { status: 400 },
        );
      }
      fullHistory = [...history, { role: "user", content: message }];
    }

    if (fullHistory.length === 0) {
      return NextResponse.json(
        { error: "Debate history cannot be empty" },
        { status: 400 },
      );
    }

    const explicitConclusion =
      action === "reply" &&
      /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(
        message,
      );
    const { result, attempts } = await withAITelemetry(() =>
      processDebate(explicitConclusion ? "conclude" : action, school, fullHistory),
    );

    if (action === "reply" && !explicitConclusion) {
      const replyResult = result as DebateReplyResponse;
      const updatedHistory: DebateMessage[] = [
        ...fullHistory,
        { role: "opponent", content: replyResult.reply },
      ];
      return NextResponse.json({
        ...replyResult,
        api_usage: attempts,
        state:
          replyResult.state ?? deriveDebateState(school, updatedHistory),
        history: updatedHistory,
      });
    }

    return NextResponse.json({ ...result, api_usage: attempts });
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
