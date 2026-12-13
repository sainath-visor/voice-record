"use client";
import { RollName } from "@/components/RollName";
import { average } from "@/lib/insights";
import { useStore } from "@/lib/store";
import type { Assessment } from "@/lib/types";
import { Item, Line } from "./Item";
import { TestEditor } from "./TestEditor";

/** A test card that opens to show every student's marks. */
export function TestItem({ test }: { test: Assessment }) {
  const { data } = useStore();
  const records = data.records.filter((r) => r.assessmentId === test.id);
  const avg = average(records.flatMap((r) => (r.marks === null || !test.maxMarks ? [] : [(r.marks / test.maxMarks) * 100])));
  const date = new Date(`${test.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <Item title={`${test.subject} · ${test.title}`} sub={`Class ${test.className} ${test.section} · ${date} · ${records.length} students`} right={<b>{avg === null ? "–" : `${avg}%`}</b>}>
      <p className="mb-1 text-xs text-black/55">{test.maxMarks ? `Marks out of ${test.maxMarks}.` : "Total marks not given."} Tap a student to open their page.</p>
      {records.map((r) => {
        const s = data.students.find((x) => x.id === r.studentId);
        return s && <Line key={r.id} href={`/students/${s.id}`} left={<RollName student={s} />} right={r.absent ? "Absent" : r.marks ?? "–"} />;
      })}
      <TestEditor test={test} />
    </Item>
  );
}
