"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";

/** The class the user is looking at, starting with the first class they teach. */
export function useClass() {
  const { data } = useStore();
  const classes = [...new Set(data.students.map((s) => `${s.className}-${s.section}`))].sort();
  const [selected, setSelected] = useState(data.settings.classes.find((c) => classes.includes(c)) ?? classes[0]);
  const students = data.students.filter((s) => `${s.className}-${s.section}` === selected);
  const picker = (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Class">
      {classes.map((c) => <button key={c} className={`chip shrink-0 ${c === selected ? "chip-on" : ""}`} aria-pressed={c === selected} onClick={() => setSelected(c)}>Class {c.replace("-", " ")}</button>)}
    </div>
  );
  return { students, picker, selected };
}
