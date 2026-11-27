"use client";
import Link from "next/link";
import { useState } from "react";
import { useClass } from "@/components/ClassPicker";
import { average, history } from "@/lib/insights";
import { useStore } from "@/lib/store";

export default function StudentsPage() {
  const { data } = useStore();
  const { students, picker } = useClass();
  const [query, setQuery] = useState("");
  const shown = students.filter((s) => s.name.toLowerCase().includes(query.toLowerCase())).sort((a, b) => a.rollNo - b.rollNo);
  return (
    <div className="space-y-3">
      <h1 className="h1">Students</h1>
      {picker}
      <input className="field" placeholder="Search by name" aria-label="Search students" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="grid gap-2 md:grid-cols-2">
        {shown.map((s) => {
          const avg = average(history(data, s.id).flatMap((p) => p.percent ?? []));
          return (
            <li key={s.id}><Link href={`/students/${s.id}`} className="card flex items-center justify-between">
              <span><span className="block font-semibold">{s.name}</span><span className="text-sm text-slate-500">Roll {s.rollNo}</span></span>
              <span className={`text-lg font-bold ${avg !== null && avg < 50 ? "text-amber-700" : "text-slate-700"}`}>{avg === null ? "New" : `${avg}%`}</span>
            </Link></li>
          );
        })}
      </ul>
    </div>
  );
}
