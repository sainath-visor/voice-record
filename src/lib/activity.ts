// The home screen's two lists, as structured entries: what was saved, and what is still a draft.
import { average } from "./insights";
import { sourceText } from "./nlu/dialog";
import { pickUp } from "./nlu/understand";
import type { Data, Draft, Session } from "./types";

export type Category = "test" | "meeting";
export interface Activity { id: string; category: Category; title: string; sub: string; date: string; score: number | null }

const classOf = (s?: { className: string; section: string }) => (s ? `Class ${s.className} ${s.section}` : "");

/** Saved tests and parent meetings for the teacher's classes, newest first. */
export function recentActivity(data: Data): Activity[] {
  // a later save is more recent than an earlier one on the same day
  const savedAt = (kind: Session["kind"], match: (n: Session) => boolean) => data.sessions.reduce((last, n, i) => (n.kind === kind && match(n) ? i : last), -1);
  const tests = data.assessments.filter((a) => data.settings.classes.includes(`${a.className}-${a.section}`)).map((a) => {
    const records = data.records.filter((r) => r.assessmentId === a.id);
    return { id: a.id, category: "test" as const, title: `${a.subject} · ${a.title}`, sub: `${classOf(a)} · ${records.length} student${records.length === 1 ? "" : "s"}`, date: a.date,
      score: average(records.flatMap((r) => (r.marks === null || !a.maxMarks ? [] : [(r.marks / a.maxMarks) * 100]))),
      order: savedAt("class", (n) => n.title === `${a.subject} · ${a.title}` && records.some((r) => n.studentIds.includes(r.studentId))) };
  });
  const meetings = data.meetings.map((m) => {
    const s = data.students.find((x) => x.id === m.studentId);
    const actions = m.actions.length;
    return { id: m.id, category: "meeting" as const, title: `Meeting with ${s?.name ?? "a student"}`, sub: `${classOf(s)} · ${actions ? `${actions} agreed action${actions > 1 ? "s" : ""}` : "No actions agreed"}`, date: m.date, score: null,
      order: savedAt("meeting", (n) => n.date === m.date && n.studentIds.includes(m.studentId)) };
  });
  return [...tests, ...meetings].sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order).map(({ order: _, ...entry }) => entry);
}

/** A draft named the same way as a saved entry, from what has been understood so far. */
export function describeDraft(d: Draft, data: Data): { category: Category; title: string; sub: string } {
  const made = d.organised ? d : null;
  const picked = pickUp(d, data);
  const meeting = (made?.kind ?? picked.kind) === "meeting";
  const names = made
    ? made.rows.map((r) => data.students.find((s) => s.id === r.match.studentId)?.name ?? r.spokenName).filter(Boolean)
    : picked.students.map((s) => s.name.replace(/\?$/, ""));
  if (meeting) return { category: "meeting", title: `Parent meeting · ${names[0] ?? "student not named"}`, sub: sourceText(d) ? "Conversation captured" : "" };
  const c = made?.context;
  const cls = c ? (c.className ? `Class ${c.className} ${c.section ?? ""}`.trim() : "") : picked.details.find((x) => x.startsWith("Class ")) ?? "";
  const test = c ? c.title ?? "" : picked.details.find((x) => /test|term|exam|quiz|assignment/i.test(x)) ?? "";
  return { category: "test", title: test ? [test, cls].filter(Boolean).join(" · ") : cls ? `${cls} update` : "Class update", sub: [c?.subject, names.length ? `${names.length} student${names.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ") };
}
