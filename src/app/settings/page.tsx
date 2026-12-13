"use client";
import { Backup } from "@/components/Backup";
import { RosterList } from "@/components/RosterList";
import { useRef, useState } from "react";
import { Orb } from "@/components/flow/Orb";
import { Brand } from "@/components/Brand";
import { Item } from "@/components/Item";
import { useServerAI } from "@/hooks/useServerAI";
import { useSpeech } from "@/hooks/useSpeech";
import { LANGUAGES } from "@/lib/languages";
import { similarity } from "@/lib/nlu/match";
import { splitNames } from "@/lib/nlu/names";
import { addClass, addSubject, sortClasses, toggleChoice } from "@/lib/classes";
import { useStore } from "@/lib/store";
import { displayName, GENDERS } from "@/lib/teacher";
import { AddClass, AddSubject } from "@/components/AddFields";
import { Choices } from "@/components/Choices";

const CLASSES = ["7-A", "7-B", "8-A", "8-B", "9-A", "9-B"];
const SUBJECTS = ["Mathematics", "Science", "English", "Hindi", "Social Science"];

export default function SettingsPage() {
  const { data, update, reset } = useStore();
  const s = data.settings;
  const set = (patch: Partial<typeof s>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const [target, setTarget] = useState("");
  const [dictated, setDictated] = useState("");
  const [preview, setPreview] = useState<string[] | null>(null);
  const [status, setStatus] = useState("");
  const schoolRolls = useRef(new Map<string, number>());
  const [way, setWay] = useState<"type" | "speak" | "school" | null>(null);
  const { server, ai } = useServerAI();
  const gemini = s.voice === "gemini";
  const engine = server?.sttProvider === "deepgram" ? "Deepgram" : server?.sttProvider === "whisper" ? "Whisper" : "Gemini";
  const current = s.classes.includes(target) ? target : s.classes[0] ?? "";
  const currentName = current.replace("-", " ");
  const [className, section] = current.split("-");
  const shown = useRef(current);
  shown.current = current;
  const existing = data.students.filter((x) => x.className === className && x.section === section);
  const speech = useSpeech(s.language, (text) => setDictated((t) => (t ? `${t}\n${text}` : text)), ai);
  const already = (name: string) => existing.some((e) => e.name.toLowerCase() === name.toLowerCase());
  const lookalike = (name: string) => existing.find((e) => !already(name) && similarity(e.name, name) >= 0.9);

  const studentsIn = (key: string) => data.students.filter((x) => `${x.className}-${x.section}` === key).length;
  const ownClasses = s.ownClasses ?? [];
  const ownSubjects = s.ownSubjects ?? [];
  const classChoices = sortClasses([...CLASSES, ...ownClasses, ...s.classes, ...data.students.map((x) => `${x.className}-${x.section}`)]);
  const subjectChoices = [...new Set([...SUBJECTS, ...ownSubjects, ...s.subjects])];

  /** Drops any half-finished adding, so names never carry over to another class. */
  function stopAdding() {
    schoolRolls.current.clear();
    speech.stop(); setWay(null); setPreview(null); setDictated(""); setStatus("");
  }
  function toggleClass(c: string) {
    if (c === current) stopAdding();
    const next = toggleChoice(s.classes, ownClasses, c, CLASSES);
    set({ classes: sortClasses(next.mine), ownClasses: next.own });
  }
  function toggleSubject(name: string) {
    const next = toggleChoice(s.subjects, ownSubjects, name, SUBJECTS);
    set({ subjects: next.mine, ownSubjects: next.own });
  }

  async function importERP() {
    const asked = current;
    setStatus("Contacting the school system…");
    try {
      const res = await fetch(`/api/erp/roster?class=${current}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (shown.current !== asked) return;
      schoolRolls.current = new Map(json.students.map((x: { name: string; rollNo: number }) => [x.name, x.rollNo]));
      setPreview(json.students.map((x: { name: string }) => x.name));
      setStatus(`Received ${json.students.length} names from ${json.source}. Please check them.`);
    } catch (e) { if (shown.current === asked) setStatus(e instanceof Error ? e.message : "Could not reach the school system. Type or read the names instead."); }
  }

  function confirmRoster() {
    const fresh = [...new Set((preview ?? []).map((n) => n.trim()).filter((n) => n && !already(n)))];
    update((d) => {
      const taken = new Set(existing.map((e) => e.rollNo));
      let last = Math.max(0, ...taken);
      const added = fresh.map((name, i) => {
        // the school's own roll number when it is free, otherwise the next one
        const school = schoolRolls.current.get(name);
        const rollNo = school && !taken.has(school) ? school : last + 1;
        taken.add(rollNo);
        last = Math.max(last, rollNo);
        return { id: `S${className}${section}-${Date.now().toString(36)}-${i}-${rollNo}`, name, className, section, rollNo };
      });
      return { ...d, students: [...d.students, ...added] };
    });
    setStatus(`Added ${fresh.length} new student${fresh.length === 1 ? "" : "s"} to class ${currentName}.`);
    speech.stop();
    schoolRolls.current.clear();
    setWay(null);
    setPreview(null);
    setDictated("");
  }

  return (
    <div className="space-y-4">
      <Brand />
      <h1 className="h1">Settings</h1>

      <section className="space-y-2">
        <h2 className="h2">You</h2>
        <Item title="Your name" sub={`Shown as ${displayName(s)}`}>
          <label className="block"><span className="label">Name</span>
            <input className="field" value={s.teacher} placeholder="Your name only" onChange={(e) => set({ teacher: e.target.value })} /></label>
          <span className="label mt-3">Gender</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Gender">
            {GENDERS.map(([id, label, title]) => <button key={label} className={`chip ${s.gender === id ? "chip-on" : ""}`} aria-pressed={s.gender === id} onClick={() => set({ gender: id })}>{label}{title && ` (${title})`}</button>)}
          </div>
        </Item>
        <Item title="Language you speak" sub={LANGUAGES.find((l) => l.code === s.language)?.label}>
          <select className="field" aria-label="Language you speak" value={s.language} onChange={(e) => set({ language: e.target.value })}>{LANGUAGES.map((l) => <option key={l.code} value={l.code} disabled={!l.ready}>{l.label}</option>)}</select>
        </Item>
        <Item title="Voice input" sub={!gemini ? "Built-in voice-to-text" : server && !server.ai ? "Switched off on the server, so built-in is used" : `${engine} API`} right={<b>{ai ? "API" : "Built-in"}</b>}>
          <div className="flex gap-2" role="group" aria-label="Voice input">
            {([["gemini", `${engine} API`], ["builtin", "Built-in"]] as const).map(([value, label]) => <button key={value} className={`chip flex-1 ${gemini === (value === "gemini") ? "chip-on" : ""}`} aria-pressed={gemini === (value === "gemini")} onClick={() => { speech.stop(); set({ voice: value }); }}>{label}</button>)}
          </div>
          <p className="mt-2 text-sm">{gemini && server && !server.ai
            ? "The API is switched off on the server, so nothing is sent to it."
            : gemini
            ? `Your recording, the words and the class names are sent to ${engine} to be written down and sorted.`
            : "Your browser writes down the words. Voca sends nothing to an AI service. Some browsers, such as Chrome, use their own online service for this."}</p>
          {s.demo && <p className="note-warn mt-2">Demo mode is on, so sample words play instead of the mic. Turn it off below to use your voice.</p>}
        </Item>
      </section>

      <section className="space-y-2">
        <h2 className="h2">Teaching</h2>
        <Item title="My classes" sub={s.classes.map((c) => c.replace("-", " ")).join(", ") || "None chosen"} right={<b>{s.classes.length}</b>}>
          <Choices choices={classChoices} chosen={s.classes} label={(c) => c.replace("-", " ")} onToggle={toggleClass}
            removable={(c) => ownClasses.includes(c) && !studentsIn(c)} onRemove={(c) => set({ ownClasses: ownClasses.filter((x) => x !== c) })} />
          <AddClass onAdd={(number, section) => set({ classes: addClass(s.classes, number, section), ...(CLASSES.includes(`${number}-${section}`) ? {} : { ownClasses: sortClasses([...ownClasses, `${number}-${section}`]) }) })} />
        </Item>
        <Item title="My subjects" sub={s.subjects.join(", ") || "None chosen"} right={<b>{s.subjects.length}</b>}>
          <Choices choices={subjectChoices} chosen={s.subjects} onToggle={toggleSubject}
            removable={(c) => ownSubjects.includes(c)} onRemove={(c) => set({ ownSubjects: ownSubjects.filter((x) => x !== c) })} />
          <AddSubject onAdd={(typed) => {
            const subjects = addSubject(s.subjects, typed, [...SUBJECTS, ...ownSubjects]);
            set({ subjects, ownSubjects: [...new Set([...ownSubjects, ...subjects.filter((x) => !SUBJECTS.includes(x))])] });
          }} />
        </Item>
        <Item title="Student lists" sub="See, add or correct students" right={<b>{data.students.filter((x) => s.classes.includes(`${x.className}-${x.section}`)).length}</b>}>
          {!current ? <p>Tick a class under My classes first.</p> : (
          <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Class list to show">
          {s.classes.map((c) => <button key={c} className={`chip ${c === current ? "chip-on" : ""}`} aria-pressed={c === current} onClick={() => { if (c !== current) { stopAdding(); setTarget(c); } }}>{c.replace("-", " ")} · {studentsIn(c)}</button>)}
        </div>
        {existing.length > 0 ? <RosterList key={current} students={existing} /> : <p className="text-black/55">No students in {currentName} yet.</p>}

        {!way && <button className="btn btn-ink w-full" onClick={() => { setStatus(""); setWay("type"); }}>+ Add students to {currentName}</button>}
        {way && !preview && (
          <div className="space-y-3 border-t border-black/10 pt-3">
            <span className="label">Add students to {currentName}</span>
            <div className="flex gap-2" role="group" aria-label="How to add">
              {([["type", "Type"], ["speak", "Speak"], ["school", "School system"]] as const).map(([value, label]) => <button key={value} className={`chip flex-1 !px-2 ${way === value ? "chip-on" : ""}`} aria-pressed={way === value} onClick={() => { speech.stop(); setStatus(""); setWay(value); }}>{label}</button>)}
            </div>
            {way === "school" ? (
              <>
                <p>Get the class list the school already has.</p>
                <button className="btn btn-ink w-full" onClick={importERP}>Import list (demo)</button>
              </>
            ) : (
              <>
                {way === "speak" && (
                  <>
                    <p className="text-center text-sm text-stone-500">Read the names aloud. Pause or say “next” after each name.</p>
                    <Orb size="small" live={speech.listening} busy={speech.busy} onClick={speech.toggle} />
                    <p className="text-center text-sm font-medium">{speech.listening ? "Listening. Tap to stop." : "Tap and read the names"}</p>
                    {speech.interim && <p className="text-center text-sm text-black/50">{speech.interim}</p>}
                    {speech.error && <p className="note-warn">{speech.error}</p>}
                  </>
                )}
                <label className="block"><span className="label">{way === "speak" ? "Names heard" : "One name per line"}</span>
                  <textarea className="field min-h-24 py-3" value={dictated} onChange={(e) => setDictated(e.target.value)} placeholder={"Rahul Sharma\nPriya Nair"} /></label>
                <button className="btn btn-ink w-full" disabled={!splitNames(dictated).length} onClick={() => { speech.stop(); setPreview(splitNames(dictated)); setStatus("Please check each spelling."); }}>Check names →</button>
              </>
            )}
            <button className="btn btn-glass w-full" onClick={stopAdding}>Cancel</button>
          </div>
        )}

        {status && <p className="note-warn" role="status">{status}</p>}
        {preview && (
          <div className="space-y-2">
            {preview.map((name, i) => (
              <div key={i}>
                <div className="flex gap-2">
                  <input className="field" aria-label={`Name ${i + 1}`} value={name} onChange={(e) => setPreview(preview.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button className="min-w-11 text-stone-400" aria-label={`Remove ${name}`} onClick={() => setPreview(preview.filter((_, j) => j !== i))}>✕</button>
                </div>
                {already(name) && <p className="text-xs text-stone-500">Already on the list. Will not be added again.</p>}
                {lookalike(name) && <p className="text-xs text-amber-900">Sounds like {lookalike(name)!.name}. Remove this if it is the same child.</p>}
              </div>
            ))}
            <div className="flex gap-2">
              <button className="btn flex-1 btn-glass" onClick={() => { setPreview(null); setStatus(""); }}>Back</button>
              <button className="btn btn-ink flex-1" onClick={confirmRoster}>Add to class</button>
            </div>
          </div>
        )}
        <p className="text-xs text-black/55">Changes are saved on this device only. They are not sent to the school office.</p>
          </div>
          )}
        </Item>
      </section>

      <section className="space-y-2">
        <h2 className="h2">App data</h2>
        <Item title="Demo mode" sub={s.demo ? "On: sample words play instead of the mic" : "Off: your voice is used"} right={<b>{s.demo ? "On" : "Off"}</b>}>
          <div className="flex gap-2" role="group" aria-label="Demo mode">
            {([[true, "On (sample words)"], [false, "Off (use my voice)"]] as const).map(([value, label]) => <button key={label} className={`chip flex-1 ${s.demo === value ? "chip-on" : ""}`} aria-pressed={s.demo === value} onClick={() => set({ demo: value, demoChosen: true })}>{label}</button>)}
          </div>
        </Item>
        {data.drafts.length > 0 && (
          <Item title="Drafts" sub="Unfinished notes kept on this device" right={<b>{data.drafts.length}</b>}>
            <button className="btn w-full border border-red-300 bg-white/60 text-red-800" onClick={() => { if (confirm(`Delete all ${data.drafts.length} drafts? Saved records stay.`)) update((d) => ({ ...d, drafts: [] })); }}>Clear all drafts</button>
          </Item>
        )}
        <Item title="Backup and export" sub="Keep a copy of your records"><Backup /></Item>
        <Item title="Reset demo data" sub="Everything is saved only on this device">
          <p className="mb-2">This removes your changes and brings back the demo school.</p>
          <button className="btn w-full border border-red-300 bg-white/60 text-red-800" onClick={() => { if (confirm("Delete all changes on this device and restore the demo school?")) { speech.stop(); reset(); } }}>Reset now</button>
        </Item>
      </section>
    </div>
  );
}
