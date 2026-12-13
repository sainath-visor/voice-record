"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DemoLine } from "@/lib/demo";
import type { Speaker } from "@/lib/types";
import type { useSpeech } from "./useSpeech";

const WORD_MS = 130, PAUSE_MS = 600;

type DemoSpeech = ReturnType<typeof useSpeech> & {
  speaker?: Speaker;
  /** queue the next stretch of talking */
  load: (lines: DemoLine[], interruption?: string) => void;
  /** true while a paused stretch still has lines to play */
  pending: () => boolean;
  /** finish now, keeping every remaining line of this stretch */
  flush: () => void;
};

/** Plays demo lines word by word, shaped like useSpeech so the screens cannot tell the difference. */
export function useDemo(onText: (text: string, speaker?: Speaker) => void): DemoSpeech {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [speaker, setSpeaker] = useState<Speaker>();
  const [error, setError] = useState("");
  const queue = useRef<DemoLine[]>([]);
  const cutOff = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const handler = useRef(onText);
  handler.current = onText;

  const halt = useCallback(() => { clearTimeout(timer.current); setInterim(""); setListening(false); }, []);

  const play = useCallback(() => {
    const line = queue.current[0];
    if (!line) {
      // the stretch is over, so the mic reads as paused; an interrupted one also says why
      halt();
      if (cutOff.current) { setError(cutOff.current); cutOff.current = undefined; }
      return;
    }
    const words = line.text.split(" ");
    let shown = 0;
    setSpeaker(line.speaker);
    const next = () => {
      shown++;
      if (shown <= words.length) {
        setInterim(words.slice(0, shown).join(" "));
        timer.current = setTimeout(next, WORD_MS);
      } else {
        queue.current.shift();
        setInterim("");
        handler.current(line.text, line.speaker);
        timer.current = setTimeout(play, PAUSE_MS);
      }
    };
    next();
  }, [halt]);

  const load = useCallback((lines: DemoLine[], interruption?: string) => { queue.current = [...lines]; cutOff.current = interruption; }, []);
  const pending = useCallback(() => queue.current.length > 0, []);
  const start = useCallback(async () => {
    clearTimeout(timer.current);
    setError("");
    if (!queue.current.length) return;
    setListening(true);
    timer.current = setTimeout(play, 400);
  }, [play]);
  const stop = useCallback(() => halt(), [halt]);
  const flush = useCallback(() => {
    queue.current.forEach((l) => handler.current(l.text, l.speaker));
    queue.current = [];
    cutOff.current = undefined;
    halt();
  }, [halt]);
  const cancel = useCallback(() => { queue.current = []; cutOff.current = undefined; setError(""); halt(); }, [halt]);
  useEffect(() => cancel, [cancel]);

  return Object.assign({ listening, busy: false, interim, speaker, error, mode: "browser" as const, canRetry: false, retry: () => {}, start, stop, cancel, toggle: () => (listening ? stop() : start()) }, { load, pending, flush });
}
