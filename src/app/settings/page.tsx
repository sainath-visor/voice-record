"use client";
import { Download } from "@/components/Download";
import { LEARN_AFTER, STANDARD_TOTALS, usualFor } from "@/lib/defaults";
import { RosterList } from "@/components/RosterList";
import { useRef, useState } from "react";
import { Orb } from "@/components/flow/Orb";
import { Brand } from "@/components/Brand";
import { Item } from "@/components/Item";
import { useServerAI } from "@/hooks/useServerAI";
import { useSpeech } from "@/hooks/useSpeech";
import { chooseLanguages, LANGUAGES } from "@/lib/languages";
import { similarity } from "@/lib/nlu/match";
import { splitNames } from "@/lib/nlu/names";
import { addClass, addSubject, sortClasses, toggleChoice } from "@/lib/classes";
import { useStore } from "@/lib/store";
import { numberByName } from "@/lib/rolls";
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
  const [way, setWay] = useState<"speak" | "school" | null>(null);
  const { ai } = useServerAI();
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
  const hiddenClasses = s.hiddenClasses ?? [];
  const hiddenSubjects = s.hiddenSubjects ?? [];
  const classChoices = sortClasses([...CLASSES, ...ownClasses, ...s.classes, ...data.students.map((x) => `${x.className}-${x.section}`)])
    .filter((c) => s.classes.includes(c) || !hiddenClasses.includes(c));
  const subjectChoices = [...new Set([...SUBJECTS, ...ownSubjects, ...s.subjects])].filter((c) => s.subjects.includes(c) || !hiddenSubjects.includes(c));

  /** Drops any half-finished adding, so names never carry over to another class. */
  function stopAdding() {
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

  function deleteClass(c: string) {
    const count = studentsIn(c);
    if (count && !confirm(`Delete ${c.replace("-", " ")} from this list? Its ${count} students and their records are kept. Add the class again to get it back.`)) return;
    set({ ownClasses: ownClasses.filter((x) => x !== c), hiddenClasses: [...hiddenClasses, c] });
  }
  const deleteSubject = (name: string) => set({ ownSubjects: ownSubjects.filter((x) => x !== name), hiddenSubjects: [...hiddenSubjects, name] });

  const spoken = s.languages ?? [s.language];
  function toggleLanguage(code: string) {
    // at least one language always stays picked
    if (spoken.includes(code) && spoken.length === 1) return;
    speech.stop();
    set(chooseLanguages(spoken.includes(code) ? spoken.filter((c) => c !== code) : [...spoken, code]));
  }

  async function importERP() {
    const asked = current;
    setStatus("Contacting the school system…");
    try {
      const res = await fetch(`/api/erp/roster?class=${current}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (shown.current !== asked) return;
      setPreview(json.students.map((x: { name: string }) => x.name));
      setStatus(`Received ${json.students.length} names from ${json.source}. Please check them.`);
    } catch (e) { if (shown.current === asked) setStatus(e instanceof Error ? e.message : "Could not reach the school system. Read the names aloud instead."); }
  }

  function confirmRoster() {
    const fresh = [...new Set((preview ?? []).map((n) => n.trim()).filter((n) => n && !already(n)))];
    update((d) => {
      const added = fresh.map((name, i) => ({ id: `S${className}${section}-${Date.now().toString(36)}-${i}`, name, className, section, rollNo: 0 }));
      return { ...d, students: numberByName([...d.students, ...added]) };
    });
    setStatus(`Added ${fresh.length} new student${fresh.length === 1 ? "" : "s"} to class ${currentName}.`);
    speech.stop();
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
        <Item title="Languages you speak" sub={spoken.map((c) => LANGUAGES.find((l) => l.code === c)?.label).join(", ")} right={<b>{spoken.length}</b>}>
          <p className="mb-2 text-xs text-black/55">Pick one or more.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Languages you speak">
            {LANGUAGES.map((l) => {
              const on = spoken.includes(l.code);
              return <button key={l.code} type="button" className={`chip ${on ? "chip-on" : ""}`} aria-pressed={on} onClick={() => toggleLanguage(l.code)}>{on && <span aria-hidden="true">✓&nbsp;</span>}{l.label}</button>;
            })}
          </div>
        </Item>
      </section>

      <section className="space-y-2">
        <h2 className="h2">Teaching</h2>
        <Item title="My classes" sub={s.classes.map((c) => c.replace("-", " ")).join(", ") || "None chosen"} right={<b>{s.classes.length}</b>}>
          <Choices choices={classChoices} chosen={s.classes} label={(c) => c.replace("-", " ")} onToggle={toggleClass}
            onRemove={deleteClass} />
          <AddClass onAdd={(number, section) => set({ hiddenClasses: hiddenClasses.filter((x) => x !== `${number}-${section}`), classes: addClass(s.classes, number, section), ...(CLASSES.includes(`${number}-${section}`) ? {} : { ownClasses: sortClasses([...ownClasses, `${number}-${section}`]) }) })} />
        </Item>
        <Item title="My subjects" sub={s.subjects.join(", ") || "None chosen"} right={<b>{s.subjects.length}</b>}>
          <Choices choices={subjectChoices} chosen={s.subjects} onToggle={toggleSubject}
            onRemove={deleteSubject} />
          <AddSubject onAdd={(typed) => {
            const subjects = addSubject(s.subjects, typed, [...SUBJECTS, ...ownSubjects]);
            set({ subjects, hiddenSubjects: hiddenSubjects.filter((x) => !subjects.includes(x)), ownSubjects: [...new Set([...ownSubjects, ...subjects.filter((x) => !SUBJECTS.includes(x))])] });
          }} />
        </Item>
        <Item title="Student lists" sub="See, add or correct students" right={<b>{data.students.filter((x) => s.classes.includes(`${x.className}-${x.section}`)).length}</b>}>
          {!current ? <p>Tick a class under My classes first.</p> : (
          <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Class list to show">
          {s.classes.map((c) => <button key={c} className={`chip ${c === current ? "chip-on" : ""}`} aria-pressed={c === current} onClick={() => { if (c !== current) { stopAdding(); setTarget(c); } }}>{c.replace("-", " ")} · {studentsIn(c)}</button>)}
        </div>
        {existing.length > 0 ? <RosterList key={current} students={existing} /> : <p className="text-black/55">No students in {currentName} yet.</p>}

        {!way && <button className="btn btn-ink w-full" onClick={() => { setStatus(""); setWay("speak"); }}>+ Add students to {currentName}</button>}
        {way && !preview && (
          <div className="space-y-3 border-t border-black/10 pt-3">
            <span className="label">Add students to {currentName}</span>
            <div className="flex gap-2" role="group" aria-label="How to add">
              {([["speak", "Speak"], ["school", "School system"]] as const).map(([value, label]) => <button key={value} className={`chip flex-1 !px-2 ${way === value ? "chip-on" : ""}`} aria-pressed={way === value} onClick={() => { speech.stop(); setStatus(""); setWay(value); }}>{label}</button>)}
            </div>
            {way === "school" ? (
              <>
                <p>Get the class list the school already has.</p>
                <button className="btn btn-ink w-full" onClick={importERP}>Import list (demo)</button>
              </>
            ) : (
              <>
                <p className="text-center text-sm text-stone-500">Read the names aloud. Pause or say “next” after each name.</p>
                <Orb size="small" live={speech.listening} busy={speech.busy} onClick={speech.toggle} />
                <p className="text-center text-sm font-medium">{speech.listening ? "Listening. Tap to stop." : "Tap and read the names"}</p>
                {speech.interim && <p className="text-center text-sm text-black/50">{speech.interim}</p>}
                {speech.error && <p className="note-warn">{speech.error}</p>}
                {(dictated || speech.error) && <label className="block"><span className="label">Names heard</span>
                  <textarea className="field min-h-24 py-3" value={dictated} onChange={(e) => setDictated(e.target.value)} /></label>}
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
        <p className="text-xs text-black/55">Roll numbers follow the alphabetical order of names. Changes are saved on this device only. They are not sent to the school office.</p>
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
        <Item title="Usual total marks" sub="Used when you do not say one">
          <ul className="space-y-1">{Object.keys(STANDARD_TOTALS).map((type) => { const u = usualFor(data.choices, type); return <li key={type} className="flex justify-between"><span>{type}{u.learnt && <span className="ml-2 text-xs text-black/55">Learnt from your tests</span>}</span><b>{u.value}</b></li>; })}</ul>
          <p className="mt-2 text-xs text-black/55">Save {LEARN_AFTER} tests of one kind with the same total and it becomes the usual. Learnt on this device only.</p>
        </Item>
        <Item title="Download" sub="All marks and feedback, for Excel"><Download /></Item>
        <Item title="Reset demo data" sub="Everything is saved only on this device">
          <p className="mb-2">This removes your changes and brings back the demo school.</p>
          <button className="btn w-full border border-red-300 bg-white/60 text-red-800" onClick={() => { if (confirm("Delete all changes on this device and restore the demo school?")) { speech.stop(); reset(); } }}>Reset now</button>
        </Item>
      </section>
    </div>
  );
}
