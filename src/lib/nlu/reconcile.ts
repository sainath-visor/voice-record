// The built-in reader stays in charge. The AI is a second listener: it may fill in feedback,
// but a mark the two do not agree on is never chosen for the teacher.
import type { Context, Draft, HeardStudent, Row, Student } from "../types";
import { toRow } from "./index";

export function reconcile(draft: Draft, ai: { context: Context; heard: HeardStudent[] }, roster: Student[]): Draft {
  const context = { ...ai.context, ...draft.context };
  const theirs = ai.heard.map((h) => toRow(h, roster));
  if (!draft.rows.length) return { ...draft, context, rows: theirs, engine: "ai" };
  const rows: Row[] = draft.rows.map((row) => {
    const other = theirs.find((r) => (row.match.studentId && r.match.studentId === row.match.studentId) || r.spokenName.toLowerCase() === row.spokenName.toLowerCase());
    // the AI heard other students but gave this one no mark: it may have been taken back
    if (!other) return ai.heard.length && row.marks !== null ? { ...row, check: row.check ?? "Please check this student's mark." } : row;
    const next: Row = { ...row,
      strengths: row.strengths.length ? row.strengths : other.strengths,
      improvements: row.improvements.length ? row.improvements : other.improvements,
      observations: row.observations.length || row.strengths.length || row.improvements.length ? row.observations : other.observations };
    if (row.absent !== other.absent) next.notes = [...row.notes, `This student may have been ${other.absent ? "absent" : "present"}. Please check.`];
    else if (!row.absent && other.marks !== null && other.marks !== row.marks) next.conflict = { rules: row.marks, ai: other.marks };
    return next;
  });
  // a student only the AI found is shown, but has to be confirmed
  const extra = theirs.filter((r) => r.match.studentId && !rows.some((x) => x.match.studentId === r.match.studentId || x.spokenName.toLowerCase() === r.spokenName.toLowerCase()))
    .map((r): Row => ({ ...r, match: { ...r.match, status: "check" }, notes: ["Please check this name. It was not clearly heard."] }));
  return { ...draft, context, rows: [...rows, ...extra], engine: "ai" };
}
