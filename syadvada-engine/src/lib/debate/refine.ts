/** Surface-only cleanup: no factual sentence, concession, or specific question is rewritten. */
export function refineDebateReply(raw: string, turn: number): string {
  let text = raw.trim();
  if (turn > 1) {
    text = text.replace(/^(?:hello|hi|namaste|greetings)[!,.]?\s+/i, "");
  }
  text = text.replace(/^(?:\*\*)?(?:response|rejoinder|my argument|advaita response|cārvāka response):?(?:\*\*)?\s*/i, "");
  text = text.replace(/^(?:sure|interesting question|great question)[!,.]?\s+/i, "");
  text = text.replace(/\s+What do you think\?$/i, "");
  return text.trim();
}
