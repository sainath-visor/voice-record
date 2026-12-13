import { describe, expect, it } from "vitest";
import { ACTIVITIES, savePlan } from "../src/lib/activities";
import { answerItem, newDraft, openItems, organise } from "../src/lib/nlu/dialog";
import { matchName } from "../src/lib/nlu/match";
import { forgetAlias, moveRecord } from "../src/lib/records";
import { seedData } from "../src/lib/seed";
import type { Data, Draft } from "../src/lib/types";

const data = seedData();
const HEAD = "Class 8 A maths unit test 3 out of 25. ";
const read = (said: string, d: Data = data) => organise({ ...newDraft("class"), transcript: HEAD + said }, d);
const id = (name: string) => data.students.find((s) => s.name === name)!.id;
const tap = (d: Draft, answer: string, from = data) => answerItem(d, from, openItems(d, from).find((q) => q.kind === "who" || q.kind === "check")!, answer)!;
const save = (d: Draft, from = data) => ACTIVITIES.assessment.save(from, d, "2026-12-13");
const ready = (d: Draft) => savePlan(d).ready.map((r) => [r.match.studentId, r.marks]);

describe("a close name is asked, never guessed", () => {
  it.each(["Neha got 17.", "Roshan got 12.", "Kavita got 16.", "Rahul Verma got 18."])("%s", (said) => {
    expect(ready(read(said))).toEqual([]);
  });

  it("asks when two names on the list sound alike, even if one was said exactly", () => {
    const roster = ["Aman Tiwari", "Amaan Khan"].map((name, i) => ({ id: name, name, className: "8", section: "A", rollNo: i + 1 }));
    expect(matchName("Aman", roster)).toMatchObject({ status: "check", studentId: null, candidates: ["Aman Tiwari", "Amaan Khan"] });
  });
});

describe("a tap is saved to that student, and remembered", () => {
  const picked = tap(read("Kavita got 16."), "Kavya Shetty");
  const saved = save(picked).data;

  it("writes the record to the chosen student", () => {
    expect(saved.records.filter((r) => !data.records.includes(r)).map((r) => [r.studentId, r.marks])).toEqual([[id("Kavya Shetty"), 16]]);
  });
  it("does not ask the same thing next time, until the teacher forgets it", () => {
    expect(ready(read("Kavita got 20.", saved))).toEqual([[id("Kavya Shetty"), 20]]);
    expect(ready(read("Kavita got 20.", forgetAlias(saved, id("Kavya Shetty"), "kavita")))).toEqual([]);
  });
  it("never learns another student's real name", () => {
    const after = save(tap(read("Neha got 17."), "Sneha Patil")).data;
    expect(after.students.flatMap((s) => s.aliases ?? [])).toEqual([]);
  });
  it("can be moved after saving, but not onto an existing result", () => {
    const record = saved.records.find((r) => !data.records.includes(r))!;
    const moved = moveRecord(saved, record.id, id("Riya Gupta")) as Data;
    expect(moved.records.find((r) => r.id === record.id)!.studentId).toBe(id("Riya Gupta"));
    const two = save(read("Rahul got 1. Priya got 2.")).data;
    const rahul = two.records.filter((r) => !data.records.includes(r))[0];
    expect(typeof moveRecord(two, rahul.id, id("Priya Nair"))).toBe("string");
  });
});

describe("a mark with no name", () => {
  it("asks who it was, and saves it only after a tap", () => {
    const d = read("got 22. Priya got 18.");
    expect(ready(d)).toEqual([[id("Priya Nair"), 18]]);
    const who = openItems(d, data).find((q) => q.kind === "who")!;
    expect(who.question).toBe("Which student was this about?");
    expect(ready(answerItem(d, data, who, "Rahul Sharma")!)).toContainEqual([id("Rahul Sharma"), 22]);
  });
  it("does not mistake the test details for a mark", () => {
    expect(read("Rahul got 18. Total marks 25. 14 students.").rows).toHaveLength(1);
  });
});

describe("unclear marks wait for a tap", () => {
  it.each([
    "Rahul got 18. Remove Rahul.", "Rahul got 18. got 20. Rahul got 21.", "Rahul... um... he... 18.", "Rahul got 30.",
  ])("%s", (said) => expect(ready(read(said))).toEqual([]));

  it("keeps the unsure card in the draft and saves the rest", () => {
    const out = save(read("Priya got 22. Rahul la 18 gun milale."));
    expect(out.studentIds).toEqual([id("Priya Nair")]);
    expect(out.remaining!.rows).toHaveLength(1);
  });
  it("uses the heard number once the teacher says yes", () => {
    expect(ready(tap(read("Rahul... um... he... 18."), "yes"))).toEqual([[id("Rahul Sharma"), 18]]);
  });
  it("offers both marks when two were said without sorry", () => {
    const d = read("Priya got 22. He got 18.");
    expect(openItems(d, data).find((q) => q.kind === "check")!.options.map((o) => o.value)).toEqual(["22", "18"]);
    expect(ready(tap(d, "22"))).toEqual([[id("Priya Nair"), 22]]);
  });
});

describe("take-backs", () => {
  it.each([
    ["Rahul got 18. Sorry, I meant Rohan.", "Rohan Das", 18],
    ["Rahul got 18. No, Rohan.", "Rohan Das", 18],
    ["Rahul got 18. Not Rahul, it was Rohan.", "Rohan Das", 18],
    ["Rahul got 18. Oh sorry, that is Rohan's mark.", "Rohan Das", 18],
    ["Rahul got 18. Change that to 16.", "Rahul Sharma", 16],
    ["Rahul 18 nahi 16.", "Rahul Sharma", 16],
    ["Rahul ka 16 karo.", "Rahul Sharma", 16],
    ["राहुल को अठारह। माफ़ कीजिए, सोलह।", "Rahul Sharma", 16],
  ] as const)("%s", (said, who, marks) => expect(ready(read(said))).toEqual([[id(who), marks]]));

  it.each([
    ["All present except Rahul.", "Rahul Sharma"], ["प्रिया आज नहीं आई।", "Priya Nair"],
  ])("%s", (said, who) => expect(read(said).rows).toMatchObject([{ absent: true, match: { studentId: id(who) } }]));

  it("reads a shared and a compared mark", () => {
    expect(ready(read("Rahul got 18, same for Priya."))).toEqual([[id("Rahul Sharma"), 18], [id("Priya Nair"), 18]]);
    expect(ready(read("Rahul is better than Priya, he got 18."))).toEqual([[id("Rahul Sharma"), 18]]);
  });
});
