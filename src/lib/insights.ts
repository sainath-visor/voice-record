// Every insight here is counted from saved records. Nothing is generated or guessed.
import type { AssessmentRecord, Data, Student } from "./types";

export const TOPIC_WORDS = ["algebra", "geometry", "fractions", "word problems", "mensuration", "arithmetic", "diagrams", "chemical reactions", "numericals", "biology concepts", "lab work", "grammar", "reading comprehension", "essay writing", "spelling", "vocabulary", "poetry", "reading", "writing", "handwriting", "problem solving", "calculation"];

export function topicsIn(text: string): string[] {
  const t = text.toLowerCase().replace(/-/g, " ");
  const found = TOPIC_WORDS.filter((w) => t.includes(w));
  return found.filter((w) => !found.some((o) => o !== w && o.includes(w)));
}

export interface Point { recordId: string; subject: string; title: string; date: string; percent: number | null; marks: number | null; max: number; record: AssessmentRecord }

export function history(data: Data, studentId: string): Point[] {
  const byId = new Map(data.assessments.map((a) => [a.id, a]));
  return data.records.filter((r) => r.studentId === studentId).flatMap((r) => {
    const a = byId.get(r.assessmentId);
    return a ? [{ recordId: r.id, subject: a.subject, title: a.title, date: a.date, max: a.maxMarks, marks: r.marks, percent: r.marks === null || !a.maxMarks ? null : Math.round((r.marks / a.maxMarks) * 100), record: r }] : [];
  }).sort((x, y) => x.date.localeCompare(y.date));
}

export const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

export function bySubject(points: Point[]) {
  return [...new Set(points.map((p) => p.subject))].sort().map((subject) => {
    const list = points.filter((p) => p.subject === subject);
    const scores = list.flatMap((p) => (p.percent === null ? [] : [p.percent]));
    return { subject, points: list, average: average(scores), change: scores.length > 1 ? scores[scores.length - 1] - scores[scores.length - 2] : null };
  });
}

/** A topic is recurring after two mentions as a difficulty; improved when it later shows up as a strength. */
export function topicPatterns(points: Point[]) {
  const recurring: { topic: string; subject: string; count: number }[] = [];
  const improved: { topic: string; subject: string }[] = [];
  for (const { subject, points: list } of bySubject(points)) {
    const seen = new Map<string, { count: number; lastWeak: number; lastStrong: number }>();
    list.forEach((p, i) => {
      const mark = (items: string[], weak: boolean) => new Set(items.flatMap(topicsIn)).forEach((topic) => {
        const e = seen.get(topic) ?? { count: 0, lastWeak: -1, lastStrong: -1 };
        if (weak) { e.count++; e.lastWeak = i; } else e.lastStrong = i;
        seen.set(topic, e);
      });
      mark([...p.record.improvements, ...(p.record.steps ?? [])], true);
      mark(p.record.strengths, false);
      // "has improved in fractions" counts as progress on fractions
    });
    for (const [topic, e] of seen) {
      if (e.count > 0 && e.lastStrong > e.lastWeak) improved.push({ topic, subject });
      else if (e.count >= 2) recurring.push({ topic, subject, count: e.count });
    }
  }
  return { recurring: recurring.sort((a, b) => b.count - a.count), improved };
}

export function needsAttention(data: Data, students: Student[]) {
  return students.flatMap((s) => {
    const reasons: string[] = [];
    for (const g of bySubject(history(data, s.id))) {
      const last = [...g.points].reverse().find((p) => p.percent !== null);
      if (last && last.percent! < 50) reasons.push(`${g.subject}: ${last.percent}% in ${last.title}`);
      else if (g.change !== null && g.change <= -15) reasons.push(`${g.subject}: down ${-g.change} points`);
    }
    return reasons.length ? [{ student: s, reasons }] : [];
  }).sort((a, b) => b.reasons.length - a.reasons.length);
}

export function commonDifficulties(data: Data, students: Student[]) {
  const counts = new Map<string, { topic: string; subject: string; students: Set<string> }>();
  for (const s of students) {
    for (const p of history(data, s.id)) {
      for (const topic of [...p.record.improvements, ...(p.record.steps ?? [])].flatMap(topicsIn)) {
        const key = `${p.subject}:${topic}`;
        const e = counts.get(key) ?? { topic, subject: p.subject, students: new Set<string>() };
        e.students.add(s.id);
        counts.set(key, e);
      }
    }
  }
  return [...counts.values()].map((e) => ({ topic: e.topic, subject: e.subject, count: e.students.size })).sort((a, b) => b.count - a.count);
}

/** Average percentage per assessment name, oldest first. Used for the trend line. */
export function testTrend(points: Point[]) {
  const groups = new Map<string, { label: string; date: string; values: number[] }>();
  for (const p of points) {
    if (p.percent === null) continue;
    const g = groups.get(p.title) ?? { label: p.title, date: p.date, values: [] };
    g.values.push(p.percent);
    if (p.date > g.date) g.date = p.date;
    groups.set(p.title, g);
  }
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-5).map((g) => ({ label: g.label, value: average(g.values)! }));
}

export function studentsWithDifficulty(data: Data, students: Student[], subject: string, topic: string) {
  return students.filter((s) => history(data, s.id).some((p) => p.subject === subject && [...p.record.improvements, ...(p.record.steps ?? [])].flatMap(topicsIn).includes(topic)));
}
