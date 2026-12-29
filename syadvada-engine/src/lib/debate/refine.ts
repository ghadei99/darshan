const OBSERVED_FALSE_GLOSSES = new Set([
  "jiva-srsti", "krtivasana", "asrayas", "sankhya", "jnana-srotas", "atmopadesa",
]);

function dropUnsupportedGloss(full: string, label: string): string {
  const plain = label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/‑/g, "-");
  // Remove only glosses directly observed to be false or misapplied. Other
  // terms, even when unfamiliar, remain untouched for human review.
  return OBSERVED_FALSE_GLOSSES.has(plain) ? "" : full;
}

/** Lightweight cleanup of formatting and unsupported glosses; preserves the argument. */
export function refineDebateReply(raw: string, turn: number): string {
  let text = raw.trim();
  if (turn > 1) {
    text = text.replace(/^(?:hello|hi|namaste|greetings)[!,.]?\s+/i, "");
  }
  text = text.replace(/^(?:\*\*)?(?:response|rejoinder|my argument|advaita response|cārvāka response):?(?:\*\*)?\s*/i, "");
  text = text.replace(/^(?:sure|interesting question|great question)[!,.]?\s+/i, "");
  text = text.replace(/\s+What do you think\?$/i, "");
  text = text.replace(/Śaṅkara(?:'s|’s)\s+Śrī[‑\s-]*Bhāṣya/giu, "Śaṅkara's Brahma Sūtra Bhāṣya");
  text = text.replace(/\(([^()]+)\)/gu, dropUnsupportedGloss);
  text = text.replace(/ {2,}/g, " ");
  text = text.replace(/ +([,.;!?])/g, "$1");
  return text.trim();
}
