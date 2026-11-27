"use client";
import { useState } from "react";
import { useSpeech } from "@/hooks/useSpeech";
import { ACTIVITIES } from "@/lib/activities";
import { applyCorrection } from "@/lib/nlu/review";
import { rosterFor, toRow } from "@/lib/nlu";
import { MEETING_LABELS, parseMeeting } from "@/lib/nlu/ptm";
import { useStore } from "@/lib/store";
import type { Draft, MeetingFields, Row } from "@/lib/types";
import { Lines } from "./Lines";
import { StudentCard } from "./StudentCard";

interface Props { draft: Draft; ai: boolean; edit: (change: (d: Draft) => Draft) => void; onSave: () => void; onBack: () => void }

export function ReviewStep({ draft, ai, edit, onSave, onBack }: Props) {
  const { data } = useStore();
  const language = data.settings.language;
  const isPtm = draft.activity === "ptm";
  const roster = isPtm ? data.students : rosterFor(data.students, draft.context);
  const blockers = ACTIVITIES[isPtm ? "ptm" : "assessment"].blockers(draft);
  const [command, setCommand] = useState("");
  const [reply, setReply] = useState("");

  const correct = (text: string) => {
    if (isPtm) {
      const more = parseMeeting(text);
      edit((d) => ({ ...d, meeting: Object.fromEntries(Object.entries(d.meeting).map(([k, v]) => [k, [...v, ...more[k as keyof MeetingFields]]])) as unknown as MeetingFields }));
      setReply("Added to the summary.");
      return;
    }
    edit((d) => {
      const result = applyCorrection(d.rows, text, roster);
      setReply(result.message);
      return { ...d, rows: result.rows };
    });
  };
  const speech = useSpeech(language, correct, ai);
  const setRow = (key: string) => (change: (r: Row) => Row) => edit((d) => ({ ...d, rows: d.rows.map((r) => (r.key === key ? change(r) : r)) }));
  const setContext = (patch: Partial<Draft["context"]>) => edit((d) => ({ ...d, context: { ...d.context, ...patch } }));
  const classes = [...new Set(data.students.map((s) => `${s.className}-${s.section}`))].sort();
  const person = data.students.find((s) => s.id === draft.rows[0]?.match.studentId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">Check before saving</h1>
        <button className="min-h-12 text-sm font-semibold text-indigo-700" onClick={onBack}>← Transcript</button>
      </div>
      <p className="text-sm text-slate-500">Nothing is saved yet. Read with: {draft.engine === "ai" ? "Gemini AI" : "built-in parser"}.</p>

      {!isPtm && (
        <section className="card grid grid-cols-2 gap-3">
          <label><span className="label">Class</span>
            <select className="field" value={`${draft.context.className}-${draft.context.section}`} onChange={(e) => {
              const [className, section] = e.target.value.split("-");
              const next = rosterFor(data.students, { className, section });
              edit((d) => ({ ...d, context: { ...d.context, className, section }, rows: d.rows.map((r) => ({ ...toRow(r, next), key: r.key })) }));
            }}>
              {classes.map((c) => <option key={c} value={c}>Class {c.replace("-", " ")}</option>)}
            </select></label>
          <label><span className="label">Subject</span>
            <select className="field" value={draft.context.subject} onChange={(e) => setContext({ subject: e.target.value })}>
              {[...new Set([draft.context.subject!, ...data.settings.subjects, "Mathematics", "Science", "English", "Hindi"])].map((s) => <option key={s}>{s}</option>)}
            </select></label>
          <label><span className="label">Assessment</span><input className="field" value={draft.context.title ?? ""} onChange={(e) => setContext({ title: e.target.value })} /></label>
          <label><span className="label">Maximum marks</span><input className="field" type="number" inputMode="numeric" value={draft.context.maxMarks ?? ""} onChange={(e) => setContext({ maxMarks: Number(e.target.value) || undefined })} /></label>
          {data.assessments.some((a) => a.className === draft.context.className && a.section === draft.context.section && a.subject === draft.context.subject && a.title.toLowerCase() === draft.context.title?.toLowerCase()) && (
            <p className="note-warn col-span-2">This test already has saved records. New marks will replace old marks for the students below. Feedback is added.</p>
          )}
        </section>
      )}

      {isPtm ? (
        <>
          <section className="card space-y-2">
            <span className="label">Meeting about</span>
            <select className="field font-bold" aria-label="Student for meeting" value={draft.rows[0]?.match.studentId ?? ""}
              onChange={(e) => edit((d) => {
                const s = data.students.find((x) => x.id === e.target.value);
                if (!s) return d;
                const row = d.rows[0] ?? toRow({ spokenName: s.name, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] }, []);
                return { ...d, rows: [{ ...row, match: { status: "confident", studentId: s.id, candidates: [s.id] } }] };
              })}>
              <option value="">Choose student…</option>
              {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.className}{s.section}</option>)}
            </select>
            {draft.rows[0] && draft.rows[0].match.status !== "confident" && (
              <div className="flex flex-wrap gap-2">
                {data.students.filter((s) => draft.rows[0].match.candidates.includes(s.id)).map((s) => (
                  <button key={s.id} className="chip border-amber-400 bg-amber-50" onClick={() => setRow(draft.rows[0].key)((r) => ({ ...r, match: { status: "confident", studentId: s.id, candidates: [s.id] } }))}>✓ {s.name} · {s.className}{s.section}</button>
                ))}
              </div>
            )}
            {person && <p className="text-sm text-slate-500">Class {person.className}{person.section}, Roll {person.rollNo}</p>}
          </section>
          <section className="card space-y-3">
            {(Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).map((k) => (
              <Lines key={k} title={MEETING_LABELS[k]} tone="text-indigo-800" items={draft.meeting[k]} onChange={(v) => edit((d) => ({ ...d, meeting: { ...d.meeting, [k]: v } }))} />
            ))}
          </section>
        </>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {draft.rows.map((row) => (
            <StudentCard key={row.key} row={row} rows={draft.rows} context={draft.context} roster={roster} language={language} ai={ai}
              onChange={setRow(row.key)} onRemove={() => { if (confirm(`Remove the card for ${row.spokenName}?`)) edit((d) => ({ ...d, rows: d.rows.filter((r) => r.key !== row.key) })); }} />
          ))}
          {!draft.rows.length && <p className="note-warn">No students were recognised. Say a name and marks below, or go back to the transcript.</p>}
        </div>
      )}

      <section className="card space-y-2">
        <h2 className="h2">{isPtm ? "Add more to the summary" : "Correct or add a student"}</h2>
        <button className={`btn w-full ${speech.listening ? "animate-pulse bg-red-600 text-white" : "btn-soft"}`} onClick={speech.toggle} disabled={speech.busy}>
          {speech.listening ? "■ Stop" : "🎙️ Speak a correction"}
        </button>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (command.trim()) { correct(command); setCommand(""); } }}>
          <input className="field" value={command} onChange={(e) => setCommand(e.target.value)} placeholder={isPtm ? "We agreed to…" : "Priya got 23"} aria-label="Correction" />
          <button className="btn btn-soft">Apply</button>
        </form>
        {speech.interim && <p className="text-sm italic text-slate-500">{speech.interim}</p>}
        {speech.error && <p className="note-warn">{speech.error}</p>}
        {reply && <p className="text-sm font-medium" role="status">{reply}</p>}
      </section>

      <div className="sticky bottom-18 space-y-2 rounded-2xl bg-white/95 p-3 shadow-lg md:bottom-3">
        {blockers.length > 0 && <p className="note-block">{blockers.length} thing{blockers.length > 1 ? "s" : ""} to fix. {blockers[0]}</p>}
        <button className="btn btn-primary w-full text-lg" disabled={blockers.length > 0} onClick={() => { speech.stop(); onSave(); }}>
          {isPtm ? "Confirm and save summary" : `Confirm and save ${draft.rows.length} record${draft.rows.length === 1 ? "" : "s"}`}
        </button>
      </div>
    </div>
  );
}

