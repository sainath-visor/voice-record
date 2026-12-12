"use client";
import { useState } from "react";
import { deleteAssessment, updateAssessment } from "@/lib/records";
import { useStore } from "@/lib/store";
import type { Assessment } from "@/lib/types";

/** Rename, re-date or delete a saved test. */
export function TestEditor({ test }: { test: Assessment }) {
  const { data, update } = useStore();
  const [form, setForm] = useState<{ title: string; subject: string; date: string; maxMarks: string } | null>(null);
  const [error, setError] = useState("");
  if (!form) return <button type="button" className="mt-2 min-h-9 text-xs font-semibold underline" onClick={() => { setError(""); setForm({ title: test.title, subject: test.subject, date: test.date, maxMarks: test.maxMarks ? String(test.maxMarks) : "" }); }}>Edit test</button>;
  const field = (key: keyof typeof form, label: string, extra: object = {}) => (
    <label className="block"><span className="label">{label}</span><input className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} /></label>
  );
  return (
    <form className="mt-2 space-y-2 rounded-2xl bg-white/70 p-3" onSubmit={(e) => {
      e.preventDefault();
      const next = updateAssessment(data, test.id, { title: form.title, subject: form.subject, date: form.date, maxMarks: Number(form.maxMarks) || 0 });
      if (typeof next === "string") return setError(next);
      update(() => next);
      setForm(null);
    }}>
      {field("title", "Test name")}
      {field("subject", "Subject", { list: "subjects" })}
      <datalist id="subjects">{data.settings.subjects.map((s) => <option key={s} value={s} />)}</datalist>
      {field("date", "Date", { type: "date" })}
      {field("maxMarks", "Total marks", { inputMode: "numeric" })}
      {error && <p className="note-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-glass text-red-800" onClick={() => { if (confirm("Delete this test and every student's marks for it?")) update((d) => deleteAssessment(d, test.id)); }}>Delete</button>
        <button type="button" className="btn btn-glass" onClick={() => setForm(null)}>Cancel</button>
        <button className="btn btn-ink flex-1">Save</button>
      </div>
    </form>
  );
}
