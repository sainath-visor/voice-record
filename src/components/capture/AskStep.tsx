"use client";
import { useEffect, useState } from "react";
import { useSpeech } from "@/hooks/useSpeech";
import { BigMic } from "@/components/Mic";
import type { FollowUp } from "@/lib/nlu/followups";
import { speak, stopSpeaking } from "@/lib/tts";

/** Asks for exactly one missing detail, aloud and on screen. */
export function AskStep({ followUp, language, ai, onAnswer }: { followUp: FollowUp; language: string; ai: boolean; onAnswer: (a: string) => boolean }) {
  const [typed, setTyped] = useState("");
  const [missed, setMissed] = useState("");
  const answer = (text: string) => {
    if (onAnswer(text)) { speech.stop(); setTyped(""); setMissed(""); }
    else setMissed(text);
  };
  const speech = useSpeech(language, answer, ai);
  const spoken = language === "hi-IN" ? followUp.hindi : followUp.question;
  useEffect(() => { speak(spoken, language === "hi-IN" ? "hi-IN" : "en-IN"); return () => { stopSpeaking(); }; }, [spoken, language]);

  return (
    <section className="card space-y-4 text-center">
      <p className="label">One quick question</p>
      <h2 className="text-2xl font-bold">{followUp.question}</h2>
      <button className="text-sm font-semibold text-indigo-700" onClick={() => speak(spoken, language === "hi-IN" ? "hi-IN" : "en-IN")}>🔊 Hear again</button>
      <BigMic speech={speech} label="Tap and answer" />
      {missed && <p className="note-warn">I heard “{missed}” but could not use it. Please say it again or tap an option.</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {followUp.options.map((o) => <button key={o} className="chip" onClick={() => answer(o)}>{o}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed); }}>
        <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type the answer" aria-label={followUp.question} />
        <button className="btn btn-soft">OK</button>
      </form>
    </section>
  );
}
