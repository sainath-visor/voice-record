// Each does what it is better at. The AI sorts the words into feedback; the built-in reader
// stays in charge of names and marks, and a mark the two disagree on is never chosen for the teacher.
import type { Context, Draft, HeardStudent, Row, Student } from "../types";
import { toRow } from "./index";

export function reconcile(draft: Draft, ai: { context: Context; heard: HeardStudent[] }, roster: Student[]): Draft {
  // the model fills in a class or test name even when none was said, so only these two are taken from it
  const { subject, maxMarks } = ai.context;
  const context: Context = { ...(subject && { subject }), ...(maxMarks && { maxMarks }), ...draft.context };
  const theirs = ai.heard.map((h) => toRow(h, roster));
  if (!draft.rows.length) return { ...draft, context, rows: theirs, engine: "ai" };
  const rows: Row[] = draft.rows.map((row) => {
    const other = theirs.find((r) => (row.match.studentId && r.match.studentId === row.match.studentId) || r.spokenName.toLowerCase() === row.spokenName.toLowerCase());
    // the AI heard other students but gave this one no mark: it may have been taken back
    if (!other) return ai.heard.length && row.marks !== null ? { ...row, check: row.check ?? "Please check this student's mark." } : row;
    // taken as a whole, so one point cannot show up twice under two headings
    const sorted = [other.strengths, other.improvements, other.observations, other.steps ?? []].some((l) => l.length);
    const next: Row = sorted
      ? { ...row, strengths: other.strengths, improvements: other.improvements, observations: other.observations, steps: other.steps ?? [] }
      : { ...row };
    if (row.absent !== other.absent) next.notes = [...row.notes, `This student may have been ${other.absent ? "absent" : "present"}. Please check.`];
    else if (!row.absent && other.marks !== null && other.marks !== row.marks) next.conflict = { rules: row.marks, ai: other.marks };
    return next;
  });
  // a student only the AI found is shown, but has to be confirmed
  const extra = theirs.filter((r) => r.match.studentId && !rows.some((x) => x.match.studentId === r.match.studentId || x.spokenName.toLowerCase() === r.spokenName.toLowerCase()))
    .map((r): Row => ({ ...r, match: { ...r.match, status: "check" }, notes: ["Please check this name. It was not clearly heard."] }));
  return { ...draft, context, rows: [...rows, ...extra], engine: "ai" };
}
