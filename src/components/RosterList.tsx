"use client";
import { useState } from "react";
import { RollName } from "@/components/RollName";
import { removeStudent, renameStudent } from "@/lib/records";
import { useStore } from "@/lib/store";
import type { Student } from "@/lib/types";

/** Tap a name to correct its spelling or take the child off the list. */
export function RosterList({ students }: { students: Student[] }) {
  const { update } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const chosen = students.find((s) => s.id === editing);
  return (
    <div className="space-y-2">
      <p className="text-xs text-black/55">Tap a name to rename or remove.</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {[...students].sort((a, b) => a.rollNo - b.rollNo).map((s) => (
          <li key={s.id} className="flex"><button type="button" className={`chip w-full !min-h-11 !justify-start !px-2 !text-left !text-xs ${s.id === editing ? "chip-on [&_span]:!text-inherit" : ""}`} aria-pressed={s.id === editing} onClick={() => { setEditing(s.id === editing ? null : s.id); setName(s.name); }}><RollName student={s} /></button></li>
        ))}
      </ul>
      {chosen && (
        <form className="space-y-2 rounded-2xl bg-white/70 p-3" onSubmit={(e) => { e.preventDefault(); update((d) => renameStudent(d, chosen.id, name)); setEditing(null); }}>
          <p className="text-xs text-black/55">Roll {chosen.rollNo}</p>
          <input className="field" aria-label={`Name of roll ${chosen.rollNo}`} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-glass text-red-800" onClick={() => { if (confirm(`Remove ${chosen.name}? Their marks and meeting notes are deleted too.`)) { update((d) => removeStudent(d, chosen.id)); setEditing(null); } }}>Remove</button>
            <button type="button" className="btn btn-glass" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn-ink flex-1" disabled={!name.trim()}>Save</button>
          </div>
        </form>
      )}
    </div>
  );
}
