/**
 * Groq/gpt-oss sometimes wraps a spoken debate turn as JSON.
 * The arena should only show the words the opponent would say.
 */
export function unwrapSpokenReply(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end <= start) return trimmed;

  const maybeJson = trimmed.slice(start, end + 1);
  try {
    const parsed = JSON.parse(maybeJson) as Record<string, unknown>;
    const reply = typeof parsed.reply === "string" ? parsed.reply.trim() : "";
    if (!reply) return trimmed;

    const questions = Array.isArray(parsed.questions)
      ? parsed.questions.filter(
          (item): item is string => typeof item === "string" && item.trim().length > 0,
        )
      : [];
    const followUp = questions[0]?.trim();
    if (followUp && !reply.includes(followUp)) {
      return `${reply} ${followUp}`.trim();
    }
    return reply;
  } catch {
    return trimmed;
  }
}
