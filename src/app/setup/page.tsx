"use client";
import Link from "next/link";
import { useState } from "react";
import { BigMic } from "@/components/Mic";
import { useSpeech } from "@/hooks/useSpeech";
import { LANGUAGES } from "@/lib/languages";
import { similarity } from "@/lib/nlu/match";
import { splitNames } from "@/lib/nlu/names";
import { useStore } from "@/lib/store";

const CLASSES = ["7-A", "7-B", "8-A", "8-B", "9-A", "9-B"];
const SUBJECTS = ["Mathematics", "Science", "English", "Hindi", "Social Science"];

export default function SetupPage() {
  const { data, update } = useStore();
  const s = data.settings;
  const set = (patch: Partial<typeof s>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v].sort());

  const [target, setTarget] = useState("");
  const [dictated, setDictated] = useState("");
  const [preview, setPreview] = useState<string[] | null>(null);
  const [status, setStatus] = useState("");
  const current = target || s.classes[0] || "8-A";
  const [className, section] = current.split("-");
  const existing = data.students.filter((x) => x.className === className && x.section === section);
  const speech = useSpeech(s.language, (text) => setDictated((t) => (t ? `${t}\n${text}` : text)), false);
  const already = (name: string) => existing.some((e) => e.name.toLowerCase() === name.toLowerCase());
  const lookalike = (name: string) => existing.find((e) => !already(name) && similarity(e.name, name) >= 0.9);

  async function importERP() {
    setStatus("Contacting the school ERP…");
    try {
      const res = await fetch(`/api/erp/roster?class=${current}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPreview(json.students.map((x: { name: string }) => x.name));
      setStatus(`Received ${json.students.length} names from ${json.source}. Please check them.`);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not reach the ERP. Read the names aloud instead."); }
  }

  function confirmRoster() {
    const fresh = [...new Set((preview ?? []).map((n) => n.trim()).filter((n) => n && !already(n)))];
    update((d) => {
      let roll = Math.max(0, ...existing.map((e) => e.rollNo));
      return { ...d, students: [...d.students, ...fresh.map((name) => ({ id: `S${className}${section}-${Date.now().toString(36)}-${++roll}`, name, className, section, rollNo: roll }))] };
    });
    setStatus(`Added ${fresh.length} new student${fresh.length === 1 ? "" : "s"} to class ${current.replace("-", " ")}.`);
    setPreview(null);
    setDictated("");
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">Set up your classes</h1>

      <section className="card space-y-3">
        <h2 className="h2">1. About you</h2>
        <label className="block"><span className="label">Your name</span><input className="field" value={s.teacher} onChange={(e) => set({ teacher: e.target.value })} /></label>
        <label className="block"><span className="label">Language you will speak</span>
          <select className="field" value={s.language} onChange={(e) => set({ language: e.target.value })}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">2. Classes and subjects you teach</h2>
        <div className="flex flex-wrap gap-2">{CLASSES.map((c) => <button key={c} className={`chip ${s.classes.includes(c) ? "chip-on" : ""}`} aria-pressed={s.classes.includes(c)} onClick={() => set({ classes: toggle(s.classes, c) })}>{c.replace("-", " ")}</button>)}</div>
        <div className="flex flex-wrap gap-2">{SUBJECTS.map((c) => <button key={c} className={`chip ${s.subjects.includes(c) ? "chip-on" : ""}`} aria-pressed={s.subjects.includes(c)} onClick={() => set({ subjects: toggle(s.subjects, c) })}>{c}</button>)}</div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">3. Student lists</h2>
        <div className="flex flex-wrap gap-2">
          {s.classes.map((c) => {
            const count = data.students.filter((x) => `${x.className}-${x.section}` === c).length;
            return <button key={c} className={`chip ${c === current ? "chip-on" : ""}`} onClick={() => { speech.stop(); setTarget(c); setPreview(null); setDictated(""); setStatus(""); }}>{c.replace("-", " ")} · {count || "empty"}</button>;
          })}
        </div>
        {existing.length > 0 && <p className="text-sm text-slate-600">{existing.map((e) => e.name).join(", ")}</p>}

        {!preview && (
          <>
            <button className="btn btn-soft w-full" onClick={importERP}>🏫 Import from school ERP (demo)</button>
            <p className="text-center text-sm text-slate-500">or read the names aloud. Pause or say “next” after each name.</p>
            <BigMic speech={speech} label="Read student names" />
            <label className="block"><span className="label">Heard or pasted names</span>
              <textarea className="field min-h-24 py-3" value={dictated} onChange={(e) => setDictated(e.target.value)} placeholder={"Rahul Sharma\nPriya Nair"} /></label>
            <button className="btn btn-primary w-full" disabled={!splitNames(dictated).length} onClick={() => { speech.stop(); setPreview(splitNames(dictated)); setStatus("Please check each spelling."); }}>Check names →</button>
          </>
        )}

        {status && <p className="note-warn" role="status">{status}</p>}
        {preview && (
          <div className="space-y-2">
            {preview.map((name, i) => (
              <div key={i}>
                <div className="flex gap-2">
                  <input className="field" aria-label={`Name ${i + 1}`} value={name} onChange={(e) => setPreview(preview.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button className="min-w-11 text-slate-400" aria-label={`Remove ${name}`} onClick={() => setPreview(preview.filter((_, j) => j !== i))}>✕</button>
                </div>
                {already(name) && <p className="text-xs text-slate-500">Already on the list. Will not be added again.</p>}
                {lookalike(name) && <p className="text-xs text-amber-800">Sounds like {lookalike(name)!.name}. Remove this if it is the same child.</p>}
              </div>
            ))}
            <div className="flex gap-2">
              <button className="btn flex-1 border border-slate-300" onClick={() => setPreview(null)}>Back</button>
              <button className="btn btn-primary flex-1" onClick={confirmRoster}>Confirm roster</button>
            </div>
          </div>
        )}
      </section>

      <Link href="/" className={`btn btn-primary w-full ${!s.classes.length || !s.subjects.length ? "pointer-events-none opacity-40" : ""}`} onClick={() => set({ setupDone: true })}>Finish setup</Link>
    </div>
  );
}
