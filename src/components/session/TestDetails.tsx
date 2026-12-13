// The test itself, on show from the first second of recording: heard from the words, or one tap.
import { useState } from "react";
import { rankClasses, rankSubjects, suggestTitles } from "@/lib/suggest";
import type { Context, Data } from "@/lib/types";

type Key = "class" | "subject" | "title" | "maxMarks";
const TOTALS = [25, 100, 40, 20, 50, 10];

export function TestDetails({ context: c, data, onChoose }: { context: Context; data: Data; onChoose: (change: Context) => void }) {
  const [open, setOpen] = useState<Key | null>(null);
  const fields: { key: Key; label: string; value: string; options: [string, Context][] }[] = [
    { key: "class", label: "Class", value: c.className ? `${c.className} ${c.section ?? ""}`.trim() : "",
      options: rankClasses(data, c).map((k) => [k.replace("-", " "), { className: k.split("-")[0], section: k.split("-")[1] }]) },
    { key: "subject", label: "Subject", value: c.subject ?? "", options: rankSubjects(data).map((s) => [s, { subject: s }]) },
    { key: "title", label: "Exam", value: c.title ?? "", options: suggestTitles(data, c).map((t) => [t, { title: t }]) },
    { key: "maxMarks", label: "Total marks", value: c.maxMarks ? `${c.maxMarks}${c.maxFrom === "usual" ? " · usual" : ""}` : "", options: TOTALS.map((n) => [String(n), { maxMarks: n, maxFrom: "said" }]) },
  ];
  const active = fields.find((f) => f.key === open);
  return (
    <div className="space-y-2" role="group" aria-label="Test details">
      <div className="grid grid-cols-2 gap-1.5">
        {fields.map((f) => (
          <button type="button" key={f.key} aria-expanded={open === f.key} onClick={() => setOpen(open === f.key ? null : f.key)}
            className={`min-h-12 rounded-2xl border px-3 py-1.5 text-left ${f.value ? "border-black/10 bg-lilac/55" : "border-dashed border-black/25 bg-white/70"}`}>
            <span className="block text-[11px] text-black/50">{f.label}</span>
            <span className={`block text-sm font-semibold ${f.value ? "" : "text-black/40"}`}>{f.value || "Say or tap"}</span>
          </button>
        ))}
      </div>
      {active && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Choose ${active.label.toLowerCase()}`}>
          {active.options.map(([label, change]) => <button type="button" key={label} className="chip !min-h-9 !text-xs" onClick={() => { onChoose(change); setOpen(null); }}>{label}</button>)}
        </div>
      )}
    </div>
  );
}
