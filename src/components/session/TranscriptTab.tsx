"use client";
import { useEffect, useRef } from "react";
import { sentencesAbout, turnsBehind } from "@/lib/nlu/source";
import type { Draft, Speaker, Student } from "@/lib/types";
import type { Ask } from "./Sheet";

/** What to highlight when the teacher comes here from a summary card. */
export interface Highlight { name?: string; lines?: string[] }

interface Props {
  draft: Draft; live: boolean; interim: string; speaker?: Speaker; roster: Student[];
  highlight: Highlight | null; clearHighlight: () => void;
  edit: (change: (d: Draft) => Draft) => void; ask: (a: Ask) => void;
}

/** Exactly what was said. Meetings read like a chat, so each side is clear. */
export function TranscriptTab({ draft, live, interim, speaker, roster, highlight, clearHighlight, edit, ask }: Props) {
  const found = useRef<HTMLElement>(null);
  useEffect(() => { found.current?.scrollIntoView({ block: "center" }); }, [highlight]);
  const banner = highlight && (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-lime/50 px-3 py-2 text-sm">
      <span>Highlighted: where this came from</span><button type="button" className="min-h-8 font-semibold underline" onClick={clearHighlight}>Edit text</button>
    </div>
  );

  if (draft.kind === "class") {
    if (live) return <p className="item min-h-40 p-4 leading-relaxed">{draft.transcript} <span className="text-black/40">{interim}</span>
      {!draft.transcript && !interim && <span className="text-black/45">Start speaking. Your words appear here.</span>}</p>;
    if (highlight?.name) {
      const parts = sentencesAbout(draft.transcript, highlight.name, roster);
      const firstHit = parts.findIndex((p) => p.hit);
      return <div className="space-y-2">{banner}<p className="item p-4 leading-loose">{parts.map((p, i) => p.hit
        ? <mark key={i} ref={i === firstHit ? (el) => { found.current = el; } : undefined} className="rounded bg-lime px-1">{p.text} </mark>
        : <span key={i} className="text-black/50">{p.text} </span>)}</p></div>;
    }
    return (
      <label className="block"><span className="label">What you said. Correct any word, then update the summary.</span>
        <textarea className="field min-h-72 py-3 leading-relaxed" value={draft.transcript} onChange={(e) => edit((d) => ({ ...d, transcript: e.target.value }))} /></label>
    );
  }

  const bubble = (who: Speaker) => (who === "Parent" ? "ml-auto bg-lilac/55 rounded-br-md" : "mr-auto bg-white/80 rounded-bl-md");
  const marked = highlight?.lines ? turnsBehind(draft.turns, highlight.lines) : [];
  return (
    <div className="space-y-2">
      {banner}
      {!live && !highlight && draft.turns.length > 0 && <p className="text-xs text-black/55">Tap a name to switch the speaker. Tap the words to correct them.</p>}
      {draft.turns.map((t, i) => (
        <div key={i} ref={i === marked[0] ? (el) => { found.current = el; } : undefined}
          className={`arrive w-[85%] rounded-2xl px-3 py-2 shadow-sm ${bubble(t.speaker)} ${marked.includes(i) ? "!bg-lime ring-2 ring-ink" : marked.length ? "opacity-60" : ""}`}>
          <button type="button" disabled={live} className="text-[11px] font-semibold text-black/55 underline disabled:no-underline"
            onClick={() => edit((d) => ({ ...d, turns: d.turns.map((x, j) => (j === i ? { ...x, speaker: x.speaker === "Teacher" ? "Parent" : "Teacher" } : x)) }))}>{t.speaker}</button>
          <button type="button" disabled={live} className="block text-left text-sm" onClick={() => ask({
            title: `${t.speaker} said`, value: t.text, long: true,
            onSubmit: (v) => { edit((d) => ({ ...d, turns: d.turns.map((x, j) => (j === i ? { ...x, text: v } : x)) })); return true; },
            onDelete: () => edit((d) => ({ ...d, turns: d.turns.filter((_, j) => j !== i) })),
          })}>{t.text}</button>
        </div>
      ))}
      {interim && <div className={`w-[85%] rounded-2xl px-3 py-2 opacity-60 ${bubble(speaker ?? "Teacher")}`}><span className="block text-[11px] font-semibold">{speaker}</span><span className="text-sm">{interim}</span></div>}
      {!draft.turns.length && !interim && <p className="item p-4 text-sm text-black/55">The conversation appears here, line by line.</p>}
    </div>
  );
}
