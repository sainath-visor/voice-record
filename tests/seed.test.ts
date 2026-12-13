import { describe, expect, it } from "vitest";
import { average, history, needsAttention, topicPatterns, topicsIn } from "../src/lib/insights";
import { seedData } from "../src/lib/seed";

const data = seedData();
const assessments = new Map(data.assessments.map((a) => [a.id, a]));
const SUBJECT_TOPICS: Record<string, string[]> = {
  Mathematics: ["algebra", "geometry", "fractions", "word problems", "mensuration"],
  Science: ["diagrams", "chemical reactions", "numericals", "biology concepts", "lab work"],
  English: ["grammar", "reading comprehension", "essay writing", "spelling", "vocabulary"],
  Hindi: ["grammar", "essay writing", "reading", "poetry", "spelling"],
};
const percent = (name: string, subject: string) => {
  const id = data.students.find((s) => s.name === name)!.id;
  return history(data, id).filter((p) => p.subject === subject).map((p) => p.percent!);
};

describe("the demo school", () => {
  it("only comments on topics of that subject", () => {
    for (const r of data.records) {
      const { subject } = assessments.get(r.assessmentId)!;
      for (const text of [...r.strengths, ...r.improvements]) for (const t of topicsIn(text)) expect(SUBJECT_TOPICS[subject], `${subject}: ${text}`).toContain(t);
    }
  });

  it("never praises and faults one topic on the same test, or faults a near-full paper", () => {
    for (const r of data.records) {
      const good = r.strengths.flatMap(topicsIn);
      for (const t of r.improvements.flatMap(topicsIn)) expect(good).not.toContain(t);
      if (r.marks! / assessments.get(r.assessmentId)!.maxMarks >= 0.9) expect(r.improvements).toEqual([]);
    }
  });

  it("gives every student their own remark", () => {
    const notes = data.records.flatMap((r) => r.observations);
    expect(notes).toHaveLength(data.students.length);
    expect(new Set(notes).size).toBe(notes.length);
  });

  it("does not give a whole class the same feedback", () => {
    for (const a of data.assessments) {
      const lines = data.records.filter((r) => r.assessmentId === a.id).map((r) => [...r.strengths, ...r.improvements].join("|"));
      expect(new Set(lines).size, a.id).toBeGreaterThanOrEqual(lines.length * 0.7);
    }
  });

  it("matches what the sample voices say", () => {
    const rahul = percent("Rahul Sharma", "Mathematics");
    expect(Math.max(...rahul) - Math.min(...rahul)).toBeLessThanOrEqual(8);
    expect(average(percent("Priya Nair", "Science"))).toBeGreaterThanOrEqual(85);
  });

  it("has something to show in trends and attention lists", () => {
    expect(needsAttention(data, data.students).length).toBeGreaterThan(3);
    expect(needsAttention(data, data.students).length).toBeLessThan(data.students.length / 2);
    expect(data.students.some((s) => topicPatterns(history(data, s.id)).improved.length)).toBe(true);
  });
});
