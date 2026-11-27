"use client";
import Link from "next/link";
import { average, history, needsAttention } from "@/lib/insights";
import { useStore } from "@/lib/store";

export default function Home() {
  const { data, role, reset } = useStore();
  const mine = data.students.filter((s) => role === "admin" || data.settings.classes.includes(`${s.className}-${s.section}`));
  const attention = needsAttention(data, mine);
  const classes = [...new Set(mine.map((s) => `${s.className}-${s.section}`))].sort();
  const recent = [...data.assessments].filter((a) => classes.includes(`${a.className}-${a.section}`)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{role === "admin" ? "School overview" : `Namaste, ${data.settings.teacher}`}</h1>
        <p className="text-slate-500">{mine.length} students in {classes.length} class{classes.length === 1 ? "" : "es"}</p>
      </div>

      {!data.settings.setupDone && (
        <Link href="/setup" className="card block border-indigo-300 bg-indigo-50">
          <p className="font-bold text-indigo-800">Set up your classes →</p>
          <p className="text-sm text-indigo-900">Pick classes and subjects, then load your student list. Demo data is already filled in.</p>
        </Link>
      )}

      {role === "teacher" && (
        <Link href="/capture" className="flex items-center gap-4 rounded-3xl bg-indigo-600 p-5 text-white shadow-lg">
          <span className="text-5xl" aria-hidden>🎙️</span>
          <span><span className="block text-xl font-bold">Speak your notes</span><span className="text-indigo-100">Test marks, feedback or a parent meeting</span></span>
        </Link>
      )}
      {role === "teacher" && data.draft?.transcript && (
        <Link href="/capture" className="note-warn block font-semibold">You have an unsaved session. Tap to continue.</Link>
      )}

      {role === "admin" && (
        <section className="card overflow-x-auto">
          <h2 className="h2 mb-2">Classes</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th className="py-1">Class</th><th>Students</th><th>Tests</th><th>Average</th><th>With written feedback</th></tr></thead>
            <tbody>
              {classes.map((c) => {
                const students = mine.filter((s) => `${s.className}-${s.section}` === c);
                const points = students.flatMap((s) => history(data, s.id));
                const covered = points.filter((p) => p.record.strengths.length || p.record.improvements.length || p.record.observations.length).length;
                return <tr key={c} className="border-t border-slate-100"><td className="py-2 font-semibold">{c.replace("-", " ")}</td><td>{students.length}</td>
                  <td>{data.assessments.filter((a) => `${a.className}-${a.section}` === c).length}</td>
                  <td>{average(points.flatMap((p) => p.percent ?? [])) ?? "–"}%</td><td>{points.length ? Math.round((covered / points.length) * 100) : 0}%</td></tr>;
              })}
            </tbody>
          </table>
          <button className="btn mt-3 border border-red-200 text-red-700" onClick={() => { if (confirm("Delete all changes on this device and restore the demo school?")) reset(); }}>Reset demo data</button>
        </section>
      )}

      <section className="card">
        <h2 className="h2 mb-2">Needs your attention ({attention.length})</h2>
        {!attention.length && <p className="text-sm text-slate-500">No student has a low or falling latest score.</p>}
        <ul className="divide-y divide-slate-100">
          {attention.slice(0, 5).map(({ student, reasons }) => (
            <li key={student.id}><Link href={`/students/${student.id}`} className="block py-2">
              <span className="font-semibold">{student.name}</span> <span className="text-sm text-slate-500">{student.className}{student.section}</span>
              <span className="block text-sm text-amber-800">{reasons.join(" · ")}</span></Link></li>
          ))}
        </ul>
        {attention.length > 5 && <Link href="/insights" className="text-sm font-semibold text-indigo-700">See insights →</Link>}
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Recent assessments</h2>
        <ul className="space-y-1 text-sm">
          {recent.map((a) => <li key={a.id} className="flex justify-between gap-2"><span>Class {a.className}{a.section} · {a.subject} · {a.title}</span><span className="shrink-0 text-slate-500">{a.date}</span></li>)}
        </ul>
      </section>

      {role === "teacher" && <Link href="/setup" className="btn btn-soft w-full">⚙️ Classes, roster and language</Link>}
    </div>
  );
}
