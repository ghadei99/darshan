const PHONETIC_REPLACEMENTS: Array<[RegExp, string]> = [
  [/pratijñā/giu, "pratigyaa"],
  [/udāharaṇa/giu, "udaaharana"],
  [/pramāṇa(s)?/giu, "pramaana$1"],
  [/anumāna/giu, "anumaana"],
  [/upamāna/giu, "upamaana"],
  [/śabda/giu, "shabda"],
  [/pratyakṣa/giu, "pratyaksha"],
  [/syādvāda/giu, "syaadvaada"],
  [/saptabhaṅgī/giu, "saptabhangi"],
  [/anekāntavāda/giu, "anekaantavaada"],
  [/cārvāka/giu, "chaarvaaka"],
  [/śaṅkara/giu, "shankara"],
  [/rāmānuja/giu, "raamaanuja"],
  [/mādhyamika/giu, "maadhyamika"],
  [/avidyā/giu, "avidyaa"],
  [/kleśa(s)?/giu, "klesha$1"],
  [/citta[- ]?vṛtti(s)?/giu, "chitta vritti$1"],
  [/puruṣārtha(s)?/giu, "purushaartha$1"],
  [/mokṣa/giu, "moksha"],
  [/kāma/giu, "kaama"],
  [/vāda[- ]?kathā/giu, "vaada kathaa"],
  [/hetvābhāsa(s)?/giu, "hetvaabhaasa$1"],
  [/vyāpti/giu, "vyaapti"],
  [/sādhya/giu, "saadhya"],
  [/pakṣa/giu, "paksha"],
  [/ṛ/gu, "ri"],
  [/Ṛ/gu, "Ri"],
  [/ś|ṣ/gu, "sh"],
  [/Ś|Ṣ/gu, "Sh"],
  [/ñ/gu, "ny"],
  [/ṇ/gu, "n"],
  [/ṅ/gu, "ng"],
  [/ṭ/gu, "t"],
  [/ḍ/gu, "d"],
];

/**
 * Prepares philosophical prose for SpeechSynthesis without altering
 * the displayed text. Improves pronunciation of Sanskrit terms and diacritics.
 */
export function prepareTextForSpeech(text: string): string {
  let out = text.trim();
  if (!out) return "";

  for (const [pattern, replacement] of PHONETIC_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  // Strip remaining combining diacritical marks so TTS engines do not spell or skip letters
  out = out.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  out = out.replace(/\s+/g, " ").trim();
  return out;
}
