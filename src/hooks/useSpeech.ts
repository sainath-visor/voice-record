"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const MESSAGES: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser settings, or type below.",
  "service-not-allowed": "Speech recognition is not allowed in this browser. Try Chrome, or type below.",
  "audio-capture": "No microphone was found. You can type below.",
  network: "Speech recognition needs the internet. What you said so far is saved. Tap the mic to retry, or type.",
  "language-not-supported": "This language is not supported by your browser.",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const recogniser = (): any => (typeof window === "undefined" ? null : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition);

export type VoiceMode = "browser" | "ai" | "none";

/**
 * One mic, two engines: the browser's free recogniser, or (when a Gemini key is set)
 * a recording that is transcribed on the server. `onText` receives finished speech only.
 */
export function useSpeech(language: string, onText: (text: string) => void, preferAI: boolean) {
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<VoiceMode>("none");
  const wanted = useRef(false);
  const rec = useRef<any>(null);
  const media = useRef<MediaRecorder | null>(null);
  const handler = useRef(onText);
  handler.current = onText;

  useEffect(() => {
    const canRecord = !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
    setMode(preferAI && canRecord ? "ai" : recogniser() ? "browser" : "none");
  }, [preferAI]);

  const stop = useCallback(() => {
    wanted.current = false;
    rec.current?.stop();
    if (media.current?.state === "recording") media.current.stop();
    setListening(false);
  }, []);

  useEffect(() => () => { wanted.current = false; rec.current?.abort(); if (media.current?.state === "recording") media.current.stop(); }, []);

  const startBrowser = useCallback(() => {
    const Recognition = recogniser();
    const r = new Recognition();
    r.lang = language;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e: any) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) handler.current(said);
        else live += said + " ";
      }
      setInterim(live);
    };
    r.onerror = (e: any) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wanted.current = false;
      setError(MESSAGES[e.error] ?? `Speech error: ${e.error}. Your words so far are saved.`);
    };
    // phones end recognition after a pause: restart until the teacher taps stop
    r.onend = () => {
      setInterim("");
      if (wanted.current) {
        try { r.start(); return; } catch { wanted.current = false; }
      }
      setListening(false);
    };
    rec.current = r;
    r.start();
  }, [language]);

  const startRecording = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } });
    const m = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    m.ondataavailable = (e) => chunks.push(e.data);
    m.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setBusy(true);
      try {
        const body = new FormData();
        body.append("audio", new Blob(chunks, { type: m.mimeType }));
        body.append("language", language);
        const res = await fetch("/api/transcribe", { method: "POST", body, signal: AbortSignal.timeout(45000) });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        if (json.text) handler.current(json.text);
        else setError("I could not hear any speech. Please say it again.");
      } catch {
        setError("AI transcription failed. Please say that part again, or type it.");
        if (recogniser()) setMode("browser");
      } finally { setBusy(false); }
    };
    media.current = m;
    m.start();
  }, [language]);

  const start = useCallback(async () => {
    setError("");
    window.speechSynthesis?.cancel(); // don't transcribe our own question
    try {
      if (mode === "ai") await startRecording();
      else if (mode === "browser") { wanted.current = true; startBrowser(); }
      else { setError("Voice input is not available in this browser. Use Chrome, or type below."); return; }
      setListening(true);
    } catch {
      wanted.current = false;
      setError(MESSAGES["not-allowed"]);
    }
  }, [mode, startBrowser, startRecording]);

  return { listening, busy, interim, error, mode, start, stop, toggle: () => (listening ? stop() : start()) };
}
