import { NextRequest, NextResponse } from "next/server";

import { processDebate } from "@/lib/debate/analyzer";
import type {
  DebateAction,
  DebateMessage,
  DebateReplyResponse,
  DebateSchool,
} from "@/lib/debate/types";
import { DEBATE_SCHOOLS } from "@/lib/debate/types";
import { sanitizePriorState } from "@/lib/debate/schema";
import { deriveDebateState } from "@/lib/debate/state";
import { withAITelemetry } from "@/lib/ai/telemetry";

function parseHistory(raw: unknown): DebateMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is DebateMessage =>
        typeof m === "object" &&
        m !== null &&
        (m.role === "user" || m.role === "opponent") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => ({ role: m.role, content: m.content.trim() }));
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
    const action: DebateAction =
      body.action === "conclude" ? "conclude" : "reply";
    const school = parseSchool(body.school);
    const history = parseHistory(body.history);
    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (
      history.length > 60 ||
      history.some((item) => item.content.length > 4000) ||
      message.length > 4000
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

    const priorState = sanitizePriorState(
      body.state,
      school,
      fullHistory.length,
    );
    const explicitConclusion =
      action === "reply" &&
      /^(conclude|end (the )?debate|finish (the )?debate)[.!\s]*$/i.test(
        message,
      );
    const { result, attempts } = await withAITelemetry(() =>
      processDebate(
        explicitConclusion ? "conclude" : action,
        school,
        fullHistory,
        priorState,
      ),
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
