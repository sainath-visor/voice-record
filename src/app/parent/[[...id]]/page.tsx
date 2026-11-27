"use client";
import { useParams, useRouter } from "next/navigation";
import { Trend } from "@/components/Trend";
import { bySubject, history, topicPatterns } from "@/lib/insights";
import { useStore } from "@/lib/store";

/** What a parent or student sees: one child, plain words, no class comparisons or internal flags. */
export default function ParentView() {
  const params = useParams<{ id?: string[] }>();
  const router = useRouter();
  const { data, role } = useStore();
  const student = data.students.find((s) => s.id === params.id?.[0]) ?? data.students.find((s) => s.id === "S8A01") ?? data.students[0];
  const points = history(data, student.id);
  const { improved, recurring } = topicPatterns(points);
  const feedback = [...points].reverse().filter((p) => p.record.strengths.length || p.record.improvements.length || p.record.observations.length).slice(0, 6);
  const meetings = data.meetings.filter((m) => m.studentId === student.id).reverse();

  return (
    <div className="space-y-4">
      {role === "parent" && (
        <label className="block"><span className="label">Demo: choose a child (a real parent would see only their own)</span>
          <select className="field" value={student.id} onChange={(e) => router.push(`/parent/${e.target.value}`)}>
            {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.className}{s.section}</option>)}
          </select></label>
      )}
      <div><h1 className="h1">{student.name}’s progress</h1><p className="text-slate-500">Class {student.className} {student.section}</p></div>

      {(improved.length > 0 || recurring.length > 0) && (
        <section className="card space-y-1">
          {improved.map((x) => <p key={x.topic + x.subject}>🌱 Getting better at <b>{x.topic}</b> ({x.subject})</p>)}
          {recurring.map((x) => <p key={x.topic + x.subject}>🎯 Needs more practice in <b>{x.topic}</b> ({x.subject})</p>)}
        </section>
      )}
      {bySubject(points).map((g) => <section key={g.subject} className="card"><h2 className="font-bold">{g.subject}</h2><Trend points={g.points} label={g.subject} /></section>)}

      <section className="card space-y-3">
        <h2 className="h2">Teacher’s feedback</h2>
        {!feedback.length && <p className="text-slate-500">No feedback yet.</p>}
        {feedback.map((p) => (
          <div key={p.recordId} className="border-t border-slate-100 pt-2">
            <p className="font-semibold">{p.subject} · {p.title} {p.marks !== null && <span className="text-slate-500">({p.marks}/{p.max})</span>}</p>
            {p.record.strengths.map((t) => <p key={t} className="text-sm">⭐ {t}</p>)}
            {p.record.improvements.map((t) => <p key={t} className="text-sm">🎯 {t}</p>)}
            {p.record.observations.map((t) => <p key={t} className="text-sm">📝 {t}</p>)}
          </div>
        ))}
      </section>

      {meetings.length > 0 && (
        <section className="card">
          <h2 className="h2">What we agreed at meetings</h2>
          {meetings.map((m) => <div key={m.id} className="mt-2 text-sm"><b>{m.date}</b>{[...m.actions, ...m.followUps].map((t) => <p key={t}>✅ {t}</p>)}</div>)}
        </section>
      )}

      <section className="card">
        <h2 className="h2 mb-1">All assessments</h2>
        {[...points].reverse().map((p) => <p key={p.recordId} className="flex justify-between border-t border-slate-100 py-2 text-sm"><span>{p.subject} · {p.title}</span><b>{p.record.absent ? "Absent" : p.marks === null ? "–" : `${p.marks}/${p.max}`}</b></p>)}
      </section>
    </div>
  );
}
