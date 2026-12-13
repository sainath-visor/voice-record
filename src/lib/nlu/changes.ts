// A plain list of what one recording changed, so the teacher can see it before accepting.
import type { Data, Draft } from "../types";
import { MEETING_LABELS } from "./ptm";

export function describeChanges(before: Draft, after: Draft, data: Data): string[] {
  const out: string[] = [];
  const name = (r: Draft["rows"][number]) => data.students.find((s) => s.id === r.match.studentId)?.name ?? r.spokenName;
  const c = after.context, was = before.context;
  if (c.className !== was.className || c.section !== was.section) out.push(`Class: ${c.className} ${c.section ?? ""}`.trim());
  if (c.subject !== was.subject) out.push(`Subject: ${c.subject}`);
  if (c.title !== was.title) out.push(`Test name: ${c.title}`);
  if (c.maxMarks !== was.maxMarks) out.push(`Total marks: ${c.maxMarks}`);
  for (const old of before.rows) if (!after.rows.some((r) => r.key === old.key)) out.push(`Removed ${old.spokenName}`);
  for (const r of after.rows) {
    const old = before.rows.find((x) => x.key === r.key);
    if (!old) { out.push(`Added ${name(r)}${r.marks !== null ? `: ${r.marks}` : ""}`); continue; }
    if (r.match.studentId && r.match.studentId !== old.match.studentId && old.match.status !== "confident") out.push(`${old.spokenName || "Student"} is ${name(r)}`);
    if (r.absent && !old.absent) out.push(`${name(r)}: absent`);
    else if (r.marks !== old.marks && r.marks !== null) out.push(`${name(r)}: ${r.marks} marks`);
    for (const key of ["strengths", "improvements", "steps", "observations"] as const)
      for (const line of r[key] ?? []) if (!old[key]?.includes(line)) out.push(`${name(r)}: ${line}`);
  }
  for (const key of Object.keys(MEETING_LABELS) as (keyof typeof MEETING_LABELS)[])
    for (const line of after.meeting[key]) if (!before.meeting[key].includes(line)) out.push(`${MEETING_LABELS[key]}: ${line}`);
  return out;
}
