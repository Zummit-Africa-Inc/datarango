"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** The slice of the Web Speech API used here; TypeScript's DOM types don't include it. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface RecognitionResultEvent {
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

type RecognitionConstructor = new () => Recognition;

const constructor = (): RecognitionConstructor | undefined => {
  if (typeof window === "undefined") return undefined;
  const host = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition;
};

export type SpeechFailure = "blocked" | "failed";

/**
 * Speech to text with the browser's own recogniser. Nothing is recorded or
 * uploaded by us, though the browser may use its vendor's service. `spoken` is
 * settled text, `hearing` the words still being worked out.
 */
export const useSpeech = (lang: string) => {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [hearing, setHearing] = useState("");
  const [failure, setFailure] = useState<SpeechFailure | null>(null);
  const active = useRef<Recognition | null>(null);

  // After mount, so the server render and the first client render agree.
  useEffect(() => setSupported(!!constructor()), []);

  const stop = useCallback(() => {
    const recognition = active.current;
    active.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Recogniser = constructor();
    if (!Recogniser) return;
    stop();
    setSpoken("");
    setHearing("");
    setFailure(null);
    const recognition = new Recogniser();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let settled = "";
      let pending = "";
      for (const result of Array.from(event.results)) {
        if (result.isFinal) settled += result[0].transcript;
        else pending += result[0].transcript;
      }
      setSpoken(settled);
      setHearing(pending);
    };
    recognition.onerror = ({ error }) => {
      // Silence isn't a failure: people pause to think.
      if (error === "no-speech" || error === "aborted") return;
      setFailure(error === "not-allowed" || error === "audio-capture" ? "blocked" : "failed");
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
    };
    active.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      active.current = null;
      setFailure("failed");
    }
  }, [lang, stop]);

  useEffect(() => stop, [stop]);

  return { supported, listening, spoken, hearing, failure, start, stop };
};
