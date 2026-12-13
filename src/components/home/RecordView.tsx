"use client";
import { RollName } from "@/components/RollName";
import Link from "next/link";
import type { Activity } from "@/lib/activity";
import { MEETING_LABELS } from "@/lib/nlu/ptm";
import { useStore } from "@/lib/store";
import type { MeetingFields, Session } from "@/lib/types";
import { Avatar } from "../Avatar";
import { Icon } from "../Icon";
import { TestEditor } from "../TestEditor";
import { CATEGORY } from "./EntryRow";

/** The words a record was made from. */
function Said({ notes }: { notes: Session[] }) {
  if (!notes.length) return null;
  return (
    <details className="item p-4">
      <summary className="cursor-pointer text-sm font-semibold">What was said</summary>
      {notes.map((n) => <p key={n.id} className="mt-2 text-sm whitespace-pre-line text-black/65">{n.transcript}</p>)}
    </details>
  );
}

/** Everything saved for one entry, full screen. */
export function RecordView({ entry, onClose }: { entry: Activity; onClose: () => void }) {
  const { data } = useStore();
  const test = data.assessments.find((a) => a.id === entry.id);
  const meeting = data.meetings.find((m) => m.id === entry.id);
  const records = data.records.filter((r) => r.assessmentId === entry.id);
  const student = (id: string) => data.students.find((s) => s.id === id);
  const date = new Date(`${entry.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const notes = data.sessions.filter((n) => test
    ? n.kind === "class" && n.title === `${test.subject} · ${test.title}` && records.some((r) => n.studentIds.includes(r.studentId))
    : meeting && n.kind === "meeting" && n.date === meeting.date && n.studentIds.includes(meeting.studentId));
  const stats = test && [["Class average", entry.score === null ? "–" : `${entry.score}%`], ["Total marks", test.maxMarks || "–"], ["Absent", records.filter((r) => r.absent).length]];

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-cream" role="dialog" aria-modal="true" aria-label={entry.title}>
      <div className="wash" aria-hidden />
      <div className="mx-auto max-w-md space-y-3 px-4 pt-3 pb-10 md:max-w-2xl">
        <button type="button" className="grid h-10 w-10 place-items-center rounded-full bg-white/70 shadow-sm" onClick={onClose} aria-label="Close record"><Icon name="back" className="h-4 w-4" /></button>
        <header>
          <span className={`tag ${CATEGORY[entry.category].tone}`}>{CATEGORY[entry.category].label}</span>
          <h1 className="h1 mt-2">{entry.title}</h1>
          <p className="text-sm text-black/55">{test ? `Class ${test.className} ${test.section} · ` : ""}{date}</p>
        </header>

        {stats && <dl className="grid grid-cols-3 gap-2">{stats.map(([label, value]) => <div key={label} className="item p-3"><dt className="text-[11px] text-black/55">{label}</dt><dd className="text-lg font-bold">{value}</dd></div>)}</dl>}

        {test && (
          <ul className="item divide-y divide-black/5">
            {records.map((r) => {
              const s = student(r.studentId);
              const points = [...r.strengths, ...r.improvements, ...(r.steps ?? []), ...r.observations];
              return s && (
                <li key={r.id}>
                  <Link href={`/students/${s.id}`} className="flex items-start gap-3 px-3.5 py-3">
                    <Avatar name={s.name} size="h-9 w-9 text-xs" />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold"><RollName student={s} /></span>{points.length > 0 && <span className="block text-xs text-black/55">{points.join(" · ")}</span>}</span>
                    <b className="shrink-0 text-sm">{r.absent ? "Absent" : r.marks ?? "–"}</b>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {meeting && (
          <>
            {(Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).filter((k) => meeting[k].length).map((k) => (
              <section key={k} className="item p-4">
                <h2 className="text-xs font-semibold text-black/55">{MEETING_LABELS[k]}</h2>
                <ul className="mt-1 space-y-1 pl-4 text-sm">{meeting[k].map((line, i) => <li key={i} className="list-disc">{line}</li>)}</ul>
              </section>
            ))}
            <Link href={`/students/${meeting.studentId}`} className="btn btn-glass w-full">Open {student(meeting.studentId)?.name.split(" ")[0]}&apos;s page</Link>
          </>
        )}

        <Said notes={notes} />
        {test && <TestEditor test={test} />}
      </div>
    </div>
  );
}
