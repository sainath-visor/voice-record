"use client";
import { RollName } from "@/components/RollName";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Mark } from "@/components/Brand";
import { Feed } from "@/components/home/Feed";
import { Orb } from "@/components/flow/Orb";
import { Icon } from "@/components/Icon";
import { Item } from "@/components/Item";
import { Understanding } from "@/components/session/Understanding";
import { DemoPicker } from "@/components/session/DemoPicker";
import { NoteScreen } from "@/components/session/NoteScreen";
import { useDemo } from "@/hooks/useDemo";
import { useServerAI } from "@/hooks/useServerAI";
import { useSpeech } from "@/hooks/useSpeech";
import { ACTIVITIES } from "@/lib/activities";
import { DEMO_FLOWS, demoRounds } from "@/lib/demo";
import { describeChanges } from "@/lib/nlu/changes";
import { draftRoster, newDraft, organise, regenerate, sourceText } from "@/lib/nlu/dialog";
import { changedSince, reconcile, records } from "@/lib/nlu/reconcile";
import { type Picked, pickUp, settleKind, addTurns } from "@/lib/nlu/understand";
import { useStore } from "@/lib/store";
import { displayName } from "@/lib/teacher";
import type { Draft, Speaker } from "@/lib/types";

const greeting = (hour: number) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

