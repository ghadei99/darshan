import { prepareTextForSpeech } from "./pronunciation";

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export interface BrowserSpeechWindow {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
  speechSynthesis?: {
    speak: (utterance: SpeechSynthesisUtterance) => void;
    cancel: () => void;
    pause: () => void;
    resume: () => void;
    getVoices: () => SpeechSynthesisVoice[];
    speaking?: boolean;
    paused?: boolean;
  };
  SpeechSynthesisUtterance?: new (text?: string) => SpeechSynthesisUtterance;
}

export type PlaybackStatus = "idle" | "playing" | "paused";

let activeStopPlayback: (() => void) | null = null;
let activeStopRecording: (() => void) | null = null;

export function registerPlaybackStop(fn: (() => void) | null): void {
  activeStopPlayback = fn;
}

export function registerRecordingStop(fn: (() => void) | null): void {
  activeStopRecording = fn;
}

export function stopActivePlayback(): void {
  activeStopPlayback?.();
}

export function stopActiveRecording(): void {
  activeStopRecording?.();
}

export function getSpeechRecognitionCtor(
  win: BrowserSpeechWindow | undefined = typeof window !== "undefined"
    ? (window as unknown as BrowserSpeechWindow)
    : undefined,
): SpeechRecognitionCtor | undefined {
  if (!win) return undefined;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition;
}

export function isSpeechRecognitionSupported(
  win: BrowserSpeechWindow | undefined = typeof window !== "undefined"
    ? (window as unknown as BrowserSpeechWindow)
    : undefined,
): boolean {
  return Boolean(getSpeechRecognitionCtor(win));
}

export function isSpeechSynthesisSupported(
  win: BrowserSpeechWindow | undefined = typeof window !== "undefined"
    ? (window as unknown as BrowserSpeechWindow)
    : undefined,
): boolean {
  return Boolean(win?.speechSynthesis && win?.SpeechSynthesisUtterance);
}

export function classifyMicrophoneError(errorCode: string | undefined): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Enable microphone access in your browser settings to use voice input.";
    case "no-speech":
      return "No speech was detected. Try speaking closer to your microphone.";
    case "audio-capture":
      return "No working microphone was found on this device.";
    case "network":
      return "Browser speech recognition requires a working network connection in this browser.";
    default:
      return "Voice input stopped unexpectedly. You can type or edit your text directly.";
  }
}

export function speakPhilosophicalText(
  text: string,
  options: {
    rate?: number;
    voiceURI?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
  win: BrowserSpeechWindow | undefined = typeof window !== "undefined"
    ? (window as unknown as BrowserSpeechWindow)
    : undefined,
): boolean {
  if (!win?.speechSynthesis || !win?.SpeechSynthesisUtterance) {
    return false;
  }

  // Prevent microphone recording and speech playback from interfering
  stopActiveRecording();
  win.speechSynthesis.cancel();

  const prepared = prepareTextForSpeech(text);
  if (!prepared) return false;

  const utterance = new win.SpeechSynthesisUtterance(prepared);
  utterance.rate = Math.min(1.6, Math.max(0.7, options.rate ?? 1));

  if (options.voiceURI) {
    const voices = win.speechSynthesis.getVoices?.() ?? [];
    const matched = voices.find((v) => v.voiceURI === options.voiceURI);
    if (matched) utterance.voice = matched;
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.();

  win.speechSynthesis.speak(utterance);
  return true;
}
