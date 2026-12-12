"use client";
import { useState } from "react";
import { deleteRecord, readMark, updateRecord } from "@/lib/records";
import { useStore } from "@/lib/store";
import type { AssessmentRecord } from "@/lib/types";

/** Fix or delete one saved mark. */
export function RecordEditor({ record, max }: { record: AssessmentRecord; max: number }) {
  const { update } = useStore();
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState("");
  const [absent, setAbsent] = useState(false);
  const [error, setError] = useState("");
  if (!open) return <button type="button" className="mt-2 min-h-9 text-xs font-semibold underline" onClick={() => { setMarks(record.marks?.toString() ?? ""); setAbsent(record.absent); setError(""); setOpen(true); }}>Edit mark</button>;
  return (
    <form className="mt-2 space-y-2 rounded-2xl bg-white/70 p-3" onSubmit={(e) => {
      e.preventDefault();
      const value = readMark(marks, max);
      if (!absent && value === undefined) return setError(max ? `Enter a number from 0 to ${max}.` : "Enter a number.");
      update((d) => updateRecord(d, record.id, { marks: value ?? null, absent }));
      setOpen(false);
    }}>
      <label className="block"><span className="label">Marks{max ? ` out of ${max}` : ""}</span>
        <input className="field" inputMode="decimal" disabled={absent} value={marks} onChange={(e) => setMarks(e.target.value)} /></label>
      <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={absent} onChange={(e) => setAbsent(e.target.checked)} />Was absent</label>
      {error && <p className="note-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-glass text-red-800" onClick={() => { if (confirm("Delete this student's result for this test?")) update((d) => deleteRecord(d, record.id)); }}>Delete</button>
        <button type="button" className="btn btn-glass" onClick={() => setOpen(false)}>Cancel</button>
        <button className="btn btn-ink flex-1">Save</button>
      </div>
    </form>
  );
}
