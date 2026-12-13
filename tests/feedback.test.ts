import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "../src/lib/activities";
import { newDraft, openItems, organise } from "../src/lib/nlu/dialog";
import { seedData } from "../src/lib/seed";

const data = seedData();
const note = (said: string) => organise({ ...newDraft("class"), transcript: `Class 8 A maths unit test. ${said}` }, data);
const parts = (said: string) => {
  const [r] = note(said).rows;
  return { done: r.strengths.join(" | "), not: r.improvements.join(" | "), how: (r.steps ?? []).join(" | ") };
};

describe("what was done well, what was not, and how to improve", () => {
  it.each([
    ["Rahul did very well in partitions but not so well in subtraction.", /partitions/, /subtraction/, /^$/],
    ["Rahul did well in fractions. He did not do well in geometry. He should practise daily.", /fractions/, /geometry/, /practise daily/i],
    ["For Rahul, done well: algebra. Not done well: graphs. Improvement: practise graphs.", /algebra/i, /graphs/i, /practise graphs/i],
    ["Rahul's strength is mental maths. His weakness is long division.", /mental maths/i, /long division/i, /^$/],
    ["Rahul is able to solve sums quickly but forgets units.", /solve sums/i, /forgets units/i, /^$/],
  ])("%s", (said, done, not, how) => {
    const out = parts(said);
    expect(out.done).toMatch(done);
    expect(out.not).toMatch(not);
    expect(out.how).toMatch(how);
  });

  it("makes a card when no name was caught, and asks whose it is", () => {
    const d = note("Motel do I need to tell she did variable in partitions but not so well in subtractions");
    expect(d.rows).toHaveLength(1);
    expect(d.rows[0].improvements.join()).toMatch(/subtractions/);
    expect(openItems(d, data).some((q) => q.kind === "who")).toBe(true);
    expect(d.general.join()).not.toMatch(/subtractions/);
  });

  it("never takes a heading for a child's name", () => {
    expect(note("Improvement is to practise tables.").rows.map((r) => r.spokenName)).not.toContain("Improvement");
  });

  it("keeps all three on the saved record", () => {
    const d = note("Rahul did well in fractions. He did not do well in geometry. He should practise daily.");
    const record = ACTIVITIES.assessment.save(data, d, "2026-12-13").data.records.at(-1)!;
    expect([record.strengths.length, record.improvements.length, record.steps!.length]).toEqual([1, 1, 1]);
  });
});

describe("the same in a parent meeting", () => {
  it("separates what is going well from what is not", () => {
    const d = organise({ ...newDraft("meeting"), turns: [{ speaker: "Teacher", text: "Rahul did well in fractions but not so well in subtraction. He lacks confidence. He should practise daily." }] }, data);
    expect(d.meeting.strengths.join()).toMatch(/fractions/);
    expect(d.meeting.concerns.join(" | ")).toMatch(/subtraction.*confidence/);
    expect(d.meeting.feedback.join()).toMatch(/practise daily/);
  });
});

describe("a child introduced as a student", () => {
  const said = "this is about the midterm exam that is happening. happened and for student Arya the storage 26 out of 25. the bus got. the out of 75. I meant for student Arya";
  it("gets a card with the score, from the words as the mic heard them", () => {
    const d = organise({ ...newDraft("class"), transcript: said }, data);
    expect(d.rows.map((r) => [r.spokenName, r.marks])).toEqual([["Arya", 26]]);
    expect(d.general.join()).not.toMatch(/for student/);
  });
  it.each(["For student Arya, 18.", "Student Arya did very well in algebra.", "The student name is Arya and marks 18."])("%s", (line) => {
    expect(organise({ ...newDraft("class"), transcript: `Class 8 A maths. ${line}` }, data).rows.map((r) => r.spokenName)).toEqual(["Arya"]);
  });
});
