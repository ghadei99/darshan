import { NextRequest, NextResponse } from "next/server";

import { analyzeJournal } from "@/lib/yoga/analyzer";
import { parseResponseDepth } from "@/lib/prompts/voice";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const journal = typeof body.journal === "string" ? body.journal : "";
    const depth = parseResponseDepth(body.depth);

    if (!journal.trim()) {
      return NextResponse.json(
        { error: "Missing or empty 'journal' field" },
        { status: 400 },
      );
    }

    const result = await analyzeJournal(journal, depth);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
