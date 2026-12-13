"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";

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
  const { settings, students } = useStore().data;
  const also = (settings.languages ?? []).join(",");
  // so the speech service can spell the teacher's own students correctly
  const names = students.filter((s) => settings.classes.includes(`${s.className}-${s.section}`)).map((s) => s.name).slice(0, 200).join(",");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<VoiceMode>("none");
  const wanted = useRef(false);
  const rec = useRef<any>(null);
  const media = useRef<MediaRecorder | null>(null);
  const handler = useRef(onText);
  /** moves on when a recording is thrown away, so a late transcript is ignored */
  const generation = useRef(0);
  /** the last recording the server could not read, so nothing has to be said again */
  const failed = useRef<Blob | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  handler.current = onText;

  useEffect(() => {
    const canRecord = !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
    setMode(preferAI && canRecord ? "ai" : recogniser() ? "browser" : "none");
  }, [preferAI]);

  /** Finish: words still being recognised are delivered before `listening` turns false. */
  const stop = useCallback(() => {
    wanted.current = false;
    if (media.current?.state === "recording") {
      setBusy(true);
      media.current.stop();
      setListening(false);
    } else if (rec.current) {
      const current = rec.current;
      current.stop();
      // some browsers never fire onend, so don't wait for ever
      setTimeout(() => { if (rec.current === current && !wanted.current) setListening(false); }, 2000);
    } else setListening(false);
  }, []);

  /** Discard: nothing more from this recording reaches the caller. */
  const cancel = useCallback(() => {
    wanted.current = false;
    if (rec.current) {
      rec.current.onresult = rec.current.onend = rec.current.onerror = null;
      rec.current.abort?.();
      rec.current = null;
    }
    if (media.current) {
      const m = media.current;
      m.onstop = () => m.stream.getTracks().forEach((t) => t.stop());
      if (m.state === "recording") m.stop();
      media.current = null;
    }
    // nothing from this note may show up, or be retried, on the next one
    generation.current++;
    failed.current = null;
    setCanRetry(false);
    setBusy(false);
    setError("");
    setListening(false);
    setInterim("");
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
      setError(MESSAGES[e.error] ?? "The mic stopped working. Your words so far are saved.");
    };
    // phones end recognition after a pause: restart until the teacher taps stop
    r.onend = () => {
      if (rec.current !== r) return;
      setInterim("");
      if (wanted.current) {
        try { r.start(); return; } catch { wanted.current = false; }
      }
      setListening(false);
    };
    rec.current = r;
    r.start();
  }, [language]);

  const send = useCallback(async (audio: Blob) => {
    const mine = generation.current;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("audio", audio);
      body.append("language", language);
      body.append("languages", also);
      body.append("names", names);
      const res = await fetch("/api/transcribe", { method: "POST", body, signal: AbortSignal.timeout(45000) });
      const json = await res.json();
      if (mine !== generation.current) return;
      if (!res.ok) throw new Error(json.error);
      failed.current = null;
      setCanRetry(false);
      if (json.text) handler.current(json.text);
      else setError("Nothing was heard. Please try again.");
    } catch {
      if (mine !== generation.current) return;
      failed.current = audio;
      setCanRetry(true);
      setError("That recording could not be written down. It is saved, so you can try again or say it once more.");
      if (recogniser()) setMode("browser");
    } finally { if (mine === generation.current) setBusy(false); }
  }, [language, also, names]);
  const retry = useCallback(() => { if (failed.current) send(failed.current); }, [send]);

  const startRecording = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } });
    const m = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    m.ondataavailable = (e) => chunks.push(e.data);
    m.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      send(new Blob(chunks, { type: m.mimeType }));
    };
    media.current = m;
    m.start();
  }, [send]);

  const start = useCallback(async () => {
    setError("");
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

  return { listening, busy, interim, error, mode, canRetry, retry, start, stop, cancel, toggle: () => (listening ? stop() : start()) };
}
