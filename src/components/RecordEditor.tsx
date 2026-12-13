"use client";
import { useState } from "react";
import { deleteRecord, moveRecord, readMark, updateRecord } from "@/lib/records";
import { useStore } from "@/lib/store";
import type { AssessmentRecord } from "@/lib/types";

const FEEDBACK = [["strengths", "Done well"], ["improvements", "Not done well"], ["steps", "How to improve"], ["observations", "Notes"]] as const;
const asText = (r: AssessmentRecord) => Object.fromEntries(FEEDBACK.map(([key]) => [key, (r[key] ?? []).join("\n")])) as Record<(typeof FEEDBACK)[number][0], string>;

/** Fix or delete one saved result: the mark and what was said about it. */
export function RecordEditor({ record, max }: { record: AssessmentRecord; max: number }) {
  const { data, update } = useStore();
  const owner = data.students.find((s) => s.id === record.studentId);
  const classmates = data.students.filter((s) => s.id !== record.studentId && s.className === owner?.className && s.section === owner?.section);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState("");
  const [absent, setAbsent] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState(() => asText(record));
  if (!open) return <button type="button" className="mt-2 min-h-9 text-xs font-semibold underline" onClick={() => { setMarks(record.marks?.toString() ?? ""); setAbsent(record.absent); setText(asText(record)); setError(""); setOpen(true); }}>Edit result</button>;
  return (
    <form className="mt-2 space-y-2 rounded-2xl bg-white/70 p-3" onSubmit={(e) => {
      e.preventDefault();
      const value = readMark(marks, max);
      if (!absent && value === undefined) return setError(max ? `Enter a number from 0 to ${max}.` : "Enter a number.");
      const lines = Object.fromEntries(FEEDBACK.map(([key]) => [key, text[key].split("\n").map((l) => l.trim()).filter(Boolean)]));
      update((d) => updateRecord(d, record.id, { marks: value ?? null, absent, ...lines }));
      setOpen(false);
    }}>
      <label className="block"><span className="label">Marks{max ? ` out of ${max}` : ""}</span>
        <input className="field" inputMode="decimal" disabled={absent} value={marks} onChange={(e) => setMarks(e.target.value)} /></label>
      <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={absent} onChange={(e) => setAbsent(e.target.checked)} />Was absent</label>
      {FEEDBACK.map(([key, label]) => (
        <label key={key} className="block"><span className="label">{label} (one point per line)</span>
          <textarea className="field min-h-12 py-2 [field-sizing:content]" rows={1} value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} /></label>
      ))}
      <label className="block"><span className="label">Wrong student? Move this result to</span>
        <select className="field" value="" onChange={(e) => {
          const to = data.students.find((s) => s.id === e.target.value);
          if (!to || !confirm(`Move this result to ${to.name}?`)) return;
          const next = moveRecord(data, record.id, to.id);
          if (typeof next === "string") return setError(next);
          update(() => next);
        }}>
          <option value="">Keep with {owner?.name}</option>
          {classmates.map((s) => <option key={s.id} value={s.id}>{s.name} · Roll {s.rollNo}</option>)}
        </select></label>
      {error && <p className="note-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-glass text-red-800" onClick={() => { if (confirm("Delete this student's result for this test?")) update((d) => deleteRecord(d, record.id)); }}>Delete</button>
        <button type="button" className="btn btn-glass" onClick={() => setOpen(false)}>Cancel</button>
        <button className="btn btn-ink flex-1">Save</button>
      </div>
    </form>
  );
}
