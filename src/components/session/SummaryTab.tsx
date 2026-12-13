"use client";
import { useState } from "react";
import { answerItem, draftRoster, fixName, mergeSame, openItems, rematch, sourceText, type Question } from "@/lib/nlu/dialog";
import { parseContext } from "@/lib/nlu/context";
import { MEETING_LABELS } from "@/lib/nlu/ptm";
import { maxFor, rowIssues } from "@/lib/nlu/review";
import { addStudent, removeStudent, renameStudent } from "@/lib/records";
import { turnsBehind } from "@/lib/nlu/source";
import { ROLL_NAME } from "@/lib/nlu/match";
import { normalise, rosterFor, toRow } from "@/lib/nlu";
import { useStore } from "@/lib/store";
import { testType, totalToConfirm, usualFor, STANDARD_TOTALS, withUsualTotal } from "@/lib/defaults";
import { rankClasses, rankSubjects, suggestTitles } from "@/lib/suggest";
import type { Draft, MeetingFields, Row } from "@/lib/types";
import { Avatar } from "../Avatar";
import { Icon } from "../Icon";
import { StudentFields } from "./PickedUp";
import { MeetingSummary } from "./MeetingSummary";
import type { Ask } from "./Sheet";

interface Props {
  draft: Draft;
  edit: (change: (d: Draft) => Draft) => void;
  /** delete something, with an undo */
  drop: (label: string, change: (d: Draft) => Draft) => void;
  ask: (a: Ask) => void;
  /** open the full editor for one student card */
  onCard: (rowKey: string) => void;
  /** show where some summary lines came from */
  onShow: (lines: string[]) => void;
  /** open the choices for one missing item */
  onGap: (question: Question) => void;
  demo: boolean;
}

type ListKey = "strengths" | "improvements" | "steps" | "observations";
const SECTIONS: [ListKey, string, string][] = [["strengths", "Done well", "bg-lime/55"], ["improvements", "Not done well", "bg-lilac/55"], ["steps", "How to improve", "bg-peach/55"], ["observations", "Notes", "bg-white/80"]];
const gap = "rounded-xl border border-dashed border-amber-500 bg-amber-50 text-amber-900";

/** The small cross on anything that can be thrown away. Undo appears above Save. */
export const Delete = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={`Delete ${label}`} onClick={onClick} className="grid h-8 w-8 shrink-0 place-items-center"><Icon name="close" className="h-3 w-3 text-black/45" /></button>
);

