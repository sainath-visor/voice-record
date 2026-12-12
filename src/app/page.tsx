"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Brand } from "@/components/Brand";
import { Orb } from "@/components/flow/Orb";
import { Icon } from "@/components/Icon";
import { Item } from "@/components/Item";
import { DemoPicker } from "@/components/session/DemoPicker";
import { NoteScreen } from "@/components/session/NoteScreen";
import { TestItem } from "@/components/TestItem";
import { useDemo } from "@/hooks/useDemo";
import { useSpeech } from "@/hooks/useSpeech";
import { ACTIVITIES } from "@/lib/activities";
import { DEMO_FLOWS, demoRounds } from "@/lib/demo";
import { needsAttention } from "@/lib/insights";
import { rosterFor } from "@/lib/nlu";
import { describeChanges } from "@/lib/nlu/changes";
import { draftRoster, newDraft, organise, sourceText } from "@/lib/nlu/dialog";
import { reconcile } from "@/lib/nlu/reconcile";
import { useStore } from "@/lib/store";
import { displayName } from "@/lib/teacher";
import type { Draft, Speaker } from "@/lib/types";

/** Home starts a note. Everything after that happens on one note screen. */
export default function Home() {
  const { data, update } = useStore();
  const [activeId, setActiveId] = useState<string | null>(null);
  const draft = data.drafts.find((d) => d.id === activeId) ?? null;
  // every change to the open note is saved straight into its draft
  const edit = (change: (d: Draft) => Draft) => update((all) => ({ ...all, drafts: all.drafts.map((d) => (d.id === activeId ? { ...change(d), updatedAt: new Date().toISOString() } : d)) }));
  const [ai, setAi] = useState<boolean | null>(null);
  const [extract, setExtract] = useState(false);
  const [open, setOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [updates, setUpdates] = useState<string[] | null>(null);
  const [saved, setSaved] = useState<{ message: string; ids: string[]; waiting: { id: string; count: number } | null } | null>(null);
  const [speaker, setSpeaker] = useState<Speaker>("Teacher");
  /** demo mode: which list of examples is being shown */
  const [picking, setPicking] = useState<Draft["kind"] | null>(null);
  const saving = useRef(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => { fetch("/api/status").then((r) => r.json()).then((s) => { setAi(s.ai); setExtract(Boolean(s.extract)); }).catch(() => setAi(false)); }, []);

  // one handler for both voices: the real mic and the demo player
  const addWords = (text: string, who?: Speaker) => edit((d) => {
    if (d.kind === "meeting") {
      const from = who ?? speaker;
      const last = d.turns[d.turns.length - 1];
      return { ...d, turns: last?.speaker === from && !who ? [...d.turns.slice(0, -1), { speaker: from, text: `${last.text} ${text}` }] : [...d.turns, { speaker: from, text }] };
    }
    return { ...d, transcript: d.transcript ? `${d.transcript.trimEnd()}${/[.!?।]$/.test(d.transcript.trim()) ? "" : "."} ${text}` : text };
  });

  const demoOn = data.settings.demo;
  const mic = useSpeech(data.settings.language, (text) => addWords(text), Boolean(ai));
  const demo = useDemo(addWords);
  const demoNote = demoOn && Boolean(draft?.demoFlow);
  const speech = demoNote ? demo : mic;
  // a note added just now is not "active" until the next render, so its demo starts from here
  const [starting, setStarting] = useState(false);
  useEffect(() => { if (starting && draft) { setStarting(false); playDemo(draft); } }, [starting, draft?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Plays the rest of a paused stretch, or the next one. Returns false when none are left. */
  function playDemo(d: Draft): boolean {
    if (!demo.pending()) {
      const flow = DEMO_FLOWS.find((f) => f.id === d.demoFlow)!;
      const lines = demoRounds(flow)[d.demoRound];
      if (!lines) return false;
      demo.load(lines, d.demoRound === 0 ? flow.interruption : undefined);
      edit((x) => ({ ...x, demoRound: x.demoRound + 1 }));
    }
    demo.start();
    return true;
  }

  /** In demo mode the teacher first picks an example; otherwise recording starts at once. */
  function choose(kind: Draft["kind"]) {
    if (demoOn) setPicking(kind);
    else begin(kind);
  }

  function reset() {
    setNotice("");
    setUpdates(null);
    setSaved(null);
    setSpeaker("Teacher");
    saving.current = false;
  }

  function begin(kind: Draft["kind"], demoFlow?: string, replacing?: string) {
    reset();
    demo.cancel();
    const fresh: Draft = { ...newDraft(kind), demoFlow };
    update((all) => ({ ...all, drafts: [...all.drafts.filter((d) => d.id !== replacing), fresh] }));
    setActiveId(fresh.id);
    setOpen(true);
    if (demoFlow) setStarting(true);
    else if (mic.mode === "none") setNotice("Voice does not work in this browser. Open Voca in Chrome, or turn on Demo mode in Settings.");
    else mic.start();
  }

  function pickFlow(id: string) {
    const kind = DEMO_FLOWS.find((f) => f.id === id)!.kind;
    // "Change" during a demo recording swaps that sample note for another
    const replacing = open && draft?.demoFlow ? draft.id : undefined;
    setPicking(null);
    begin(kind, id, replacing);
  }

  /** leaves demo mode for good and starts listening, inside the same tap so the browser allows the mic */
  function ownVoice() {
    const kind = picking!;
    const replacing = open && draft?.demoFlow ? draft.id : undefined;
    setPicking(null);
    update((all) => ({ ...all, settings: { ...all.settings, demo: false } }));
    begin(kind, undefined, replacing);
  }

  function reopen(id: string) {
    reset();
    demo.cancel();
    setActiveId(id);
    setOpen(true);
  }

  function resume() {
    if (!draft) return;
    setNotice("");
    if (demoNote) {
      const flow = DEMO_FLOWS.find((f) => f.id === draft.demoFlow)!;
      if (!demo.pending() && !demoRounds(flow)[draft.demoRound]) {
        setNotice("All the sample lines for this example have played. Turn off Demo mode in Settings to talk in your own voice.");
        return;
      }
    }
    setUpdates(null);
    if (draft.stage === "review") edit((d) => ({ ...d, stage: "record" }));
    if (demoNote) playDemo(draft);
    else mic.start();
  }

  // "Done" waits for the last words to arrive before organising them
  function done() {
    setFinishing(true);
    if (demoNote) demo.flush();
    else mic.stop();
  }
  useEffect(() => {
    if (!finishing || speech.listening || speech.busy) return;
    setFinishing(false);
    finish();
  }, [finishing, speech.listening, speech.busy]); // eslint-disable-line react-hooks/exhaustive-deps

  async function finish() {
    if (!draft || !sourceText(draft)) { setNotice("Nothing is recorded yet. Tap the mic and try again."); return; }
    let result = organise(draft, data);
    if (extract && !demoNote) {
      // richer reading when a key is set; the built-in result stays if it fails
      setFinishing(true);
      try {
        const res = await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(35000),
          body: JSON.stringify({ transcript: sourceText(draft), activity: result.activity, names: rosterFor(data.students, result.context).map((s) => s.name), subjects: data.settings.subjects }) });
        if (!res.ok) throw new Error();
        const read = await res.json();
        // after "Continue transcript" the teacher may have edited, so nothing is replaced
        if (draft.organised) { /* keep the built-in result */ }
        else if (draft.kind === "meeting") result = { ...result, meeting: { ...result.meeting, ...read.meeting, home: read.meeting.home?.length ? read.meeting.home : result.meeting.home }, engine: "ai" };
        else if (read.heard.length) result = reconcile(result, read, draftRoster({ ...result, context: { ...read.context, ...result.context } }, data));
      } catch { setNotice("The online check did not respond. Your summary was still made, so please look it over."); }
      setFinishing(false);
    }
    // after "Continue transcript", say what the new words changed
    setUpdates(draft.organised ? describeChanges(draft, result, data) : null);
    setNotice("");
    edit(() => ({ ...result, stage: "review" }));
  }

  function save() {
    if (!draft) return;
    const activity = ACTIVITIES[draft.activity];
    if (saving.current || activity.blockers(draft).length) return;
    saving.current = true; // a spoken "save" and a tap must not both write
    const clean = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);
    const tidy: Draft = { ...draft, context: { ...draft.context, title: draft.context.title?.trim() },
      rows: draft.rows.map((r) => ({ ...r, strengths: clean(r.strengths), improvements: clean(r.improvements), observations: clean(r.observations) })),
      meeting: Object.fromEntries(Object.entries(draft.meeting).map(([k, v]) => [k, clean(v)])) as unknown as Draft["meeting"] };
    const result = activity.save(data, tidy, new Date().toLocaleDateString("en-CA"));
    // cards that could not be saved safely stay behind as this draft
    const left = result.remaining;
    update(() => ({ ...result.data, drafts: left ? result.data.drafts.map((d) => (d.id === draft.id ? left : d)) : result.data.drafts.filter((d) => d.id !== draft.id) }));
    setOpen(false);
    leaveHistory();
    setSaved({ message: result.message, ids: result.studentIds, waiting: left ? { id: left.id, count: left.rows.length } : null });
    window.scrollTo(0, 0);
  }

  function close(fromBack = false) {
    // leaving keeps the note as a draft; a note with nothing in it is not worth keeping
    if (demoNote) demo.flush();
    else mic.cancel();
    const leaving = activeId;
    update((all) => ({ ...all, drafts: all.drafts.filter((d) => d.id !== leaving || sourceText(d)) }));
    setOpen(false);
    setFinishing(false);
    if (fromBack !== true) leaveHistory();
  }

  const closer = useRef(close);
  closer.current = close;
  useEffect(() => {
    if (!open) return;
    if (!window.history.state?.vocaNote) window.history.pushState({ ...window.history.state, vocaNote: true }, "");
    const back = () => closer.current(true);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, [open]);
  /** drop the extra history entry when the note is closed from the screen itself */
  const leaveHistory = () => { if (window.history.state?.vocaNote) window.history.back(); };

  const picker = picking && <DemoPicker kind={picking} onPick={pickFlow} onOwnVoice={ownVoice} onClose={() => setPicking(null)} />;

  if (open && draft) return <><NoteScreen draft={draft} edit={edit} ai={Boolean(ai)} speech={speech} speaker={speaker}
    setSpeaker={setSpeaker} demo={demoNote ? { flowId: draft.demoFlow!, onChange: () => { demo.stop(); setPicking(draft.kind); } } : undefined} finishing={finishing} notice={notice} updates={updates} onType={(text) => addWords(text)} onDone={done} onResume={resume} onClose={close} onSave={save} />{picker}</>;

  if (saved) return (
    <div className="space-y-4 text-center">
      <span className="mx-auto mt-6 grid h-20 w-20 place-items-center rounded-full bg-lime shadow-xl"><Icon name="check" className="h-10 w-10" /></span>
      <h1 className="h1">Saved</h1>
      <p className="text-sm text-black/65">{saved.message} The transcript is saved with it.</p>
      <ul className="space-y-2 text-left">
        {saved.ids.map((id) => { const s = data.students.find((x) => x.id === id)!; return <li key={id}><Item href={`/students/${id}`} lead={<Avatar name={s.name} size="h-9 w-9 text-xs" />} title={s.name} /></li>; })}
      </ul>
      {saved.waiting && (
        <button type="button" onClick={() => reopen(saved.waiting!.id)} className="item w-full !border-amber-400 px-4 py-3 text-left">
          <span className="block text-sm font-semibold">{saved.waiting.count} card{saved.waiting.count > 1 ? "s are" : " is"} still in your draft</span>
          <span className="block text-xs text-black/55">Finish now, or later from Home.</span>
        </button>
      )}
      <button className="btn btn-ink w-full" onClick={() => setSaved(null)}>Done</button>
    </div>
  );

  const drafts = data.drafts.filter((d) => sourceText(d)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const draftTitle = (d: Draft) => {
    const names = d.rows.length ? d.rows.map((r) => data.students.find((s) => s.id === r.match.studentId)?.name.split(" ")[0] ?? r.spokenName).filter(Boolean) : [];
    const what = d.kind === "meeting" ? "Parent meeting" : "Class update";
    return names.length ? `${what} · ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}` : `${what} · ${sourceText(d).slice(0, 32)}…`;
  };
  const attention = needsAttention(data, data.students.filter((s) => data.settings.classes.includes(`${s.className}-${s.section}`)));
  const latest = [...data.assessments].sort((a, b) => b.date.localeCompare(a.date)).filter((a) => data.settings.classes.includes(`${a.className}-${a.section}`)).slice(0, 3);

  return (
    <div className="space-y-5">
      {picker}
      <Brand />
      <div className="text-center">
        <p className="text-sm text-black/60">Namaste, {displayName(data.settings)}</p>
        <h1 className="h1 mt-1">Record a class update</h1>
      </div>
      <Orb live={false} busy={ai === null} onClick={() => choose("class")} />
      <div className="text-center">
        <p className="font-semibold">Tap to start talking</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-black/60">Say test marks and notes about your students, in English or Hindi.</p>
      </div>
      <button type="button" onClick={() => choose("meeting")} disabled={ai === null} className="item flex w-full items-center gap-3 p-3 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl rounded-br-md bg-ink text-white"><Icon name="people" /></span>
        <span className="flex-1"><span className="block font-semibold">Start a parent meeting</span><span className="text-xs text-black/55">Records you and the parent as you talk</span></span>
        <Icon name="arrow" className="h-4 w-4" />
      </button>

      {drafts.length > 0 && (
        <section className="space-y-2">
          <h2 className="h2">Drafts ({drafts.length})</h2>
          {drafts.slice(0, showAll ? undefined : 3).map((d) => (
            <div key={d.id} className="flex items-stretch gap-1.5">
            <button type="button" onClick={() => reopen(d.id)} className="item flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{draftTitle(d)}</span>
                <span className="block text-xs text-black/55">{d.stage === "review" ? "Summary ready to check" : "Recording paused"} · {new Date(d.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></span>
              <Icon name="arrow" className="h-4 w-4 shrink-0 text-black/40" />
            </button>
            <button type="button" className="item grid w-11 shrink-0 place-items-center" aria-label={`Delete draft ${draftTitle(d)}`}
              onClick={() => { if (confirm("Delete this draft? Saved records stay.")) update((all) => ({ ...all, drafts: all.drafts.filter((x) => x.id !== d.id) })); }}><Icon name="close" className="h-4 w-4 text-black/50" /></button>
            </div>
          ))}
          {drafts.length > 3 && <button type="button" className="min-h-9 text-sm font-medium underline" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${drafts.length}`}</button>}
        </section>
      )}

      {attention.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between"><h2 className="h2">Need help</h2><Link href="/students?view=help&class=all" className="inline-flex min-h-10 items-center text-sm font-medium underline">See all {attention.length}</Link></div>
          {attention.slice(0, 3).map(({ student, reasons }) => (
            <Item key={student.id} href={`/students/${student.id}`} lead={<Avatar name={student.name} size="h-9 w-9 text-xs" />} title={student.name}
              sub={`Class ${student.className} ${student.section} · low marks in ${reasons.length} subject${reasons.length > 1 ? "s" : ""}`} />
          ))}
        </section>
      )}
      <section className="space-y-2">
        <h2 className="h2">Recent tests</h2>
        {latest.map((a) => <TestItem key={a.id} test={a} />)}
      </section>
    </div>
  );
}
