// Fixing what has already been saved. Pure functions: each returns new data and touches nothing else.
import { numberByName } from "./rolls";
import type { AssessmentRecord, Assessment, Data } from "./types";

/** null means the mark cannot be used. An empty box means "no mark". */
export function readMark(value: string, max: number): number | null | undefined {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && (!max || n <= max) ? n : undefined;
}

export const updateRecord = (d: Data, id: string, change: { marks: number | null; absent: boolean } & Partial<Pick<AssessmentRecord, "strengths" | "improvements" | "steps" | "observations">>): Data =>
  ({ ...d, records: d.records.map((r) => (r.id === id ? { ...r, ...change, absent: change.absent, marks: change.absent ? null : change.marks } : r)) });

/** A test with no students left is removed too. */
export function deleteRecord(d: Data, id: string): Data {
  const records = d.records.filter((r) => r.id !== id);
  return { ...d, records, assessments: d.assessments.filter((a) => records.some((r) => r.assessmentId === a.id)) };
}

export function updateAssessment(d: Data, id: string, change: Pick<Assessment, "title" | "subject" | "date" | "maxMarks">): Data | string {
  if (!change.title.trim() || !change.subject.trim() || !change.date) return "Give the test a name, a subject and a date.";
  const highest = Math.max(0, ...d.records.filter((r) => r.assessmentId === id).map((r) => r.marks ?? 0));
  if (change.maxMarks && change.maxMarks < highest) return `A student already has ${highest}, so the total cannot be lower.`;
  return { ...d, assessments: d.assessments.map((a) => (a.id === id ? { ...a, ...change, title: change.title.trim() } : a)) };
}

export const deleteAssessment = (d: Data, id: string): Data =>
  ({ ...d, assessments: d.assessments.filter((a) => a.id !== id), records: d.records.filter((r) => r.assessmentId !== id) });

export const deleteMeeting = (d: Data, id: string): Data => ({ ...d, meetings: d.meetings.filter((m) => m.id !== id) });

export const renameStudent = (d: Data, id: string, name: string): Data =>
  name.trim() ? { ...d, students: numberByName(d.students.map((s) => (s.id === id ? { ...s, name: name.trim() } : s))) } : d;

export function addStudent(d: Data, name: string, className: string, section: string): { data: Data; id: string } {
  const rollNo = Math.max(0, ...d.students.filter((s) => s.className === className && s.section === section).map((s) => s.rollNo)) + 1;
  const id = `S${className}${section}-${Date.now().toString(36)}-${rollNo}`;
  return { id, data: { ...d, students: numberByName([...d.students, { id, name: name.trim(), className, section, rollNo }]) } };
}

/** Removes the child and their marks and meetings. Cards in drafts go back to "who is this?". */
export function removeStudent(d: Data, id: string): Data {
  let next = d;
  for (const r of d.records.filter((x) => x.studentId === id)) next = deleteRecord(next, r.id);
  return {
    ...next,
    students: numberByName(next.students.filter((s) => s.id !== id)),
    meetings: next.meetings.filter((m) => m.studentId !== id),
    sessions: next.sessions.map((n) => ({ ...n, studentIds: n.studentIds.filter((x) => x !== id) })),
    drafts: next.drafts.map((draft) => ({ ...draft, rows: draft.rows.map((r) => (r.match.studentId === id ? { ...r, match: { status: "unknown" as const, studentId: null, candidates: [] } } : r)) })),
  };
}

/** A mark saved on the wrong child is moved, not typed again. Returns a message when it cannot be. */
export function moveRecord(d: Data, id: string, studentId: string): Data | string {
  const record = d.records.find((r) => r.id === id);
  if (!record) return "That result is no longer there.";
  if (d.records.some((r) => r.assessmentId === record.assessmentId && r.studentId === studentId)) return "That student already has a result for this test.";
  return { ...d, records: d.records.map((r) => (r.id === id ? { ...r, studentId } : r)) };
}

export const moveMeeting = (d: Data, id: string, studentId: string): Data =>
  ({ ...d, meetings: d.meetings.map((m) => (m.id === id ? { ...m, studentId } : m)) });

export const forgetAlias = (d: Data, studentId: string, alias: string): Data =>
  ({ ...d, students: d.students.map((s) => (s.id === studentId ? { ...s, aliases: s.aliases?.filter((a) => a !== alias) } : s)) });
