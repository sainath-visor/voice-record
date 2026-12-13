"use client";
import Link from "next/link";
import { useState } from "react";
import { useServerAI } from "@/hooks/useServerAI";
import { useSpeech } from "@/hooks/useSpeech";
import { ask, type Answer } from "@/lib/ask";
import { useStore } from "@/lib/store";
import { Icon } from "./Icon";

/** Ask about a student or the class, and hear the answer. */
export function AskVoca() {
  const { data } = useStore();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const reply = (q: string) => {
    if (!q.trim()) return;
    const a = ask(q, data);
    setQuestion(q);
    setAnswer(a);
    if (window.speechSynthesis) {
      speechSynthesis.cancel();
      const said = new SpeechSynthesisUtterance(a.text);
      said.lang = "en-IN";
      speechSynthesis.speak(said);
    }
  };
  // one question, then the mic closes by itself
  const speech = useSpeech(data.settings.language, (text) => { speech.stop(); reply(text); }, useServerAI().ai);
  return (
    <section className="item space-y-2 p-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); reply(question); }}>
        <input className="field min-w-0 flex-1" aria-label="Ask about a student or class" placeholder="Ask: how is Rahul doing?" value={speech.busy ? "Writing it down…" : speech.interim || question} onChange={(e) => setQuestion(e.target.value)} />
        <button type="button" className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${speech.listening ? "bg-red-700" : "bg-ink"} text-white`} aria-label={speech.listening ? "Stop listening" : "Ask by voice"}
          disabled={speech.busy} onClick={() => { window.speechSynthesis?.cancel(); speech.toggle(); }}><Icon name="mic" /></button>
      </form>
      {speech.error && <p className="note-warn">{speech.error}</p>}
      {answer && !speech.listening && (
        <p className="px-1 text-sm" role="status">{answer.text} {answer.studentId && <Link className="font-semibold underline" href={`/students/${answer.studentId}`}>Open page</Link>}</p>
      )}
    </section>
  );
}