/** Home starts a note. Everything after that happens on one note screen. */
export default function Home() {
  const { data, update } = useStore();
  const [activeId, setActiveId] = useState<string | null>(null);
  const draft = data.drafts.find((d) => d.id === activeId) ?? null;
  // every change to the open note is saved straight into its draft
  const edit = (change: (d: Draft) => Draft) => update((all) => ({ ...all, drafts: all.drafts.map((d) => (d.id === activeId ? { ...change(d), updatedAt: new Date().toISOString() } : d)) }));
  const { ai, extract } = useServerAI();
  const [open, setOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [updates, setUpdates] = useState<string[] | null>(null);
  const [saved, setSaved] = useState<{ message: string; ids: string[]; waiting: { id: string; count: number } | null } | null>(null);
  const [speaker, setSpeaker] = useState<Speaker>("Teacher");
  /** demo mode: the list of examples is open */
  const [picking, setPicking] = useState(false);
  /** the moment between Done and the summary */
  const [understanding, setUnderstanding] = useState<{ words: string; picked: Picked } | null>(null);
  const saving = useRef(false);

  // one handler for both voices: the real mic and the demo player
  const addWords = (text: string, who?: Speaker) => edit((d) => {
    if (d.kind === "meeting") {
      if (!who && d.autoKind) return { ...d, turns: addTurns(d.turns, text) };
      const from = who ?? speaker;
      const last = d.turns[d.turns.length - 1];
      return { ...d, turns: last?.speaker === from && !who ? [...d.turns.slice(0, -1), { speaker: from, text: `${last.text} ${text}` }] : [...d.turns, { speaker: from, text }] };
    }
    return { ...d, transcript: d.transcript ? `${d.transcript.trimEnd()}${/[.!?।]$/.test(d.transcript.trim()) ? "" : "."} ${text}` : text };
  });

  const demoOn = data.settings.demo;
  const mic = useSpeech(data.settings.language, (text) => addWords(text), ai);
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

  /** One mic for everything. In demo mode the teacher first picks an example; otherwise recording starts at once. */
  function talk() {
    if (demoOn) setPicking(true);
    else begin("class");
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
    mic.cancel();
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
    setPicking(false);
    begin(kind, id, replacing);
  }

  /** leaves demo mode for good and starts listening, inside the same tap so the browser allows the mic */
  function ownVoice() {
    const replacing = open && draft?.demoFlow ? draft.id : undefined;
    setPicking(false);
    update((all) => ({ ...all, settings: { ...all.settings, demo: false } }));
    begin("class", undefined, replacing);
  }

  function reopen(id: string) {
    reset();
    // the same note keeps what was still playing or being written down
    if (id !== activeId) { demo.cancel(); mic.cancel(); }
    setActiveId(id);
    setOpen(true);
  }

  function resume() {
    if (!draft) return;
    setNotice("");
    setUpdates(null);
    if (draft.stage === "review") edit((d) => ({ ...d, stage: "record" }));
    if (!demoNote) { mic.start(); return; }
    if (playDemo(draft)) return;
    // no sample lines left: this note carries on with the teacher's own voice
    edit((d) => ({ ...d, demoFlow: undefined }));
    if (mic.mode === "none") setNotice("The sample lines are finished. Type the rest below, or open Voca in Chrome to speak.");
    else { setNotice("The sample lines are finished, so your own mic is on now."); mic.start(); }
  }

  // the note moves into meeting mode as soon as the words show it, with no tap
  useEffect(() => {
    if (draft?.stage === "record" && settleKind(draft) !== draft) edit(settleKind);
  }, [draft && sourceText(draft)]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // first work out what kind of note these words are
    const note = settleKind(draft);
    setNotice("");
    let result = organise(note, data);
    const shown = new Promise((r) => setTimeout(r, 1800));
    if (!draft.organised) setUnderstanding({ words: sourceText(draft), picked: pickUp(note, data) });
    if (extract) {
      setFinishing(true);
      // after "Continue transcript" only what the new words touched is cleaned
      result = await cleanUp(result, draft.organised ? draft : undefined);
      setFinishing(false);
    }
    if (!draft.organised) await shown;
    setUnderstanding(null);
    // after "Continue transcript", say what the new words changed
    setUpdates(draft.organised ? describeChanges(draft, result, data) : null);
    edit(() => ({ ...result, stage: "review" }));
  }

  /** With AI on, every sorted note is sent to be cleaned up. The built-in result stays if that fails. */
  async function cleanUp(sorted: Draft, before?: Draft): Promise<Draft> {
    const since = before && changedSince(before, sorted);
    const part = since?.part ?? sorted;
    const text = since ? since.words(sourceText(sorted)) : sourceText(sorted);
    try {
      const res = await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ transcript: text, activity: sorted.activity, records: records(part), names: draftRoster(sorted, data).map((s) => s.name), subjects: data.settings.subjects }) });
      if (!res.ok) throw new Error();
      const cleaned = reconcile(part, await res.json(), draftRoster(sorted, data));
      return since ? since.merge(cleaned) : cleaned;
    } catch {
      setNotice("The online check did not respond. Your summary was still made, so please look it over.");
      return sorted;
    }
  }

  async function redo() {
    if (!draft) return;
    let result = regenerate(draft, data);
    if (extract) {
      setUnderstanding({ words: sourceText(draft), picked: pickUp(draft, data) });
      result = await cleanUp(result);
      setUnderstanding(null);
    }
    edit(() => result);
  }

  function save() {
    if (!draft) return;
    const activity = ACTIVITIES[draft.activity];
    if (saving.current || activity.blockers(draft).length) return;
    saving.current = true; // a spoken "save" and a tap must not both write
    const clean = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);
    const tidy: Draft = { ...draft, context: { ...draft.context, title: draft.context.title?.trim() },
      rows: draft.rows.map((r) => ({ ...r, strengths: clean(r.strengths), improvements: clean(r.improvements), observations: clean(r.observations), steps: clean(r.steps ?? []) })),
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
    // the phone's back button closes an open sheet first, not the whole note
    if (fromBack === true) {
      const sheet = [...document.querySelectorAll<HTMLButtonElement>('[aria-modal="true"] button[aria-label^="Close"]')].pop();
      if (sheet) { sheet.click(); window.history.pushState({ ...window.history.state, vocaNote: true }, ""); return; }
    }
    // words still on their way are kept; sample lines not yet heard are not added
    const coming = !demoNote && (mic.listening || mic.busy);
    if (demoNote) demo.stop();
    else mic.stop();
    const leaving = activeId;
    update((all) => ({ ...all, drafts: all.drafts.filter((d) => d.id !== leaving || coming || sourceText(d)) }));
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

  const picker = picking && <DemoPicker onPick={pickFlow} onOwnVoice={ownVoice} onClose={() => setPicking(false)} />;

  if (open && draft) return <><NoteScreen draft={draft} edit={edit} ai={ai} speech={speech} speaker={speaker}
    setSpeaker={(who) => { setSpeaker(who); edit((d) => ({ ...d, autoKind: false, kindSet: true })); }} demo={demoNote ? { flowId: draft.demoFlow!, onChange: () => { demo.stop(); setPicking(true); } } : undefined} finishing={finishing} notice={notice} updates={updates} onType={(text) => addWords(text)} onRegenerate={redo} onDone={done} onResume={resume} onClose={close} onSave={save} />{understanding && <Understanding {...understanding} />}{picker}</>;

  if (saved) return (
    <div className="space-y-4 text-center">
      <span className="mx-auto mt-6 grid h-20 w-20 place-items-center rounded-full bg-lime shadow-xl"><Icon name="check" className="h-10 w-10" /></span>
      <h1 className="h1">Saved</h1>
      <p className="text-sm text-black/65">{saved.message} The transcript is saved with it.</p>
      <ul className="space-y-2 text-left">
        {saved.ids.map((id) => { const s = data.students.find((x) => x.id === id)!; return <li key={id}><Item href={`/students/${id}`} lead={<Avatar name={s.name} size="h-9 w-9 text-xs" />} title={<RollName student={s} />} /></li>; })}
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

  return (
    <div className="space-y-4">
      {picker}
      <header className="flex items-center justify-center gap-2" role="img" aria-label="Voca">
        <Mark plain className="h-9 w-9" /><span className="-mt-1 text-[34px] leading-none font-semibold tracking-[-0.055em]" aria-hidden>voca</span>
      </header>
      <section aria-label="Talk" className="flex min-h-[54dvh] flex-col items-center justify-center pt-1 text-center">
        <p className="text-base font-medium text-black/50">{greeting(new Date().getHours())}</p>
        <h1 className="mt-0.5 px-2 text-[30px] leading-tight font-light tracking-tight">Namaste, <span className="font-semibold">{displayName(data.settings)}</span></h1>
        <Orb size="hero" live={false} busy={ai === null} onClick={talk} />
        <p className="text-base font-semibold">Tap and talk</p>
      </section>
      <Feed drafts={drafts} onOpenDraft={reopen} />
    </div>
  );
}
