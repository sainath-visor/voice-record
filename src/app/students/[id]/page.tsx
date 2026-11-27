"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Trend } from "@/components/Trend";
import { bySubject, history, topicPatterns } from "@/lib/insights";
import { MEETING_LABELS } from "@/lib/nlu/ptm";
import { useStore } from "@/lib/store";
import type { MeetingFields } from "@/lib/types";

export default function StudentProfile() {
  const { id } = useParams<{ id: string }>();
  const { data } = useStore();
  const student = data.students.find((s) => s.id === id);
  if (!student) return <p className="card">This student was not found. <Link className="font-semibold text-indigo-700" href="/students">Back to students</Link></p>;
  const points = history(data, id);
  const { recurring, improved } = topicPatterns(points);
  const newest = [...points].reverse();
  const meetings = data.meetings.filter((m) => m.studentId === id).reverse();
  const recent = (pick: "strengths" | "improvements" | "observations") =>
    [...new Map(newest.flatMap((p) => p.record[pick].map((text) => [text.toLowerCase(), { text, from: `${p.subject}, ${p.title}` }] as const))).values()].slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div><h1 className="h1">{student.name}</h1><p className="text-slate-500">Class {student.className}{student.section} · Roll {student.rollNo} · {student.id}</p></div>
        <Link href={`/parent/${id}`} className="chip flex items-center">Parent view</Link>
      </div>

      <section className="card space-y-2">
        <h2 className="h2">Patterns from saved records</h2>
        {!recurring.length && !improved.length && <p className="text-sm text-slate-500">Not enough records yet to show a pattern.</p>}
        {recurring.map((r) => <p key={r.subject + r.topic} className="note-warn">Recurring difficulty: <b>{r.topic}</b> in {r.subject}, noted in {r.count} assessments.</p>)}
        {improved.map((r) => <p key={r.subject + r.topic} className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Improvement: <b>{r.topic}</b> in {r.subject} was a difficulty earlier and is now noted as a strength.</p>)}
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        {bySubject(points).map((g) => (
          <section key={g.subject} className="card">
            <div className="flex justify-between"><h2 className="font-bold">{g.subject}</h2>
              <span className="text-sm text-slate-600">avg {g.average ?? "–"}%{g.change !== null && ` · ${g.change >= 0 ? "▲" : "▼"} ${Math.abs(g.change)}`}</span></div>
            <Trend points={g.points} label={g.subject} />
          </section>
        ))}
      </div>

      {([["strengths", "Strengths", "text-emerald-700"], ["improvements", "Areas of improvement", "text-amber-700"], ["observations", "Personal observations", "text-sky-700"]] as const).map(([key, title, tone]) => (
        <section key={key} className="card">
          <h2 className={`font-bold ${tone}`}>{title}</h2>
          {!recent(key).length && <p className="text-sm text-slate-400">Nothing recorded yet</p>}
          <ul>{recent(key).map((x) => <li key={x.text} className="py-1">{x.text}<span className="block text-xs text-slate-500">{x.from}</span></li>)}</ul>
        </section>
      ))}

      {meetings.length > 0 && (
        <section className="card space-y-3">
          <h2 className="h2">Parent-teacher meetings</h2>
          {meetings.map((m) => (
            <div key={m.id} className="border-t border-slate-100 pt-2">
              <p className="text-sm font-semibold text-slate-500">{m.date}</p>
              {(Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).filter((k) => m[k].length).map((k) => (
                <p key={k} className="text-sm"><b>{MEETING_LABELS[k]}:</b> {m[k].join(". ")}</p>
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="card overflow-x-auto">
        <h2 className="h2 mb-2">Assessment history</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="py-1">Date</th><th>Subject</th><th>Test</th><th className="text-right">Marks</th></tr></thead>
          <tbody>{newest.map((p) => <tr key={p.recordId} className="border-t border-slate-100"><td className="py-2">{p.date}</td><td>{p.subject}</td><td>{p.title}</td>
            <td className="text-right font-semibold">{p.record.absent ? "Absent" : p.marks === null ? "Not recorded" : `${p.marks}/${p.max}`}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}
