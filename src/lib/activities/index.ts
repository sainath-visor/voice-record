// Every classroom activity plugs in here. Attendance or class observations would add
// an entry with its own readiness rule and save step; capture and storage stay the same.
import type { ActivityId, Data, Draft } from "../types";
import { rowIssues } from "../nlu/review";

export interface Activity {
  id: ActivityId;
  label: string;
  hint: string;
  example: string;
  blockers: (draft: Draft) => string[];
  save: (data: Data, draft: Draft, today: string) => { data: Data; message: string; studentIds: string[] };
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const assessment: Activity = {
  id: "assessment",
  label: "Student assessment",
  hint: "Say the class, subject and test, then each student's marks and feedback.",
  example: "Class 8 section A, Mathematics, Unit Test 2. Rahul scored 18 out of 25. He is good at algebra but needs to improve geometry. Priya scored 22. Excellent performance and good problem solving skills.",
  blockers: (d) => {
    if (!d.rows.length) return ["No students yet."];
    const missing: string[] = [];
    if (!d.context.title?.trim()) missing.push("Enter the assessment name.");
    if (!d.context.maxMarks && d.rows.some((r) => r.marks !== null && r.maxMarks === null)) missing.push("Enter the maximum marks.");
    else if (!d.context.maxMarks && !d.rows.some((r) => r.maxMarks)) missing.push("Enter the maximum marks.");
    return [...missing, ...new Set(d.rows.flatMap((r) => rowIssues(r, d.rows, d.context).filter((i) => i.level === "block").map((i) => `${r.spokenName}: ${i.text}`)))];
  },
  save: (data, draft, today) => {
    const c = draft.context;
    const same = data.assessments.find((a) => a.className === c.className && a.section === c.section && a.subject === c.subject && a.title.toLowerCase() === c.title!.toLowerCase());
    const target = same ?? { id: uid("A"), className: c.className!, section: c.section!, subject: c.subject!, title: c.title!, maxMarks: c.maxMarks ?? draft.rows.find((r) => r.maxMarks)!.maxMarks!, date: today };
    const ids = draft.rows.map((r) => r.match.studentId!);
    const incoming = draft.rows.map((r) => {
      const old = data.records.find((x) => x.assessmentId === target.id && x.studentId === r.match.studentId);
      const merge = (a: string[] = [], b: string[]) => [...new Set([...a, ...b])];
      // adding to a saved test never erases earlier marks or feedback
      return {
        id: old?.id ?? uid("R"), assessmentId: target.id, studentId: r.match.studentId!,
        marks: r.absent ? null : r.marks ?? old?.marks ?? null, absent: r.absent,
        strengths: merge(old?.strengths, r.strengths), improvements: merge(old?.improvements, r.improvements), observations: merge(old?.observations, r.observations),
      };
    });
    const updatedTarget = { ...target, maxMarks: c.maxMarks ?? target.maxMarks };
    return {
      studentIds: ids,
      message: `Saved ${ids.length} student record${ids.length > 1 ? "s" : ""} for ${target.subject}, ${target.title}.`,
      data: {
        ...data,
        assessments: same ? data.assessments.map((a) => (a.id === same.id ? updatedTarget : a)) : [...data.assessments, updatedTarget],
        records: [...data.records.filter((x) => !(x.assessmentId === target.id && ids.includes(x.studentId))), ...incoming],
      },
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
    return { studentIds: [studentId], message: "Meeting summary saved.", data: { ...data, meetings: [...data.meetings, { id: uid("M"), studentId, date: today, ...draft.meeting }] } };
  },
};

export const ACTIVITIES: Record<ActivityId, Activity> = { assessment, ptm };
