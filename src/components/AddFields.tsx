"use client";
import { useState } from "react";

export function AddClass({ onAdd }: { onAdd: (number: string, section: string) => void }) {
  const [number, setNumber] = useState("10");
  const [section, setSection] = useState("A");
  return (
    <form className="mt-4 flex items-end gap-2 border-t border-black/10 pt-3" onSubmit={(e) => { e.preventDefault(); onAdd(number, section); }}>
      <label className="flex-1"><span className="label">New class</span>
        <select className="field" value={number} onChange={(e) => setNumber(e.target.value)}>{Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n) => <option key={n}>{n}</option>)}</select></label>
      <label className="flex-1"><span className="label">Section</span>
        <select className="field" value={section} onChange={(e) => setSection(e.target.value)}>{["A", "B", "C", "D", "E", "F"].map((n) => <option key={n}>{n}</option>)}</select></label>
      <button className="btn btn-ink">Add</button>
    </form>
  );
}

export function AddSubject({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form className="mt-4 flex items-end gap-2 border-t border-black/10 pt-3" onSubmit={(e) => { e.preventDefault(); onAdd(name); setName(""); }}>
      <label className="flex-1"><span className="label">New subject</span>
        <input className="field" value={name} maxLength={40} placeholder="Sanskrit" onChange={(e) => setName(e.target.value)} /></label>
      <button className="btn btn-ink" disabled={!name.trim()}>Add</button>
    </form>
  );
}