/** The organised view: every detail sits in its card, and every gap can be tapped. */
export function SummaryTab({ draft, edit, drop, ask, onCard, onShow, onGap, demo }: Props) {
  const { data, update } = useStore();
  const items = openItems(draft, data);
  const c = draft.context;
  const roster = draftRoster(draft, data);
  const student = (r: Row) => (r.match.status === "confident" ? data.students.find((s) => s.id === r.match.studentId) : undefined);

  const remove = (r: Row) => drop(`Removed ${r.spokenName || "the card with no name"}`, (d) => ({ ...d, rows: d.rows.filter((x) => x.key !== r.key) }));

  const setRow = (key: string, change: Partial<Row>) => edit((d) => ({ ...d, rows: d.rows.map((r) => (r.key === key ? { ...r, ...change } : r)) }));

  /** add, change or remove one line in any list */
  const line = (title: string, list: string[], index: number, save: (next: string[]) => void) => ask({
    sample: demo ? "He is helpful in group work" : undefined,
    title: index < 0 ? `Add: ${title}` : title, value: index < 0 ? "" : list[index], long: true,
    onSubmit: (v) => { save(index < 0 ? [...list, v] : list.map((x, i) => (i === index ? v : x))); return true; },
    onDelete: index < 0 ? undefined : () => save(list.filter((_, i) => i !== index)),
  });

  /** the whole class list, for when none of the offered names is right */
  function pickAnyone(r: Row) {
    ask({
      title: "Which student?", pickFrom: roster, sample: demo ? "Priya Nair" : undefined,
      onSubmit: (v) => {
        const found = roster.find((x) => x.name.toLowerCase() === v.replace(/[.]/g, "").toLowerCase());
        if (found) setRow(r.key, { picked: true, match: { status: "confident", studentId: found.id, candidates: [found.id, ...r.match.candidates.filter((id) => id !== found.id)] } });
        return Boolean(found);
      },
    });
  }

  /** an empty card for a child the mic missed */
  function addCard() {
    ask({
      title: "Which student?", pickFrom: roster, sample: demo ? "Priya Nair" : undefined,
      onSubmit: (v) => {
        const name = v.replace(/[.]+$/, "").trim();
        if (name) edit((d) => ({ ...d, rows: [...d.rows, toRow({ spokenName: name, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] }, roster)] }));
        return Boolean(name);
      },
    });
  }

  /** takes a chosen name back off the card and asks again */
  const askAgain = (r: Row) => setRow(r.key, { picked: false, match: { status: "check", studentId: null, candidates: r.match.candidates } });

  function changeStudent(r: Row) {
    const open = items.find((q) => q.rowKey === r.key && q.kind === "who");
    if (open) return onGap(open);
    pickAnyone(r);
  }

  /** students added from a card in this sitting, so one tap can be taken back */
  const [added, setAdded] = useState<{ id: string; rowKey: string; before: Row["match"] }[]>([]);

  /** one tap adds a name that is not on the list; Undo and Fix spelling sit beside it */
  function addNew(r: Row, className = c.className!, section = c.section!) {
    const made = addStudent(data, r.spokenName.replace(/[.]+$/, ""), className, section);
    update(() => made.data);
    setRow(r.key, { match: { status: "confident", studentId: made.id, candidates: [made.id] } });
    setAdded((a) => [...a, { id: made.id, rowKey: r.key, before: r.match }]);
  }

  function undoAdd(entry: (typeof added)[number]) {
    update((d) => removeStudent(d, entry.id));
    setRow(entry.rowKey, { match: entry.before });
    setAdded((a) => a.filter((x) => x.id !== entry.id));
  }

  const fixSpelling = (id: string, name: string) => ask({
    title: "Fix spelling", value: name,
    onSubmit: (v) => { update((d) => renameStudent(d, id, v.replace(/[.]+$/, ""))); return Boolean(v.trim()); },
  });

  function changeFact(slot: "class" | "subject" | "title" | "maxMarks", label: string, current: string) {
    const classes = rankClasses(data, c, draft.rows.map((r) => r.spokenName));
    const type = testType(c.title);
    const values = slot === "class" ? classes : slot === "subject" ? rankSubjects(data) : slot === "title" ? suggestTitles(data, c)
      : [...new Set([type ? usualFor(data.choices, type).value : 25, ...Object.values(STANDARD_TOTALS), 50])].map(String);
    ask({
      title: label, value: slot === "title" || slot === "maxMarks" ? current : "", numeric: slot === "maxMarks",
      sample: demo ? { class: "Class 8 B", subject: "Science", title: "Unit test 4", maxMarks: "30" }[slot] : undefined,
      options: values.map((v) => ({ label: slot === "class" ? v.replace("-", " ") : v, value: v })), suggested: values[0],
      onSubmit: (v) => {
        const heard = parseContext(normalise(slot === "class" && /^\d/.test(v) ? `class ${v.replace("-", " section ")}` : v), data.settings.subjects);
        if (slot === "class") {
          const { className, section } = heard;
          if (!className || !section || !classes.includes(`${className}-${section}`)) return false;
          const next = rosterFor(data.students, { className, section });
          edit((d) => ({ ...d, context: withUsualTotal({ ...d.context, className, section, classFromNames: false }, data.choices), rows: rematch(d.rows, next) }));
        } else if (slot === "maxMarks") {
          const total = Number(normalise(v).match(/\d+/)?.[0]);
          if (!(total > 0)) return false;
          edit((d) => ({ ...d, context: { ...d.context, maxMarks: total, maxFrom: "said", maxChecked: true } }));
        } else edit((d) => ({ ...d, context: withUsualTotal({ ...d.context, [slot]: slot === "subject" ? heard.subject ?? v : heard.title ?? v.replace(/[.]+$/, "") }, data.choices) }));
        return true;
      },
    });
  }

  const type = testType(c.title);
  const differs = totalToConfirm(c, data.choices);
  const setTotal = (total: number) => edit((d) => ({ ...d, context: { ...d.context, maxMarks: total, maxFrom: "said", maxChecked: true }, rows: d.rows.map((r) => ({ ...r, maxMarks: null })) }));
  /** a name Voca heard that no student in view has */
  const isNew = (r: Row) => r.match.status !== "confident" && Boolean(r.spokenName) && !ROLL_NAME.test(r.spokenName)
    && !roster.some((x) => [x.name, x.name.split(" ")[0]].some((n) => n.toLowerCase() === r.spokenName.toLowerCase()));

  const facts = [
    ["class", "Class", c.className ? `${c.className} ${c.section ?? ""}`.trim() : ""], ["subject", "Subject", c.subject ?? ""],
    ["title", "Test name", c.title ?? ""], ["maxMarks", "Total marks", c.maxMarks ? String(c.maxMarks) : ""],
  ] as const;

  const saveSection = (k: keyof MeetingFields, next: string[]) => edit((d) => ({ ...d, meeting: { ...d.meeting, [k]: next.map((x) => x.trim()).filter(Boolean) } }));
  const addLine = (k: keyof MeetingFields) => line(MEETING_LABELS[k], draft.meeting[k], -1, (next) => saveSection(k, next));
  /** a whole section is edited at once, one point per line */
  const editSection = (k: keyof MeetingFields) => ask({
    sample: demo ? "We will review this together next week" : undefined,
    quotes: turnsBehind(draft.turns, draft.meeting[k]).map((i) => `${draft.turns[i].speaker}: ${draft.turns[i].text}`),
    onShow: () => onShow(draft.meeting[k]),
    title: MEETING_LABELS[k], value: draft.meeting[k].join("\n"), long: true,
    onSubmit: (v) => { saveSection(k, v.split(/\n+/)); return true; },
    onDelete: () => saveSection(k, []), deleteLabel: "Clear",
  });

  const person = draft.rows[0];
  const studentCard = draft.kind === "meeting" && (
    <button type="button" onClick={() => person && changeStudent(person)} className={`item flex w-full items-center gap-3 p-3 text-left ${person && student(person) ? "" : "!border-amber-400"}`}>
      <Avatar name={person ? student(person)?.name ?? person.spokenName : ""} size="h-10 w-10 text-xs" />
      <span className="flex-1"><span className="block font-semibold">{person && student(person)?.name || "Which student?"}</span><span className="text-xs text-black/55">Parent meeting</span></span>
      <span className="text-xs font-medium underline">{person && student(person) ? "Change" : "Choose"}</span>
    </button>
  );

  const whoInMeeting = draft.kind === "meeting" ? items.find((q) => q.kind === "who") : undefined;

  return (
    <div className="space-y-3">
      {/[\u0980-\u0DFF\u0600-\u06FF]/.test(sourceText(draft)) && (
        <p className="note-warn text-sm" role="alert">Voca cannot read this script yet. Your words are kept in the transcript. Say it again in English, Hindi or Hinglish.</p>
      )}
      {draft.kind === "class" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {facts.map(([slot, label, value]) => (
              <button type="button" key={slot} onClick={() => changeFact(slot, label, value)} className={`min-h-14 px-3 py-2 text-left ${value ? "item" : gap}`}>
                <span className="flex items-center justify-between text-[11px] text-black/50">{label}{value && <Icon name="edit" className="h-3 w-3" />}</span>
                <span className="block text-sm font-semibold">{value || "Missing"}</span>
                {slot === "maxMarks" && c.maxFrom === "usual" && type && <span className="block text-[10px] text-black/50">Usual for a {type}</span>}
                {slot === "class" && value && c.classFromNames && <span className="block text-[10px] text-black/50">From the student names</span>}
              </button>
            ))}
            <label className="item block min-h-14 px-3 py-2"><span className="block text-[11px] text-black/50">Test date</span>
              <input type="date" className="w-full bg-transparent text-sm font-semibold" max={new Date().toLocaleDateString("en-CA")} value={c.date ?? new Date().toLocaleDateString("en-CA")}
                onChange={(e) => edit((d) => ({ ...d, context: { ...d.context, date: e.target.value || undefined } }))} /></label>
          </div>
          {differs && (
            <div className="note-warn space-y-1.5 text-sm" role="group" aria-label="Check total marks">
              <p>You said out of <b>{differs.said}</b>. A {differs.type} is usually out of <b>{differs.usual}</b>.</p>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="chip chip-on !min-h-9 !text-xs" onClick={() => setTotal(differs.said)}>Keep {differs.said}</button>
                <button type="button" className="chip !min-h-9 !text-xs" onClick={() => setTotal(differs.usual)}>Use {differs.usual}</button>
              </div>
            </div>
          )}
          {draft.rows.map((r) => {
            const s = student(r);
            const mine = items.filter((q) => q.rowKey === r.key);
            const problem = mine.find((q) => q.kind === "marks" && q.id.startsWith("fix-"));
            const who = mine.find((q) => q.kind === "who");
            const duplicate = rowIssues(r, draft.rows, c).find((i) => i.text.includes("twice"));
            const label = s?.name ?? (r.spokenName || "Name not heard");
            const fresh = added.find((x) => x.rowKey === r.key && x.id === s?.id);
            const empty = SECTIONS.every(([key]) => !r[key]?.length);
            return (
              <article key={r.key} className={`item space-y-2 p-3 ${mine.length ? "!border-amber-400" : ""}`}>
                <div className="flex items-center gap-3">
                  <Avatar name={label} size="h-10 w-10 text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{label}</p>
                    {s ? <p className="text-xs text-black/50">Roll {s.rollNo}</p>
                      : <p className="text-xs font-semibold text-amber-800">{who?.question ?? "Please check"}</p>}
                    {s && <button type="button" onClick={() => (r.picked ? askAgain(r) : pickAnyone(r))} className="min-h-7 text-left text-xs text-black/55 underline">
                      {!r.picked ? "Change student" : r.spokenName ? `Heard “${r.spokenName}” · Change` : "Name not heard · Change"}</button>}
                  </div>
                  <button type="button" onClick={() => { const q = mine.find((x) => x.kind === "marks"); if (q) onGap(q); else onCard(r.key); }} aria-label={`Marks for ${label}`}
                    className={`min-h-12 min-w-16 rounded-xl px-2 text-center ${problem || (!r.absent && r.marks === null && mine.some((q) => q.kind === "marks")) ? gap : "border border-black/5 bg-white/80"}`}>
                    <span className="text-lg font-bold">{r.absent ? "Ab" : r.marks ?? "–"}</span>
                    {!r.absent && <span className="text-xs text-black/45">/{maxFor(r, c) ?? "?"}</span>}
                  </button>
                </div>
                {isNew(r) && draft.rows.some((x) => x.key !== r.key && student(x)) && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Merge cards">
                    {draft.rows.filter((x) => x.key !== r.key && student(x)).map((x) => <button type="button" key={x.key} className="chip chip-on !min-h-9 !text-xs" onClick={() => edit((d) => fixName(d, data, r.spokenName, student(x)!.name))}>Same as {student(x)!.name} · merge</button>)}
                  </div>
                )}
                {who && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={who.question}>
                    {who.options.filter((o) => o.value !== "remove").map((o) => (
                      <button type="button" key={o.value} className="chip !min-h-9 !text-xs" onClick={() => edit((d) => answerItem(d, data, who, o.value) ?? d)}>{o.label}</button>
                    ))}
                    <button type="button" className="chip !min-h-9 !text-xs" onClick={() => pickAnyone(r)}>{who.options.some((o) => o.value !== "remove") ? "Someone else" : "Choose student"}</button>
                    <button type="button" className="chip !min-h-9 !text-xs text-red-800" onClick={() => remove(r)}>Remove</button>
                  </div>
                )}
                {fresh && s && (
                  <p className="flex flex-wrap items-center gap-3 rounded-xl bg-lime/45 px-2.5 py-1 text-xs" role="status">
                    <span>Added to class {s.className} {s.section}</span>
                    <button type="button" className="min-h-8 font-semibold underline" onClick={() => undoAdd(fresh)}>Undo</button>
                    <button type="button" className="min-h-8 font-semibold underline" onClick={() => fixSpelling(s.id, s.name)}>Fix spelling</button>
                  </p>
                )}
                {isNew(r) && c.className && c.section && (
                  <button type="button" className="chip !min-h-9 !text-xs" onClick={() => addNew(r)}>+ Add {r.spokenName} as a new student in {c.className} {c.section}</button>
                )}
                {r.conflict && (
                  <div className="note-warn flex flex-wrap items-center gap-2 text-xs" role="group" aria-label={`Pick the mark for ${label}`}>
                    <span>Which mark is right?</span>
                    {[r.conflict.rules, r.conflict.ai].filter((v) => v !== null).map((v) => (
                      <button type="button" key={v} className="chip !min-h-8 !text-xs" onClick={() => setRow(r.key, { marks: v, conflict: undefined, check: undefined, notes: [], was: { conflict: r.conflict, check: r.check, marks: r.marks } })}>{v}</button>
                    ))}
                  </div>
                )}
                {r.check && !r.conflict && (
                  <div className="note-warn space-y-1.5 text-xs" role="group" aria-label={`Check ${label}`}>
                    <p>{r.check}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="chip !min-h-8 !text-xs" onClick={() => setRow(r.key, { check: undefined, notes: [], marks: r.suggest ?? r.marks, was: { check: r.check, marks: r.marks } })}>Yes, it&apos;s right</button>
                      <button type="button" className="chip !min-h-8 !text-xs" onClick={() => onCard(r.key)}>Change</button>
                      <button type="button" className="chip !min-h-8 !text-xs text-red-800" onClick={() => remove(r)}>Remove</button>
                    </div>
                  </div>
                )}
                {r.was && !r.check && !r.conflict && (
                  <p className="flex items-center gap-3 rounded-xl bg-lime/45 px-2.5 py-1 text-xs" role="status">Confirmed
                    <button type="button" className="min-h-8 font-semibold underline" onClick={() => setRow(r.key, { ...r.was, was: undefined })}>Undo</button></p>
                )}
                {problem && <p className="text-xs font-medium text-amber-800">{problem.question}</p>}
                {duplicate && <p className="note-block">{duplicate.text} <button type="button" className="font-semibold underline" onClick={() => edit((d) => mergeSame(d, data, r.key))}>Merge the two cards</button></p>}
                {r.notes.map((n) => <p key={n} className="text-xs text-amber-800">{n}</p>)}
                {/* the three questions are always shown, so a gap is as visible as an answer */}
                {SECTIONS.map(([key, title, tone]) => (key !== "observations" || r[key].length > 0) && (
                  <div key={key} className="flex w-full items-start gap-2">
                    <span className="w-20 shrink-0 pt-1.5 text-[11px] leading-tight text-black/50">{title}</span>
                    <span className="flex flex-1 flex-wrap gap-1">{(r[key] ?? []).map((text, i) => (
                      <span key={`${text}-${i}`} className={`flex items-center rounded-xl text-xs font-medium ${tone}`}>
                        <button type="button" className="py-1.5 pl-2.5 text-left" onClick={() => onCard(r.key)}>{text}</button>
                        <Delete label={text} onClick={() => drop(`Deleted “${text}”`, (d) => ({ ...d, rows: d.rows.map((x) => (x.key === r.key ? { ...x, [key]: (x[key] ?? []).filter((_, j) => j !== i) } : x)) }))} />
                      </span>
                    ))}{!r[key]?.length && <button type="button" className="pt-1.5 text-xs text-black/35" onClick={() => onCard(r.key)}>Not said · tap to add</button>}</span>
                  </div>
                ))}
                <button type="button" onClick={() => onCard(r.key)} aria-label={`Edit card for ${label}`} className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white/70 text-xs font-semibold">
                  <Icon name="mic" className="h-3.5 w-3.5" />{empty ? "Add feedback" : "Add or edit"}
                </button>
                <div className="flex justify-center gap-5 text-xs">
                  <button type="button" className="min-h-8 underline" onClick={() => pickAnyone(r)}>Change name</button>
                  <button type="button" className="min-h-8 text-red-800 underline" onClick={() => remove(r)}>Remove card</button>
                </div>
              </article>
            );
          })}
          {!draft.rows.length && (
            <section className="item space-y-2 p-3">
              <p className="text-sm text-black/55">No student was caught. Add one here, or continue the transcript, for example “Rahul got 18”.</p>
              <StudentFields />
            </section>
          )}
          <button type="button" className="btn btn-glass w-full" onClick={addCard}>+ Add a student</button>
        </>
      ) : (
        <>
          {studentCard}
          {person && whoInMeeting && (
            <div className="note-warn space-y-1.5 text-sm" role="group" aria-label="Choose the student">
              <p>{person.spokenName ? <>I heard <b>“{person.spokenName}”</b>, but could not match the name to your lists.</> : "No name was heard."}</p>
              <div className="flex flex-wrap gap-1.5">
                {whoInMeeting.options.map((o) => <button type="button" key={o.value} className="chip !min-h-9 !text-xs" onClick={() => edit((d) => answerItem(d, data, whoInMeeting, o.value) ?? d)}>{o.label}</button>)}
                <button type="button" className="chip !min-h-9 !text-xs" onClick={() => pickAnyone(person)}>Choose from the list</button>
                {isNew(person) && rankClasses(data).slice(0, 3).map((k) => <button type="button" key={k} className="chip !min-h-9 !text-xs" onClick={() => addNew(person, ...(k.split("-") as [string, string]))}>+ Add {person.spokenName} to {k.replace("-", " ")}</button>)}
              </div>
            </div>
          )}
          {Object.values(draft.meeting).some((v) => v.length) ? (
            <section className="item px-4 py-1"><MeetingSummary meeting={draft.meeting} onEdit={editSection} onDelete={(k, i) => drop(`Deleted “${draft.meeting[k][i]}”`, (d) => ({ ...d, meeting: { ...d.meeting, [k]: d.meeting[k].filter((_, j) => j !== i) } }))} /></section>
          ) : <p className="item p-3 text-sm text-black/55">Nothing to summarise yet. Continue the transcript, or add a line below.</p>}
              {items.filter((q) => q.kind === "step").map((q) => (
                <button type="button" key={q.id} onClick={() => onGap(q)} className={`block w-full px-3 py-2.5 text-left ${gap}`}><span className="block text-sm font-semibold">+ {q.question}</span><span className="text-xs">Not discussed. Tap to say it, pick one or skip.</span></button>
              ))}
              <button type="button" className="chip" onClick={() => ask({ title: "Add to which part?", options: (Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).map((k) => ({ label: MEETING_LABELS[k], value: k })), onSubmit: (k) => { if (!(k in MEETING_LABELS)) return false; setTimeout(() => addLine(k as keyof MeetingFields)); return true; } })}>+ Add a line</button>
        </>
      )}

      {(draft.general.length > 0) && (
        <section className="item p-3">
          <h3 className="text-xs font-semibold text-black/55">About the whole class (tap to edit)</h3>
          {draft.general.map((text, i) => (
            <div key={`${text}-${i}`} className="flex items-start gap-1">
              <button type="button" onClick={() => line("General note", draft.general, i, (next) => edit((d) => ({ ...d, general: next })))} className="min-w-0 flex-1 py-1 text-left text-sm">{text}</button>
              <Delete label={text} onClick={() => drop("Deleted a class note", (d) => ({ ...d, general: d.general.filter((_, j) => j !== i) }))} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
