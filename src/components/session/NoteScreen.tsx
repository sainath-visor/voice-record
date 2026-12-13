"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSpeech } from "@/hooks/useSpeech";
import { ACTIVITIES, savePlan } from "@/lib/activities";
import { DEMO_FLOWS } from "@/lib/demo";
import { SaidAndFilled } from "./SaidAndFilled";
import { draftRoster, fixName, keepSaid, openItems, type Question, relevantSample, sourceText } from "@/lib/nlu/dialog";
import { toRow } from "@/lib/nlu";
import { describeChanges } from "@/lib/nlu/changes";
import { pickUp, setKind } from "@/lib/nlu/understand";
import { KIND_LABEL, PickedUpList, StudentFields } from "./PickedUp";
import { useStore } from "@/lib/store";
import type { Draft, Speaker } from "@/lib/types";
import { Icon } from "../Icon";
import { Orb } from "../flow/Orb";
import { CardEditor } from "./CardEditor";
import { SaveSheet } from "./SaveSheet";
import { TestDetails } from "./TestDetails";
import { Sheet, type Ask } from "./Sheet";
import { questionAsk } from "./questionAsk";
import { SummaryTab } from "./SummaryTab";
import { TranscriptTab, type Highlight } from "./TranscriptTab";
import { VoiceDock } from "./VoiceDock";

export type Tab = "summary" | "transcript";
const TABS: [Tab, string][] = [["transcript", "Transcript"], ["summary", "Summary"]];

interface Props {
  draft: Draft; edit: (change: (d: Draft) => Draft) => void; ai: boolean;
  speech: ReturnType<typeof useSpeech> & { speaker?: Speaker; flush?: () => void };
  /** real mic in a meeting: who is talking now */
  speaker: Speaker; setSpeaker: (s: Speaker) => void;
  demo?: { flowId: string; onChange: () => void };
  finishing: boolean; notice: string;
  /** what changed the last time the summary was made again */
  updates: string[] | null;
  /** typing, for when the mic cannot be used */
  onType: (text: string) => void;
  /** build the summary again from an edited transcript */
  onRegenerate: () => void;
  onDone: () => void; onResume: () => void; onClose: () => void; onSave: () => void;
}

