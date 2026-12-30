"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import {
  isSpeechSynthesisSupported,
  registerPlaybackStop,
  speakPhilosophicalText,
  type PlaybackStatus,
} from "@/lib/voice/speech-controller";

interface VoiceReadAloudProps {
  text: string;
  label?: string;
  className?: string;
}

const RATES = [
  { value: 0.85, label: "0.85×" },
  { value: 1, label: "1×" },
  { value: 1.15, label: "1.15×" },
  { value: 1.3, label: "1.3×" },
];

const subscribeNoop = () => () => {};
const getSynthesisClientSnapshot = () => isSpeechSynthesisSupported();
const getServerSnapshot = () => false;

export function VoiceReadAloud({
  text,
  label = "Read aloud",
  className = "",
}: VoiceReadAloudProps) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getSynthesisClientSnapshot,
    getServerSnapshot,
  );
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>("");
  const [rate, setRate] = useState<number>(1);
  const [autoRead, setAutoRead] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!supported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices?.() ?? [];
      setVoices(list);
      if (!voiceURI && list.length > 0) {
        const preferred =
          list.find((v) => v.lang.startsWith("en-IN")) ??
          list.find((v) => v.lang.startsWith("en")) ??
          list[0];
        if (preferred) setVoiceURI(preferred.voiceURI);
      }
    };

    loadVoices();
    const synth = window.speechSynthesis as SpeechSynthesis & {
      addEventListener?: (type: string, listener: () => void) => void;
      removeEventListener?: (type: string, listener: () => void) => void;
    };
    synth.addEventListener?.("voiceschanged", loadVoices);

    return () => {
      synth.removeEventListener?.("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
      registerPlaybackStop(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (autoRead && supported && text.trim()) {
      handlePlay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  function handleStop() {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setStatus("idle");
    registerPlaybackStop(null);
  }

  function handlePlay() {
    const started = speakPhilosophicalText(text, {
      rate,
      voiceURI: voiceURI || undefined,
      onStart: () => setStatus("playing"),
      onEnd: () => {
        setStatus("idle");
        registerPlaybackStop(null);
      },
      onError: () => {
        setStatus("idle");
        registerPlaybackStop(null);
      },
    });
    if (started) {
      registerPlaybackStop(() => handleStop());
      setStatus("playing");
    }
  }

  function handlePauseResume() {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (status === "playing") {
      window.speechSynthesis.pause();
      setStatus("paused");
    } else if (status === "paused") {
      window.speechSynthesis.resume();
      setStatus("playing");
    }
  }

  if (!supported) {
    return (
      <span className={`text-xs text-subtle ${className}`}>
        Read-aloud unavailable in this browser
      </span>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {status === "idle" ? (
        <button
          type="button"
          onClick={handlePlay}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-border-hover hover:text-body"
        >
          <span aria-hidden>🔊</span>
          {label}
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={handlePauseResume}
            className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-muted px-3 py-1 text-xs font-medium text-accent-strong"
          >
            {status === "playing" ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs text-muted hover:text-body"
          >
            Stop
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => setSettingsOpen((o) => !o)}
        aria-expanded={settingsOpen}
        className="rounded-full border border-border px-2.5 py-1 text-[11px] text-subtle hover:text-body"
      >
        Voice options
      </button>

      {settingsOpen && (
        <div className="mt-1 flex w-full flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted">
          {voices.length > 0 && (
            <label className="flex items-center gap-1.5">
              <span>Voice:</span>
              <select
                value={voiceURI}
                onChange={(e) => setVoiceURI(e.target.value)}
                className="max-w-[12rem] rounded-lg border border-border bg-input px-2 py-1 text-xs text-foreground"
              >
                {voices.slice(0, 20).map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex items-center gap-1.5">
            <span>Speed:</span>
            <select
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="rounded-lg border border-border bg-input px-2 py-1 text-xs text-foreground"
            >
              {RATES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(e) => setAutoRead(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Auto-read new responses</span>
          </label>
        </div>
      )}
    </div>
  );
}
