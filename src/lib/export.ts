// Saved marks as a spreadsheet file.
import type { Data } from "./types";

/** A cell that starts like a formula is quoted so a spreadsheet shows it as text. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r\n]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Every saved mark, one row each, for Excel or the school's own system. */
export function marksCsv(data: Data): string {
  const rows = data.records.flatMap((r) => {
    const s = data.students.find((x) => x.id === r.studentId), a = data.assessments.find((x) => x.id === r.assessmentId);
    return s && a ? [[`${a.className} ${a.section}`, s.rollNo, s.name, a.subject, a.title, a.date, r.absent ? "Absent" : r.marks ?? "", a.maxMarks || "", r.strengths.join("; "), r.improvements.join("; "), r.observations.join("; "), (r.steps ?? []).join("; ")]] : [];
  });
  return [["Class", "Roll", "Student", "Subject", "Test", "Date", "Marks", "Out of", "Done well", "Not done well", "Notes", "How to improve"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
