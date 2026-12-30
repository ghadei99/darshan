import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prepareTextForSpeech } from "./pronunciation";
import {
  classifyMicrophoneError,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  registerRecordingStop,
  speakPhilosophicalText,
  type BrowserSpeechWindow,
} from "./speech-controller";

describe("voice interaction V1 (mocked browser speech APIs)", () => {
  it("prepares Sanskrit terms for speech without mutating original prose", () => {
    const displayed = "Śaṅkara and Rāmānuja debate avidyā and vyāpti.";
    const spoken = prepareTextForSpeech(displayed);

    assert.equal(displayed, "Śaṅkara and Rāmānuja debate avidyā and vyāpti.");
    assert.match(spoken, /shankara/i);
    assert.match(spoken, /raamaanuja/i);
    assert.match(spoken, /avidyaa/i);
    assert.match(spoken, /vyaapti/i);
  });

  it("detects unsupported browsers gracefully", () => {
    const emptyWin: BrowserSpeechWindow = {};
    assert.equal(isSpeechRecognitionSupported(emptyWin), false);
    assert.equal(isSpeechSynthesisSupported(emptyWin), false);
    assert.equal(speakPhilosophicalText("Hello", {}, emptyWin), false);
  });

  it("classifies microphone permission and hardware errors clearly", () => {
    assert.match(classifyMicrophoneError("not-allowed"), /permission was denied/i);
    assert.match(classifyMicrophoneError("no-speech"), /No speech/i);
    assert.match(classifyMicrophoneError("audio-capture"), /No working microphone/i);
  });

  it("stops active microphone recording when speech playback starts", () => {
    let recordingStopped = false;
    let spokenText = "";
    registerRecordingStop(() => {
      recordingStopped = true;
    });

    class MockUtterance {
      text: string;
      rate = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t = "") {
        this.text = t;
      }
    }

    const mockWin: BrowserSpeechWindow = {
      SpeechSynthesisUtterance: MockUtterance as unknown as BrowserSpeechWindow["SpeechSynthesisUtterance"],
      speechSynthesis: {
        cancel: () => {},
        pause: () => {},
        resume: () => {},
        getVoices: () => [],
        speak: (u) => {
          spokenText = (u as unknown as MockUtterance).text;
        },
      },
    };

    const ok = speakPhilosophicalText("Pratijñā is the thesis.", { rate: 1.15 }, mockWin);
    assert.equal(ok, true);
    assert.equal(recordingStopped, true);
    assert.match(spokenText, /pratigyaa/i);
    registerRecordingStop(null);
  });
});
