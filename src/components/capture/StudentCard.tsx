"use client";
import { useState } from "react";
import { useSpeech } from "@/hooks/useSpeech";
import { correctRow, maxFor, rowIssues } from "@/lib/nlu/review";
import type { Context, Row, Student } from "@/lib/types";
import { Lines } from "./Lines";

interface Props {
  row: Row; rows: Row[]; context: Context; roster: Student[]; language: string; ai: boolean;
  onChange: (change: (r: Row) => Row) => void; onRemove: () => void;
}

export function StudentCard({ row, rows, context, roster, language, ai, onChange, onRemove }: Props) {
  const [heard, setHeard] = useState("");
  // re-recording touches this card only
  const speech = useSpeech(language, (text) => { setHeard(text); onChange((r) => correctRow(r, text)); }, ai);
  const issues = rowIssues(row, rows, context);
  const blocked = issues.some((i) => i.level === "block");
  const pick = (id: string) => onChange((r) => ({ ...r, match: { status: id ? "confident" : "unknown", studentId: id || null, candidates: id ? [id] : r.match.candidates } }));
  const candidates = roster.filter((s) => row.match.candidates.includes(s.id));

  return (
    <article className={`card space-y-3 border-2 ${blocked ? "border-red-300" : issues.length ? "border-amber-300" : "border-emerald-200"}`}>
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <span className="label">Heard “{row.spokenName}”</span>
          <select className="field font-bold" aria-label={`Student for ${row.spokenName}`} value={row.match.studentId ?? ""} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose student…</option>
            {roster.map((s) => <option key={s.id} value={s.id}>{s.name} (Roll {s.rollNo})</option>)}
          </select>
        </div>
        <button className="min-h-12 px-2 text-sm font-semibold text-slate-500" onClick={onRemove}>Remove</button>
      </div>

      {row.match.status !== "confident" && candidates.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {candidates.map((s) => <button key={s.id} className="chip border-amber-400 bg-amber-50" onClick={() => pick(s.id)}>✓ {s.name} (Roll {s.rollNo})</button>)}
        </div>
      )}

      <div className="flex items-end gap-2">
        <label className="w-28">
          <span className="label">Marks</span>
          <input className={`field text-center text-xl font-bold ${row.marks === null && !row.absent ? "border-amber-400 bg-amber-50" : ""}`} type="number" inputMode="decimal" min={0}
            disabled={row.absent} value={row.marks ?? ""} placeholder="–"
            onChange={(e) => onChange((r) => ({ ...r, marks: e.target.value === "" ? null : Number(e.target.value), notes: [] }))} />
        </label>
        <span className="pb-3 font-semibold text-slate-500">/ {maxFor(row, context) ?? "?"}</span>
        {row.maxMarks !== null && context.maxMarks !== undefined && row.maxMarks !== context.maxMarks && (
          <button className="chip" onClick={() => onChange((r) => ({ ...r, maxMarks: null }))}>Use {context.maxMarks}</button>
        )}
        <label className="ml-auto flex min-h-12 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={row.absent} onChange={(e) => onChange((r) => ({ ...r, absent: e.target.checked, marks: null }))} /> Absent
        </label>
      </div>

      {issues.map((i) => <p key={i.text} className={i.level === "block" ? "note-block" : "note-warn"}>{i.text}</p>)}

      <Lines title="Strengths" tone="text-emerald-700" items={row.strengths} onChange={(strengths) => onChange((r) => ({ ...r, strengths }))} />
      <Lines title="Areas of improvement" tone="text-amber-700" items={row.improvements} onChange={(improvements) => onChange((r) => ({ ...r, improvements }))} />
      <Lines title="Personal observations" tone="text-sky-700" items={row.observations} onChange={(observations) => onChange((r) => ({ ...r, observations }))} />

      <button className={`btn w-full ${speech.listening ? "animate-pulse bg-red-600 text-white" : "btn-soft"}`} onClick={speech.toggle} disabled={speech.busy}>
        {speech.listening ? "■ Stop" : speech.busy ? "Working…" : "🎙️ Fix or add by voice"}
      </button>
      {(speech.interim || heard) && <p className="text-xs text-slate-500">Heard: {speech.interim || heard}</p>}
      {speech.error && <p className="note-warn">{speech.error}</p>}
    </article>
  );
}
