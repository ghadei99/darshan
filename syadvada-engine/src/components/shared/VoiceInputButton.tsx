"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  classifyMicrophoneError,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  registerRecordingStop,
  stopActivePlayback,
  type SpeechRecognitionLike,
} from "@/lib/voice/speech-controller";

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

const subscribeNoop = () => () => {};
const getRecognitionClientSnapshot = () => isSpeechRecognitionSupported();
const getServerSnapshot = () => false;

export function VoiceInputButton({
  onTranscript,
  disabled = false,
  className = "",
}: VoiceInputButtonProps) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getRecognitionClientSnapshot,
    getServerSnapshot,
  );
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      recognitionRef.current = null;
      registerRecordingStop(null);
    };
  }, []);

  function stopListening() {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
    registerRecordingStop(null);
  }

  function startListening() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    stopActivePlayback();
    setError(null);

    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const pieces: string[] = [];
        const start = event.resultIndex ?? 0;
        for (let i = start; i < event.results.length; i++) {
          const item = event.results[i];
          const transcript = item?.[0]?.transcript?.trim();
          if (transcript && item?.isFinal !== false) {
            pieces.push(transcript);
          }
        }
        if (pieces.length > 0) {
          onTranscript(pieces.join(" "));
        }
      };

      recognition.onerror = (event) => {
        setError(classifyMicrophoneError(event.error));
        setListening(false);
        registerRecordingStop(null);
      };

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
        registerRecordingStop(null);
      };

      recognitionRef.current = recognition;
      registerRecordingStop(() => stopListening());
      recognition.start();
      setListening(true);
    } catch {
      setError("Could not start microphone recording.");
      setListening(false);
      registerRecordingStop(null);
    }
  }

  if (!supported) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs text-subtle ${className}`}
        title="Browser speech recognition is unavailable here; you can type your input."
      >
        Voice input unavailable
      </span>
    );
  }

  return (
    <div className={`inline-flex flex-col gap-1 ${className}`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={listening ? stopListening : startListening}
          disabled={disabled}
          aria-pressed={listening}
          aria-label={listening ? "Stop voice recording" : "Start voice recording"}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
            listening
              ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
              : "border-border bg-surface text-muted hover:border-border-hover hover:text-body"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              listening ? "animate-pulse bg-red-500" : "bg-accent"
            }`}
            aria-hidden
          />
          {listening ? "Listening… Stop" : "Speak"}
        </button>
        {listening && (
          <span className="text-[11px] text-subtle">
            Browser-dependent recognition · edit before sending
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
