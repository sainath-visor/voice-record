"use client";
import Link from "next/link";
import { useClass } from "@/components/ClassPicker";
import { average } from "@/lib/insights";
import { useStore } from "@/lib/store";

export default function AssessmentsPage() {
  const { data } = useStore();
  const { students, picker, selected } = useClass();
  const list = data.assessments.filter((a) => `${a.className}-${a.section}` === selected).sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject));
  return (
    <div className="space-y-3">
      <h1 className="h1">Assessments</h1>
      {picker}
      {!list.length && <p className="card text-slate-500">No assessments for this class yet.</p>}
      {list.map((a) => {
        const records = data.records.filter((r) => r.assessmentId === a.id);
        const avg = average(records.flatMap((r) => (r.marks === null ? [] : [(r.marks / a.maxMarks) * 100])));
        return (
          <details key={a.id} className="card">
            <summary className="cursor-pointer py-1">
              <span className="font-semibold">{a.subject} · {a.title}</span>
              <span className="block text-sm text-slate-500">{a.date} · {records.length} of {students.length} students · average {avg ?? "–"}%</span>
            </summary>
            <ul className="mt-2 divide-y divide-slate-100">
              {records.map((r) => {
                const s = students.find((x) => x.id === r.studentId);
                return s && (
                  <li key={r.id}><Link href={`/students/${s.id}`} className="block py-2">
                    <span className="flex justify-between"><span className="font-medium">{s.name}</span><b>{r.absent ? "Absent" : r.marks === null ? "–" : `${r.marks}/${a.maxMarks}`}</b></span>
                    <span className="text-xs text-slate-500">{[...r.strengths, ...r.improvements, ...r.observations].join(" · ")}</span>
                  </Link></li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
