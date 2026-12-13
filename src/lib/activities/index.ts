// Every classroom activity plugs in here. Attendance or class observations would add
// an entry with its own readiness rule and save step; capture and storage stay the same.
import type { ActivityId, Data, Draft, Row } from "../types";
import { rowIssues } from "../nlu/review";
import { ROLL_NAME } from "../nlu/match";
import { formatTurns } from "../nlu/conversation";
import { testType, usualFor } from "../defaults";
import { rankClasses } from "../suggest";

export interface Activity {
  id: ActivityId;
  label: string;
  hint: string;
  example: string;
  blockers: (draft: Draft) => string[];
  save: (data: Data, draft: Draft, today: string) => { data: Data; message: string; studentIds: string[]; remaining: Draft | null };
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Keeps the original words beside whatever they produced. */
/**
 * Remembers how the mic wrote a name once the teacher has said who it was, so it is not asked again.
 * A word that is some student's real name is never remembered as another's.
 */
function learnNames(data: Data, rows: Row[]): Data["students"] {
  let students = data.students;
  for (const r of rows) {
    const said = r.spokenName.trim().toLowerCase();
    if (!r.picked || !r.match.studentId || said.length < 3 || ROLL_NAME.test(said)) continue;
    if (data.students.some((s) => s.name.toLowerCase() === said || s.name.toLowerCase().split(" ")[0] === said)) continue;
    students = students.map((s) => {
      const others = (s.aliases ?? []).filter((a) => a !== said);
      if (s.id === r.match.studentId) return { ...s, aliases: [...others, said] };
      return s.aliases?.includes(said) ? { ...s, aliases: others } : s;
    });
  }
  return students;
}

function keepSource(data: Data, draft: Draft, today: string, title: string, studentIds: string[]): Data["sessions"] {
  return [...data.sessions, { id: uid("N"), date: today, kind: draft.kind, title, transcript: [draft.kind === "meeting" ? formatTurns(draft.turns) : draft.transcript, ...(draft.answers.length ? ["", "Added on the summary screen:", ...draft.answers] : [])].join("\n"), general: draft.general, studentIds }];
}

export interface SavePlan {
  /** cards that can be saved now */
  ready: Row[];
  /** cards that stay in the draft, because saving them could put wrong data on a student */
  held: { row: Row; reason: string }[];
  /** details left empty, and what happens to them. None of these stop a save. */
  gaps: string[];
}

export function savePlan(d: Draft): SavePlan {
  const ready: Row[] = [], held: SavePlan["held"] = [];
  for (const row of d.rows) {
    const problem = rowIssues(row, d.rows, d.context).find((i) => i.level === "block");
    if (problem || !row.match.studentId) held.push({ row, reason: problem?.text ?? "Student not chosen." });
    else ready.push(row);
  }
  const gaps: string[] = [];
  if (!d.context.title?.trim()) gaps.push("No test name: it will be saved as “Untitled test”.");
  if (!d.context.subject) gaps.push("No subject: it will be saved under “General”.");
  if (ready.some((r) => r.marks !== null && !r.maxMarks) && !d.context.maxMarks) gaps.push("No total marks: marks are saved without a percentage.");
  const unmarked = ready.filter((r) => !r.absent && r.marks === null).length;
  if (unmarked && ready.some((r) => r.marks !== null)) gaps.push(`${unmarked} student${unmarked > 1 ? "s have" : " has"} no marks: only their feedback is saved.`);
  return { ready, held, gaps };
}

/** "Untitled test (12 Dec)", then "(12 Dec, 2)": readable, and never the name of an earlier one. */
function untitled(data: Data, date: string): string {
  const day = new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  for (let n = 1; ; n++) {
    const title = `Untitled test (${day}${n > 1 ? `, ${n}` : ""})`;
    if (!data.assessments.some((a) => a.title === title)) return title;
  }
}

const assessment: Activity = {
  id: "assessment",
  label: "Student assessment",
  hint: "Say the class, subject and test, then each student's marks and feedback.",
  example: "Class 8 section A, Mathematics, Unit Test 2. Rahul scored 18 out of 25. He is good at algebra but needs to improve geometry. Priya scored 22. Excellent performance and good problem solving skills.",
  // only one thing stops a save: there is no card that can safely go to a student
  blockers: (d) => (savePlan(d).ready.length ? [] : [d.rows.length ? "Choose at least one student to save." : "No students yet."]),
  save: (data, draft, today) => {
    const { ready, held } = savePlan(draft);
    const c = draft.context;
    const subject = c.subject ?? "General";
    // an unnamed test gets a unique name, so it can never overwrite another unnamed one
    const date = c.date ?? today;
    const title = c.title?.trim() || untitled(data, date);
    const student = (r: Row) => data.students.find((s) => s.id === r.match.studentId)!;
    const merge = (a: string[] = [], b: string[]) => [...new Set([...a, ...b])];
    let assessments = data.assessments, records = data.records;
    const choices = [...(data.choices ?? [])];
    const type = testType(title);
    // records belong to the class each student is in
    for (const key of new Set(ready.map((r) => `${student(r).className}-${student(r).section}`))) {
      const [className, section] = key.split("-");
      const rows = ready.filter((r) => `${student(r).className}-${student(r).section}` === key);
      const same = assessments.find((a) => a.className === className && a.section === section && a.subject === subject && a.title.toLowerCase() === title.toLowerCase());
      // a total of 0 means "not given"
      const maxMarks = (c.maxFrom === "usual" ? same?.maxMarks || c.maxMarks : c.maxMarks) ?? same?.maxMarks ?? rows.find((r) => r.maxMarks)?.maxMarks ?? 0;
      const target = { ...(same ?? { id: uid("A"), className, section, subject, title, date }), maxMarks };
      // only a new test teaches anything, so saving the rest of a draft does not count twice
      if (!same) {
        choices.push({ slot: "class", value: key, subject, date: today, suggested: rankClasses(data, { subject })[0] });
        choices.push({ slot: "subject", value: subject, date: today });
        if (type && maxMarks) choices.push({ slot: "maxMarks", value: String(maxMarks), testType: type, subject, date: today, suggested: String(usualFor(data.choices, type).value) });
      }
      assessments = same ? assessments.map((a) => (a.id === same.id ? target : a)) : [...assessments, target];
      const ids = rows.map((r) => r.match.studentId!);
      // adding to a saved test never erases earlier marks or feedback
      const incoming = rows.map((r) => {
        const old = records.find((x) => x.assessmentId === target.id && x.studentId === r.match.studentId);
        return { id: old?.id ?? uid("R"), assessmentId: target.id, studentId: r.match.studentId!, marks: r.absent ? null : r.marks ?? old?.marks ?? null, absent: r.absent,
          strengths: merge(old?.strengths, r.strengths), improvements: merge(old?.improvements, r.improvements), observations: merge(old?.observations, r.observations), steps: merge(old?.steps, r.steps ?? []) };
      });
      records = [...records.filter((x) => !(x.assessmentId === target.id && ids.includes(x.studentId))), ...incoming];
    }
    const ids = ready.map((r) => r.match.studentId!);
    // whatever was held back stays as a draft, with the same test details so it joins this test later
    const remaining: Draft | null = held.length
      ? { ...draft, stage: "review", context: { ...c, subject: c.subject, title }, rows: held.map((h) => h.row), savedIds: [...draft.savedIds, ...ids], updatedAt: new Date().toISOString() }
      : null;
    return {
      studentIds: ids, remaining,
      message: `Saved ${ids.length} student record${ids.length > 1 ? "s" : ""} for ${subject}, ${title}.`,
      data: { ...data, choices, students: learnNames(data, ready), assessments, records, sessions: keepSource(data, draft, today, `${subject} · ${title}`, ids) },
    };
  },
};

const ptm: Activity = {
  id: "ptm",
  label: "Parent-teacher meeting",
  hint: "Say whose parent you met, then what you discussed and agreed.",
  example: "I met Rahul's mother today for a parent teacher meeting. His maths performance has been steady this term. He is very good at algebra. His mother said she is worried about his screen time. I suggested daily geometry practice. We agreed that the parents will limit mobile use. Follow up after two weeks.",
  blockers: (d) => {
    const out: string[] = [];
    if (d.rows[0]?.match.status !== "confident") out.push("Confirm which student this meeting is about.");
    if (!Object.values(d.meeting).some((v) => v.length)) out.push("The summary is empty.");
    return out;
  },
  save: (data, draft, today) => {
    const studentId = draft.rows[0].match.studentId!;
    return { studentIds: [studentId], remaining: null, message: "Meeting summary saved.", data: { ...data, students: learnNames(data, draft.rows.slice(0, 1)), sessions: keepSource(data, draft, today, "Parent meeting", [studentId]), meetings: [...data.meetings, { id: uid("M"), studentId, date: today, ...draft.meeting }] } };
  },
};

export const ACTIVITIES: Record<ActivityId, Activity> = { assessment, ptm };
