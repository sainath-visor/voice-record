"use client";
import Link from "next/link";
import { useClass } from "@/components/ClassPicker";
import { average, bySubject, commonDifficulties, history, needsAttention } from "@/lib/insights";
import { useStore } from "@/lib/store";

export default function InsightsPage() {
  const { data } = useStore();
  const { students, picker } = useClass();
  const points = students.flatMap((s) => history(data, s.id));
  const subjects = bySubject(points);
  const difficulties = commonDifficulties(data, students).slice(0, 6);
  const attention = needsAttention(data, students);
  return (
    <div className="space-y-4">
      <h1 className="h1">Insights</h1>
      {picker}
      <p className="text-sm text-slate-500">Counted from {points.length} saved records. Nothing here is guessed.</p>

      <section className="card space-y-2">
        <h2 className="h2">Class average by subject</h2>
        {subjects.map((g) => {
          const value = average(g.points.flatMap((p) => p.percent ?? [])) ?? 0;
          return (
            <div key={g.subject}>
              <div className="flex justify-between text-sm"><span>{g.subject}</span><b>{value}%</b></div>
              <div className="h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-indigo-600" style={{ width: `${value}%` }} /></div>
            </div>
          );
        })}
        {!subjects.length && <p className="text-sm text-slate-500">No records yet.</p>}
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Common difficulties</h2>
        {difficulties.map((d) => <p key={d.subject + d.topic} className="flex justify-between border-t border-slate-100 py-2 text-sm"><span><b>{d.topic}</b> · {d.subject}</span><span>{d.count} of {students.length} students</span></p>)}
        {!difficulties.length && <p className="text-sm text-slate-500">None recorded.</p>}
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Students needing attention</h2>
        <p className="text-xs text-slate-500">Latest score under 50%, or down 15 points or more.</p>
        {attention.map(({ student, reasons }) => (
          <Link key={student.id} href={`/students/${student.id}`} className="block border-t border-slate-100 py-2">
            <b>{student.name}</b><span className="block text-sm text-amber-800">{reasons.join(" · ")}</span>
          </Link>
        ))}
        {!attention.length && <p className="py-2 text-sm">No one right now.</p>}
      </section>
    </div>
  );
}
