import { describe, expect, it } from "vitest";
import { seedData } from "../src/lib/seed";
import { numberByName } from "../src/lib/rolls";
import { answerItem, newDraft, openItems, organise } from "../src/lib/nlu/dialog";

const base = seedData();
const data = { ...base, students: numberByName(base.students) };
const roll = (n: number) => data.students.find((s) => s.className === "8" && s.section === "A" && s.rollNo === n)!;
const named = (name: string) => data.students.find((s) => s.name === name)!;
const read = (transcript: string, d = data) => organise({ ...newDraft("class"), transcript }, d);
const marks = (transcript: string) => read(transcript).rows.map((r) => [r.match.studentId, r.marks]);

describe("sentences the deck promises", () => {
  it("finds a child by roll number, with no stray class note", () => {
    const draft = read("Class 8 A. Roll number 6 got 12");
    expect(draft.rows.map((r) => [r.match.studentId, r.marks])).toEqual([[roll(6).id, 12]]);
    expect(draft.general).toEqual([]);
  });

  it("asks for the class when only a roll number is said, then places the mark", () => {
    const draft = read("Roll number 6 got 12");
    expect(draft.general).toEqual([]);
    expect(draft.rows[0]).toMatchObject({ marks: 12, match: { studentId: null } });
    const ask = openItems(draft, data).find((q) => q.slot === "class")!;
    const done = answerItem(draft, data, ask, "Class 8 section A")!;
    expect(done.rows[0].match.studentId).toBe(roll(6).id);
  });

  it("uses the only class a teacher has for a roll number", () => {
    const one = { ...data, settings: { ...data.settings, classes: ["8-A"] } };
    expect(read("Roll number 6 got 12", one).rows[0].match.studentId).toBe(roll(6).id);
  });

  it("separates praise from advice said in one breath", () => {
    const [row] = read("Rahul got 18 good in algebra needs practice in geometry").rows;
    expect(row.strengths).toEqual(["Good in algebra"]);
    expect(row.improvements).toEqual(["Needs practice in geometry"]);
  });

  it("reads Hinglish number words and surnames", () => {
    const rahul = named("Rahul Sharma").id;
    expect(marks("Class 8 A. Rahul ko attharah mile")).toEqual([[rahul, 18]]);
    expect(marks("Class 8 A. Rahul ne attharah number liye")).toEqual([[rahul, 18]]);
    expect(marks("Class 8 A. Sharma ko bees mile")).toEqual([[rahul, 20]]);
    expect(marks("Class 8 A. Rahul ko das mile")).toEqual([[rahul, 10]]);
  });

  it("still treats Das as a surname", () => {
    expect(marks("Class 8 A. Ananya Das got 21")).toEqual([[named("Ananya Das").id, 21]]);
  });
});
