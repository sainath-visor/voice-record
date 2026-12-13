"use client";
import { useState } from "react";
import { useServerAI } from "@/hooks/useServerAI";
import { aiEdit } from "@/lib/ai-edit";
import { useTalk } from "@/hooks/useTalk";
import { speakToCard } from "@/lib/nlu/dialog";
import { maxFor } from "@/lib/nlu/review";
import { sentencesAbout } from "@/lib/nlu/source";
import { useStore } from "@/lib/store";
import type { Draft, Row, Student } from "@/lib/types";
import { Icon } from "../Icon";
import { Orb } from "../flow/Orb";

interface Props {
  draft: Draft; row: Row; roster: Student[]; ai: boolean; demo: boolean;
  onSave: (row: Row, said: string[]) => void; onRemove: () => void; onShow: (name: string) => void; onClose: () => void;
}

const FIELDS = [["strengths", "Done well", "bg-lime/55"], ["improvements", "Not done well", "bg-lilac/55"], ["steps", "How to improve", "bg-peach/55"], ["observations", "Notes", "bg-white/80"]] as const;
const lines = (text: string) => text.split(/\n+/).map((l) => l.trim()).filter(Boolean);

/** One student's card. The teacher just talks about the child; typing is the backup. */
export function CardEditor({ draft, row, roster, ai, demo, onSave, onRemove, onShow, onClose }: Props) {
  const { data } = useStore();
  const [card, setCard] = useState<Row>(row);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState({ strengths: "", improvements: "", steps: "", observations: "" });
  const [spoken, setSpoken] = useState<string[]>([]);
  const max = maxFor(card, draft.context);
  const name = roster.find((s) => s.id === card.match.studentId)?.name ?? card.spokenName;
  const first = name.split(" ")[0];
  const tooHigh = !card.absent && card.marks !== null && (card.marks < 0 || (max !== null && card.marks > max));
  const said = sentencesAbout(draft.transcript, row.spokenName, roster).filter((s) => s.hit).map((s) => s.text);
  const sample = demo ? (card.marks === null && !card.absent ? "Got 20, and asks good questions in class" : "Asks good questions in class") : undefined;

  const { extract } = useServerAI();
  const [reading, setReading] = useState(false);
  const talk = useTalk(data.settings.language, ai, sample, async (words) => {
    let next = speakToCard(card, words, [first, row.spokenName]);
    if (extract) {
      setReading(true);
      const one = { ...draft, rows: [card] };
      next = (await aiEdit(one, { ...draft, rows: [next] }, `About ${name}: ${words}`, data))?.rows.find((r) => r.key === card.key) ?? next;
      setReading(false);
    }
    setCard(next);
    if (typing) setText(asText(next));
    setSpoken((s) => [...s, `${first}: ${words}`]);
  });
  const asText = (r: Row) => ({ strengths: r.strengths.join("\n"), improvements: r.improvements.join("\n"), observations: r.observations.join("\n"), steps: (r.steps ?? []).join("\n") });
  const type = (key: keyof typeof text, value: string) => { setText({ ...text, [key]: value }); setCard({ ...card, [key]: lines(value) }); };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-labelledby="card-title" onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (!tooHigh) { onSave({ ...card, maxMarks: null, notes: [], check: undefined, conflict: undefined, was: undefined, picked: card.picked || card.match.studentId !== row.match.studentId }, spoken); onClose(); } }}
        className="arrive mx-auto flex max-h-[94vh] w-full max-w-md flex-col rounded-t-3xl bg-cream shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="h2" id="card-title">{name}</h2>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full bg-white/70" onClick={onClose} aria-label="Close without saving"><Icon name="close" className="h-4 w-4" /></button>
        </div>
        <div className="no-bar space-y-3 overflow-y-auto px-4 py-3">
          <section className="item space-y-1.5 p-3" aria-label="Card now">
            <p className="flex items-baseline justify-between text-sm"><span className="text-black/55">Marks</span><span className="text-lg font-bold">{card.absent ? "Absent" : card.marks ?? "Not given"}{!card.absent && card.marks !== null && max ? <span className="text-xs text-black/45">/{max}</span> : null}</span></p>
            {FIELDS.map(([key, label, tone]) => (
              <div key={key} className="flex items-start gap-2"><span className="w-20 shrink-0 pt-1 text-[11px] leading-tight text-black/50">{label}</span>
                <span className="flex flex-1 flex-wrap gap-1">{(card[key] ?? []).map((t, i) => <span key={`${t}-${i}`} className={`rounded-xl px-2.5 py-1 text-xs font-medium ${tone}`}>{t}</span>)}{!card[key]?.length && <span className="pt-1 text-xs text-black/35">Missing</span>}</span></div>
            ))}
          </section>

          <div className="text-center">
            <Orb size="small" live={talk.live} busy={talk.busy || reading} onClick={talk.toggle} />
            <p className="text-sm font-semibold" aria-live="polite">{talk.live ? "Listening…" : `Tap and talk about ${first}`}</p>
            <p className="text-xs text-black/55">{talk.said || talk.interim ? `${talk.said} ${talk.interim}` : sample ? `Sample voice: “${sample}”` : "For example: “got 20, good at algebra, needs practice in geometry”"}</p>
          </div>
          {talk.error && <p className="note-warn">{talk.error}</p>}
          {tooHigh && <p className="note-block">Marks must be between 0 and {max}. Say the correct marks.</p>}

          {!typing ? <button type="button" className="mx-auto block min-h-8 text-xs text-black/50 underline" onClick={() => { setText(asText(card)); setTyping(true); }}>Type instead, or change the student</button> : (
            <div className="space-y-3 border-t border-black/10 pt-3">
              <label className="block"><span className="label">Student</span>
                <select className="field" value={card.match.status === "confident" ? card.match.studentId ?? "" : ""} onChange={(e) => { const id = e.target.value; if (id) setCard({ ...card, match: { status: "confident", studentId: id, candidates: [id] } }); }}>
                  <option value="">Choose student…</option>
                  {roster.map((s) => <option key={s.id} value={s.id}>{s.name} · Roll {s.rollNo}</option>)}
                </select></label>
              <div className="flex items-end gap-3">
                <label className="flex-1"><span className="label">Marks{max ? ` out of ${max}` : ""}</span>
                  <input className="field" type="number" inputMode="decimal" step="any" disabled={card.absent} value={card.marks ?? ""} onChange={(e) => setCard({ ...card, marks: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Not given" /></label>
                <label className="flex min-h-12 items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={card.absent} onChange={(e) => setCard({ ...card, absent: e.target.checked, marks: null })} /> Absent</label>
              </div>
              {FIELDS.map(([key, label]) => (
                <label key={key} className="block"><span className="label">{label} (one point per line)</span>
                  <textarea className="field min-h-12 py-2 [field-sizing:content]" rows={2} value={text[key]} onChange={(e) => type(key, e.target.value)} /></label>
              ))}
            </div>
          )}
          {said.length > 0 && (
            <section className="rounded-2xl border border-black/10 bg-white/60 p-3">
              <h3 className="text-xs font-semibold text-black/55">What was said</h3>
              <p className="mt-1 text-sm italic">“{said.join(" ")}”</p>
              <button type="button" className="mt-1 min-h-8 text-xs font-semibold underline" onClick={() => { onShow(row.spokenName); onClose(); }}>Show in transcript</button>
            </section>
          )}
        </div>
        <div className="flex gap-2 px-4 pt-1 pb-5">
          {draft.kind === "class" && <button type="button" className="btn btn-glass text-red-800" onClick={() => { if (confirm(`Remove ${name} from this summary?`)) { onRemove(); onClose(); } }}>Remove</button>}
          {talk.live || talk.busy || reading
            ? <button key="finish" type="button" className="btn btn-ink flex-1" disabled={talk.busy || reading || demo} onClick={talk.toggle}>{talk.busy || reading ? "Writing it down…" : "Finish recording"}</button>
            : <button key="save" className="btn btn-ink flex-1" disabled={tooHigh}>Save card</button>}
        </div>
      </form>
    </div>
  );
}
