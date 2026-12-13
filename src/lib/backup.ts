// A copy of everything on this device, to keep somewhere safe or move to another phone.
import type { Data } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const isObject = (v: any) => typeof v === "object" && v !== null && !Array.isArray(v);
const has = (v: any, keys: string, ok: (x: any) => boolean) => keys.split(" ").every((k) => ok(v[k]));
const text = (x: any) => typeof x === "string";
const num = (x: any) => typeof x === "number";
const texts = (x: any) => Array.isArray(x) && x.every(text);
const every = (list: any, ok: (v: any) => boolean) => Array.isArray(list) && list.every((v) => isObject(v) && ok(v));

/** Every entry is checked, because one bad entry would stop the app opening. */
const usable = (d: any) =>
  isObject(d.settings) && text(d.settings.teacher) && text(d.settings.language) && has(d.settings, "classes subjects", texts)
  && every(d.students, (s) => has(s, "id name className section", text) && num(s.rollNo))
  && every(d.assessments, (a) => has(a, "id className section subject title date", text) && num(a.maxMarks))
  && every(d.records, (r) => has(r, "id assessmentId studentId", text) && (r.marks === null || num(r.marks)) && typeof r.absent === "boolean" && has(r, "strengths improvements observations", texts))
  && every(d.meetings, (m) => has(m, "id studentId date", text) && has(m, "progress strengths concerns feedback actions followUps", texts) && (m.home === undefined || texts(m.home)))
  && every(d.sessions, (s) => has(s, "id date title transcript", text) && has(s, "general studentIds", texts))
  && every(d.drafts, (n) => has(n, "id transcript", text) && has(n, "context meeting", isObject) && has(n, "answers savedIds general skipped", texts)
    && every(n.turns, (t) => text(t.text)) && every(n.rows, (r) => isObject(r.match) && text(r.spokenName) && has(r, "strengths improvements observations notes", texts)));
/* eslint-enable @typescript-eslint/no-explicit-any */

export const toBackup = (data: Data) => JSON.stringify({ app: "voca", savedAt: new Date().toISOString(), data }, null, 1);

/** The data in a backup file, or a sentence saying why it cannot be used. */
export function readBackup(text: string): Data | string {
  try {
    const file = JSON.parse(text);
    const d = file?.data;
    if (file?.app !== "voca" || d?.version !== 1 || !usable(d))
      return "This is not a Voca backup file, or it is damaged.";
    return d as Data;
  } catch { return "This file could not be read."; }
}

/** A cell that starts like a formula is quoted so a spreadsheet shows it as text. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r\n]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Every saved mark, one row each, for Excel or the school's own system. */
export function marksCsv(data: Data): string {
  const rows = data.records.flatMap((r) => {
    const s = data.students.find((x) => x.id === r.studentId), a = data.assessments.find((x) => x.id === r.assessmentId);
    return s && a ? [[`${a.className} ${a.section}`, s.rollNo, s.name, a.subject, a.title, a.date, r.absent ? "Absent" : r.marks ?? "", a.maxMarks || "", r.strengths.join("; "), r.improvements.join("; "), r.observations.join("; ")]] : [];
  });
  return [["Class", "Roll", "Student", "Subject", "Test", "Date", "Marks", "Out of", "Strengths", "Needs to improve", "Notes"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
