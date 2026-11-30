"use client";
import { useEffect, useRef, useState } from "react";
import { useSpeech } from "./useSpeech";

/**
 * One stretch of talking on the summary screen or in an editor. When the teacher stops,
 * the whole of what was said is handed over once. In demo mode a sample is played instead.
 */
export function useTalk(language: string, ai: boolean, sample: string | undefined, onSaid: (said: string) => void) {
  const [said, setSaid] = useState("");
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const words = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const speech = useSpeech(language, (text) => {
    words.current = words.current ? `${words.current.replace(/[.\s]+$/, "")}. ${text}` : text;
    setSaid(words.current);
  }, ai);
  const deliver = useRef(onSaid);
  deliver.current = onSaid;

  const finish = () => {
    const text = words.current.trim();
    words.current = "";
    setSaid("");
    if (text) deliver.current(text);
  };

  // real mic: hand over once recording has stopped and the last words have arrived
  useEffect(() => {
    if (!waiting || speech.listening || speech.busy) return;
    setWaiting(false);
    finish();
  }, [waiting, speech.listening, speech.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(timer.current), []);

  function playSample() {
    const parts = sample!.split(" ");
    let n = 0;
    setPlaying(true);
    const next = () => {
      n++;
      words.current = parts.slice(0, n).join(" ");
      setSaid(words.current);
      if (n < parts.length) timer.current = setTimeout(next, 200);
      else timer.current = setTimeout(() => { setPlaying(false); finish(); }, 900);
    };
    next();
  }

  function toggle() {
    if (sample !== undefined) { if (!playing) playSample(); return; }
    if (speech.listening) { setWaiting(true); speech.stop(); }
    else { words.current = ""; setSaid(""); speech.start(); setWaiting(false); }
  }
  // a mic that stops by itself still hands over what it heard
  useEffect(() => { if (!speech.listening && !speech.busy && speech.error && words.current) finish(); }, [speech.listening, speech.busy, speech.error]); // eslint-disable-line react-hooks/exhaustive-deps

  return { said, interim: speech.interim, error: speech.error, live: speech.listening || playing, busy: speech.busy, toggle };
}