/** One screen for a whole note: record, read it three ways, fill the gaps, save. */
export function NoteScreen({ draft, edit, ai, speech, speaker, setSpeaker, demo, finishing, notice, updates, onType, onRegenerate, onDone, onResume, onClose, onSave }: Props) {
  const { data } = useStore();
  const recording = draft.stage === "record";
  const [tab, setTab] = useState<Tab>(recording ? "transcript" : "summary");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [reply, setReply] = useState("");
  /** the last change made on the summary, so it can be undone */
  const [changed, setChanged] = useState<{ before: Draft; list: string[] } | null>(null);
  const [typed, setTyped] = useState("");
  /** what was deleted on this note, newest last, each with the note as it was just before */
  const [trail, setTrail] = useState<{ label: string; before: Draft }[]>([]);
  /** any other change ends the undo, so undoing can never take back later work */
  const change = (make: (d: Draft) => Draft) => { setTrail([]); edit(make); };
  const drop = (label: string, make: (d: Draft) => Draft) => { setTrail((t) => [...t, { label, before: draft }]); setChanged(null); edit(make); };
  const undoDrop = () => { const last = trail[trail.length - 1]; if (!last) return; edit(() => last.before); setTrail(trail.slice(0, -1)); };
  const [cardKey, setCardKey] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [talking, setTalking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const empty = !sourceText(draft);

  const items = recording ? [] : openItems(draft, data);
  const blockers = recording ? [] : ACTIVITIES[draft.activity].blockers(draft);
  const stale = !recording && sourceText(draft) !== draft.organised;
  const made = Boolean(draft.organised);
  const roster = draftRoster(draft, data);
  const card = draft.rows.find((r) => r.key === cardKey);
  // read again on every new word, so names and marks appear while the teacher is still talking
  const picked = useMemo(() => (recording ? pickUp(draft, data, speech.interim) : null), [recording, draft, data, speech.interim]);
  const found = Boolean(picked && (picked.details.length || picked.students.length || draft.kindSet || demo || picked.kind === "meeting"));
  /** a tap on anything missing goes straight to its choices */
  const openQuestion = (q: Question) => setAsk(questionAsk(q, draft, data, (next) => { setChanged({ before: draft, list: describeChanges(draft, next, data) }); setReply(""); change(() => next); }, Boolean(demo)));
  const putRight = (from: string, to: string) => change((d) => fixName(d, data, from, to));
  const changeName = (from: string) => { speech.stop(); setAsk({ title: `Who is “${from}”?`, pickFrom: draftRoster({ ...draft, context: picked?.context ?? draft.context }, data), onSubmit: (v) => { putRight(from, v.replace(/[.]+$/, "")); return true; } }); };
  /** spoken commands. Saving something incomplete still opens the sheet that says what will happen. */
  function command(said: "save" | "undo") {
    if (said === "undo") {
      if (trail.length) { undoDrop(); setReply("Undone."); }
      else if (changed) { edit(() => changed.before); setChanged(null); setReply("Undone."); }
      else setReply("There is nothing to undo.");
    } else if (blockers.length) setReply(blockers[0]);
    else trySave();
  }
  // leaving the summary would switch its mic off and lose the words
  function showSource(next: Highlight) { if (talking) return; setHighlight(next); setTab("transcript"); }

  // each stage opens at the top of its main tab
  useEffect(() => { setTab(draft.stage === "record" ? "transcript" : "summary"); setReply(""); setChanged(null); setHighlight(null); setConfirming(false); setCardKey(null); setTrail([]); requestAnimationFrame(() => scroller.current?.scrollTo({ top: 0 })); }, [draft.stage]);
  useEffect(() => { if (recording && tab === "transcript") scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [draft.transcript, draft.turns.length, speech.interim, tab, recording]);

  function open(next: Tab) {
    setHighlight(null);
    setTab(next);
    scroller.current?.scrollTo({ top: 0 });
  }

  const flow = DEMO_FLOWS.find((f) => f.id === demo?.flowId);
  const micFailed = recording && !demo && !speech.listening && (Boolean(speech.error) || speech.mode === "none" || Boolean(notice));
  const required = items.filter((q) => q.kind !== "step").length;
  const plan = !recording && draft.kind === "class" ? savePlan(draft) : null;
  const incomplete = Boolean(plan && (plan.held.length || plan.gaps.length));
  /** Saving is always possible. When something is incomplete, say what happens to it first. */
  const trySave = () => (incomplete ? setConfirming(true) : onSave());
  const status = finishing || speech.busy ? "Writing it down…" : !recording ? "Saved as a draft. Tap Save to add it to student pages." : speech.listening ? "Recording" : "Paused";

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-cream" role="dialog" aria-label="Note">
      <div className="wash" aria-hidden />
      <header className="mx-auto w-full max-w-md shrink-0 space-y-2 px-4 pt-3 md:max-w-2xl">
        <div className="flex items-center gap-3">
          <button className="grid h-10 w-10 place-items-center rounded-full bg-white/70 shadow-sm" onClick={onClose} aria-label="Close and keep as draft"><Icon name="back" className="h-4 w-4" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{recording && !found ? "Listening for what this is" : KIND_LABEL[picked?.kind ?? draft.kind]}</p>
            <p className="flex items-center gap-1.5 text-xs text-black/55" aria-live="polite">{recording && speech.listening && <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />}{status}</p>
          </div>
        </div>
        {demo && recording && flow && (
          <div className="flex items-center gap-2 rounded-2xl border border-dashed border-black/25 px-3 py-2">
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">Demo: {flow.name}</p><p className="text-[11px] text-black/55">Sample voices. Your mic is not used.</p></div>
            <button type="button" className="chip !min-h-9 shrink-0 !text-xs" onClick={demo.onChange}>Change</button>
          </div>
        )}
        {!recording && <div className="item flex !rounded-full p-1" role="tablist">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} disabled={talking && tab !== id} onClick={() => open(id)} className={`min-h-10 flex-1 rounded-full text-sm font-medium disabled:opacity-40 ${tab === id ? "bg-ink text-white" : "text-black/60"}`}>
              {label}
              {id === "summary" && items.length > 0 && <span className="ml-1.5 rounded-full bg-amber-300 px-1.5 text-[11px] text-ink">{items.length}</span>}
            </button>
          ))}
        </div>}
      </header>

      <div ref={scroller} className="no-bar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-md space-y-3 px-4 py-3 md:max-w-2xl">
          {notice && <p className="note-warn" role="alert">{notice}</p>}
          {stale && (
            <div className="note-warn flex items-center justify-between gap-2"><span>The transcript changed.</span>
              <button className="btn btn-ink min-h-9 text-xs" onClick={() => { if (confirm("Update the summary from your edited transcript? This may replace changes you made on the cards.")) { setTrail([]); onRegenerate(); } }}>Update summary</button></div>
          )}
          {tab === "summary" && !recording && (
            <VoiceDock draft={draft} ai={ai}
              sample={demo ? relevantSample((items.some((q) => q.kind !== "step") || (items.length && flow?.fill) ? flow?.fill ?? flow?.correct : flow?.correct), draft, data) : undefined}
              onCommand={command}
              onOpen={openQuestion}
              onTalking={setTalking}
              onApply={(next, list) => { setChanged({ before: draft, list }); setReply(""); change(() => next); }} />
          )}
          {tab === "summary" && !recording && changed && (
            <section className="rounded-2xl bg-lime/45 px-3 py-2 text-sm" role="status">
              <p className="flex items-center justify-between font-semibold">Updated<button type="button" className="min-h-8 text-xs underline" onClick={() => { edit(() => changed.before); setChanged(null); }}>Undo</button></p>
              <ul className="pl-4">{changed.list.map((u, i) => <li key={i} className="list-disc">{u}</li>)}</ul>
            </section>
          )}
          {tab === "summary" && !recording && updates && !changed && (
            <section className="rounded-2xl bg-lime/45 px-3 py-2 text-sm" role="status">
              <p className="font-semibold">{updates.length ? "Summary updated" : "Nothing new to add to the summary"}</p>
              {updates.length > 0 && <ul className="pl-4">{updates.map((u, i) => <li key={i} className="list-disc">{u}</li>)}</ul>}
            </section>
          )}
          {tab === "summary" && reply && <p className="rounded-2xl bg-lime/50 px-3 py-2 text-sm" role="status">{reply}</p>}
          {tab === "transcript" && !recording && draft.answers.length > 0 && (
            <section className="item p-3"><h3 className="text-xs font-semibold text-black/55">Added on the summary screen</h3>
              {draft.answers.map((a, i) => <p key={i} className="mt-1 text-sm">“{a}”</p>)}</section>
          )}
          {picked && (
            <section className="item space-y-2 p-3" aria-label="What Voca is picking up" aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Picking up</h2>
                {!demo && (
                  <div className="flex gap-1" role="group" aria-label="Kind of note">
                    {(["class", "meeting"] as const).map((k) => <button key={k} type="button" aria-pressed={found && picked.kind === k} className={`chip !min-h-8 !px-3 !text-xs ${found && picked.kind === k ? "chip-on" : ""}`}
                      onClick={() => edit((d) => ({ ...setKind(d, k), kindSet: true }))}>{KIND_LABEL[k]}</button>)}
                  </div>
                )}
              </div>
              {!demo && <p className="text-xs text-black/55">Voca picks the kind of note from what you say. Tap only to change it.</p>}
              {picked.kind === "class" && <TestDetails context={picked.context} data={data} onChoose={(change) => edit((d) => ({ ...d, chosen: { ...d.chosen, ...change } }))} />}
              {picked.students.length || (picked.kind === "meeting" && picked.details.length) ? <PickedUpList picked={picked} onChange={changeName} onFix={putRight} />
                : <p className="text-xs text-black/55">Names, marks and notes show up here as you talk. No forms, no fixed order.</p>}
              {/* the shape of what will be filled, before any name is heard */}
              {picked.kind === "class" && !picked.students.length && <StudentFields />}
            </section>
          )}
          {recording && Object.keys(draft.fixes ?? {}).length > 0 && (
            <ul className="space-y-1">{Object.entries(draft.fixes!).map(([from, to]) => (
              <li key={from} className="flex items-center justify-between rounded-2xl bg-lime/45 px-3 py-1 text-sm" role="status">{to ? `“${from}” is now ${to}` : `Removed “${from}”`}
                <button type="button" className="min-h-9 text-xs font-semibold underline" onClick={() => edit((d) => { const fixes = { ...d.fixes }; delete fixes[from]; return { ...d, fixes }; })}>Undo</button></li>
            ))}</ul>
          )}
          {recording && picked && picked.students.length > 0 && <p className="text-xs text-black/55">Wrong name? Tap it above, or say “merge {picked.students.find((s) => s.unknown)?.name.replace(/\?$/, "") ?? "Priya"} with Rahul”.</p>}
          {recording && <h2 className="label !mb-0">What you said</h2>}
          {tab === "summary" && !recording && <SummaryTab draft={draft} edit={change} drop={drop} ask={setAsk} onCard={setCardKey} onShow={(l) => showSource({ lines: l })} demo={Boolean(demo)}
            onGap={openQuestion} />}
          {tab === "summary" && !recording && draft.kind === "class" && <SaidAndFilled draft={draft} />}
          {(recording || tab === "transcript") && <TranscriptTab draft={draft} live={recording} interim={speech.interim} speaker={speech.speaker ?? speaker} roster={roster} highlight={highlight} clearHighlight={() => setHighlight(null)} edit={change} ask={setAsk} />}
          {micFailed && (
            <form className="item space-y-2 p-3" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { onType(typed.trim()); setTyped(""); } }}>
              <label><span className="label">{draft.kind === "meeting" ? `Mic not working? Type what the ${speaker.toLowerCase()} said` : "Mic not working? Type it here"}</span>
                <textarea className="field min-h-14 py-2" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
              <button className="btn btn-ink w-full" disabled={!typed.trim()}>Add</button>
            </form>
          )}
        </div>
      </div>

      <footer className="mx-auto w-full max-w-md shrink-0 space-y-2 px-4 pt-2 pb-4 md:max-w-2xl">
        {recording ? (
          <>
            {speech.error && <p className="note-warn" role="alert">{speech.error}</p>}
            {speech.canRetry && !speech.busy && <button type="button" className="btn btn-glass w-full" onClick={speech.retry}>Try that recording again</button>}
            {draft.kind === "meeting" && !demo && (
              <div className="flex items-center gap-2" role="group" aria-label="Who is speaking">
                <span className="text-xs text-black/55">Speaking now:</span>
                {(["Teacher", "Parent"] as const).map((s) => <button key={s} className={`chip min-h-9 flex-1 ${speaker === s ? "chip-on" : ""}`} aria-pressed={speaker === s} onClick={() => setSpeaker(s)}>{s}</button>)}
              </div>
            )}
            {draft.kind === "meeting" && (
              <select className="field !min-h-10 !text-sm" aria-label="Student for this meeting" value={draft.rows[0]?.match.studentId ?? ""} onChange={(e) => {
                const s = data.students.find((x) => x.id === e.target.value);
                edit((d) => ({ ...d, kindSet: true, rows: s ? [toRow({ spokenName: s.name.split(" ")[0], marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] }, [], { status: "confident", studentId: s.id, candidates: [s.id] })] : [] }));
              }}>
                <option value="">Student: found from the conversation</option>
                {draftRoster(draft, data).map((s) => <option key={s.id} value={s.id}>{s.name} · {s.className}{s.section} · Roll {s.rollNo}</option>)}
              </select>
            )}
            <div className="flex items-center gap-3">
              <div className="-my-2 shrink-0"><Orb size="small" live={speech.listening} busy={finishing || speech.busy} onClick={speech.listening ? speech.stop : onResume} /></div>
              <button className="btn btn-ink flex-1" disabled={finishing || speech.busy || (empty && !speech.listening)} onClick={onDone}>{made ? "Done · update summary" : "Done · create summary"}</button>
            </div>
            <p className="text-center text-[11px] text-black/50">{speech.listening ? "Tap the square to pause" : "Tap the mic to continue"}</p>
          </>
        ) : (
          <>
            {trail.length > 0 && !talking && (
              <p className="item flex items-center justify-between gap-2 px-3 py-1 text-sm" role="status">
                <span className="truncate">{trail[trail.length - 1].label}</span>
                <button type="button" className="min-h-9 shrink-0 font-semibold underline" onClick={undoDrop}>↶ Undo</button>
              </p>
            )}
            {talking && <p className="text-center text-xs font-medium text-amber-900">Finish talking first: tap the mic above.</p>}
            {!talking && (blockers.length > 0 || incomplete) && (
              <p className="text-center text-xs font-medium text-amber-900">
                {blockers[0] ?? (plan!.held.length ? `You can save ${plan!.ready.length} now. ${plan!.held.length} will stay in your draft.` : "You can save now. Missing details are optional.")}
              </p>
            )}
            <div className="flex gap-2">
              <button className="btn btn-glass" disabled={talking} onClick={onResume}><Icon name="mic" className="h-4 w-4" /> Continue transcript</button>
              <button className="btn btn-ink flex-1" disabled={talking || blockers.length > 0} onClick={trySave}>Save <Icon name="arrow" className="h-4 w-4" /></button>
            </div>
          </>
        )}
      </footer>
      {confirming && plan && <SaveSheet plan={plan} students={data.students} onClose={() => setConfirming(false)} onSave={() => { setConfirming(false); onSave(); }} />}
      {ask && <Sheet ask={ask} ai={ai} onClose={() => setAsk(null)} />}
      {card && !recording && <CardEditor draft={draft} row={card} roster={roster} ai={ai} demo={Boolean(demo)} onClose={() => setCardKey(null)}
        onSave={(next, said) => { setChanged(null); change((d) => said.reduce(keepSaid, { ...d, rows: d.rows.map((r) => (r.key === next.key ? next : r)) })); setReply("Card saved."); }}
        onRemove={() => drop(`Removed ${card.spokenName || "the card with no name"}`, (d) => ({ ...d, rows: d.rows.filter((r) => r.key !== card.key) }))} onShow={(name) => showSource({ name })} />}
    </div>
  );
}
