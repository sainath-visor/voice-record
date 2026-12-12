"use client";
import { useState } from "react";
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
      <div className="flex flex-wrap gap-1.5">{students.map((s) => <button type="button" key={s.id} className={`chip !min-h-9 !text-xs ${s.id === editing ? "chip-on" : ""}`} onClick={() => { setEditing(s.id); setName(s.name); }}>{s.name}</button>)}</div>
      {chosen && (
        <form className="space-y-2 rounded-2xl bg-white/70 p-3" onSubmit={(e) => { e.preventDefault(); update((d) => renameStudent(d, chosen.id, name)); setEditing(null); }}>
          <input className="field" aria-label="Student name" value={name} onChange={(e) => setName(e.target.value)} />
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
