// A copy of everything on this device, to keep somewhere safe or move to another phone.
import type { Data } from "./types";

export const toBackup = (data: Data) => JSON.stringify({ app: "voca", savedAt: new Date().toISOString(), data }, null, 1);

/** The data in a backup file, or a sentence saying why it cannot be used. */
export function readBackup(text: string): Data | string {
  try {
    const file = JSON.parse(text);
    const d = file?.data;
    const lists = ["students", "assessments", "records", "meetings", "sessions", "drafts"];
    if (file?.app !== "voca" || d?.version !== 1 || !d.settings || !Array.isArray(d.settings.classes) || !lists.every((k) => Array.isArray(d[k])))
      return "This is not a Voca backup file.";
    return d as Data;
  } catch { return "This file could not be read."; }
}

/** A cell that starts like a formula is quoted so a spreadsheet shows it as text. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Every saved mark, one row each, for Excel or the school's own system. */
export function marksCsv(data: Data): string {
  const rows = data.records.flatMap((r) => {
    const s = data.students.find((x) => x.id === r.studentId), a = data.assessments.find((x) => x.id === r.assessmentId);
    return s && a ? [[`${a.className} ${a.section}`, s.rollNo, s.name, a.subject, a.title, a.date, r.absent ? "Absent" : r.marks ?? "", a.maxMarks || "", r.strengths.join("; "), r.improvements.join("; "), r.observations.join("; ")]] : [];
  });
  return [["Class", "Roll", "Student", "Subject", "Test", "Date", "Marks", "Out of", "Strengths", "Needs to improve", "Notes"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
