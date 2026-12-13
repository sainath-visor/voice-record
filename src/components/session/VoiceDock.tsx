"use client";
import { useEffect, useMemo, useState } from "react";
import { useTalk } from "@/hooks/useTalk";
import { useServerAI } from "@/hooks/useServerAI";
import { aiEdit } from "@/lib/ai-edit";
import { describeChanges } from "@/lib/nlu/changes";
import { answerItem, draftRoster, fillByVoice, isSaveCommand, isUndoCommand, keepSaid, openItems, type Question } from "@/lib/nlu/dialog";
import { useStore } from "@/lib/store";
import type { Draft } from "@/lib/types";
import { Icon } from "../Icon";
import { Orb } from "../flow/Orb";

interface Props {
  draft: Draft; ai: boolean;
  /** demo mode: what the sample voice will say */
  sample?: string;
  onApply: (next: Draft, changes: string[]) => void;
  onCommand: (command: "save" | "undo") => void;
  /** tapping an item opens its choices */
  onOpen: (question: Question) => void;
  /** true while words are being recorded or written down, so nothing is saved without them */
  onTalking: (talking: boolean) => void;
}

/** An example of how to say one missing item. */
function hint(q: Question, d: Draft, roster: ReturnType<typeof draftRoster>): string {
  const row = d.rows.find((r) => r.key === q.rowKey);
  const first = roster.find((s) => s.id === row?.match.studentId)?.name.split(" ")[0] ?? row?.spokenName ?? "";
  if (q.kind === "slot") return { class: "Class 8 A", subject: "Maths", title: "Unit test 3", maxMarks: "Out of 25" }[q.slot!];
  if (q.kind === "step") return q.step === "actions" ? "We will practise together daily" : "Follow up after two weeks";
  if (q.kind === "marks") return `${first} got 16`;
  const match = roster.find((s) => row?.match.candidates.includes(s.id));
  return match ? match.name : row?.spokenName ? `Remove ${row.spokenName}` : "Say the child's full name";
}

/**
 * Sits at the top of the summary: what is missing, and a mic to say it all in one go.
 * Tapping a choice also works, and typing is there for when talking is not possible.
 */
export function VoiceDock({ draft, ai, sample, onApply, onCommand, onOpen, onTalking }: Props) {
  const { data } = useStore();
  // voice comes first; tapping and typing are opened only when asked for
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [missed, setMissed] = useState("");
  const open = useMemo(() => openItems(draft, data), [draft, data]);
  const roster = draftRoster(draft, data);

  const { extract } = useServerAI();
  const [reading, setReading] = useState(false);

  async function apply(said: string) {
    if (isSaveCommand(said) || isUndoCommand(said)) { setMissed(""); onCommand(isSaveCommand(said) ? "save" : "undo"); return; }
    const result = fillByVoice(draft, data, said);
    let next = result.draft;
    setMissed("");
    // the AI reads the words first; the built-in result stands if it cannot
    if (extract && draft.kind === "class") {
      setReading(true);
      next = (await aiEdit(draft, result.draft, said, data)) ?? result.draft;
      setReading(false);
    }
    const changes = describeChanges(draft, next, data);
    if (!changes.length && !result.filled) { setMissed(said); return; }
    onApply(keepSaid(next, said), changes);
  }
  const talk = useTalk(data.settings.language, ai, sample, apply);
  const talking = talk.live || talk.busy || reading;
  useEffect(() => { onTalking(talking); return () => onTalking(false); }, [talking]); // eslint-disable-line react-hooks/exhaustive-deps
  // items tick off while the teacher is still talking
  const hearing = useMemo(() => (talk.said ? openItems(fillByVoice(draft, data, talk.said).draft, data) : open), [talk.said, draft, data, open]);

  const tap = (q: Question, value: string) => {
    const next = answerItem(draft, data, q, value);
    if (next) onApply(next, describeChanges(draft, next, data));
  };
  const required = open.filter((q) => q.kind !== "step").length;
  const title = required ? `${required} detail${required > 1 ? "s" : ""} missing · you can still save` : open.length ? "Optional: not discussed" : "Add or change by voice";
  const example = open.slice(0, 4).map((q) => hint(q, draft, roster)).join(". ");

  return (
    <section id="voice-dock" aria-label={title} className={`rounded-3xl p-3 ${required ? "border border-amber-400 bg-amber-50/90" : "item"}`}>
      <div className="flex items-center gap-3">
        <div className="shrink-0"><Orb size="small" live={talk.live} busy={talk.busy || reading} onClick={talk.toggle} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-xs font-medium" aria-live="polite">
            {talk.live ? (sample !== undefined ? "Listening to the sample…" : "Listening. Tap when you finish.") : reading ? "Updating the cards…" : talk.busy ? "Writing it down…" : "Tap the mic and say it. “Save” and “undo” work too."}
          </p>
        </div>
      </div>
      {open.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {open.map((q) => {
            const heard = !hearing.some((h) => h.id === q.id);
            // class choices read "8 A"; long lists stay in the card editors
            const chips = (q.kind === "slot" ? q.options.slice(0, 6) : q.options).map((o) => ({ ...o, label: q.slot === "class" ? o.label.replace(/^Class | section/g, "") : o.label }));
            return (
              <li key={q.id} className={`rounded-2xl px-2.5 py-1.5 ${heard ? "bg-lime/50" : "bg-white/80"} w-full`}>
                <button type="button" disabled={talk.live || talk.busy} onClick={() => onOpen(q)} className="flex min-h-8 w-full items-center gap-1.5 text-left text-xs font-medium">
                  <span className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full ${heard ? "bg-ink text-white" : "border-2 border-dashed border-amber-500"}`}>{heard && <Icon name="check" className="h-2.5 w-2.5" />}</span>
                  <span>{q.question}{q.kind === "step" && <span className="font-normal text-black/45"> (optional)</span>}</span>
                  <span className="ml-auto shrink-0 font-semibold underline">{q.kind === "who" ? "Choose" : "Open"}</span>
                </button>
                {!heard && !talk.live && chips.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">{chips.map((o, i) => <button type="button" key={o.value} className={`chip !min-h-8 !px-3 !text-xs ${q.kind === "slot" && i === 0 ? "chip-on" : ""}`} onClick={() => tap(q, o.value)}>{o.label}</button>)}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-1.5 text-xs text-black/55">{talk.said || talk.interim ? `${talk.said} ${talk.interim}` : sample !== undefined ? `Sample voice: “${sample}”` : `For example: “${example || "Priya got 23, and she helps her classmates"}”`}</p>
      {talk.error && <p className="note-warn mt-2">{talk.error}</p>}
      {missed && <p className="note-warn mt-2">“{missed}” did not match anything. Say the student’s name with the detail.</p>}
      {typing && (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { apply(typed.trim()); setTyped(""); } }}>
          <input className="field" autoFocus aria-label="Type the details" placeholder={example || "Priya got 23"} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button className="btn btn-ink">OK</button>
        </form>
      )}
      <div className="mt-1 flex justify-center gap-5 text-xs text-black/50">
        {!typing && <button type="button" className="min-h-8 underline" onClick={() => setTyping(true)}>Type instead</button>}
      </div>
    </section>
  );
}
