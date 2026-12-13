import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "../src/lib/activities";
import { newDraft, organise } from "../src/lib/nlu/dialog";
import * as records from "../src/lib/records";
import { seedData } from "../src/lib/seed";

const data = seedData();
const record = data.records[0];
const test = data.assessments.find((a) => a.id === record.assessmentId)!;

describe("fixing saved records", () => {
  it("accepts only marks that fit", () => {
    expect([records.readMark("18", 25), records.readMark("", 25), records.readMark("30", 25), records.readMark("x", 25)]).toEqual([18, null, undefined, undefined]);
  });
  it("edits and deletes one result", () => {
    expect(records.updateRecord(data, record.id, { marks: 5, absent: true }).records[0]).toMatchObject({ absent: true, marks: null });
    expect(records.deleteRecord(data, record.id).records).toHaveLength(data.records.length - 1);
  });
  it("edits a test but refuses a total below a saved mark", () => {
    const change = { title: "Renamed", subject: test.subject, date: "2026-12-01", maxMarks: test.maxMarks };
    expect((records.updateAssessment(data, test.id, change) as typeof data).assessments.find((a) => a.id === test.id)!.title).toBe("Renamed");
    expect(records.updateAssessment(data, test.id, { ...change, maxMarks: 1 })).toContain("cannot be lower");
  });
  it("removes a student with everything that is theirs", () => {
    const next = records.removeStudent(data, record.studentId);
    expect(next.students.some((s) => s.id === record.studentId)).toBe(false);
    expect([...next.records, ...next.meetings].some((x) => x.studentId === record.studentId)).toBe(false);
  });
  it("adds a student with the next roll number", () => {
    const made = records.addStudent(data, "Zubin Mehta", "8", "A");
    expect(made.data.students.at(-1)).toMatchObject({ id: made.id, rollNo: 15 });
  });
  it("saves a test on the chosen date with a readable name", () => {
    const d = organise({ ...newDraft("class"), transcript: "Class 8 A maths out of 25. Rahul got 18." }, data);
    const saved = ACTIVITIES.assessment.save(data, { ...d, context: { ...d.context, date: "2026-12-01" } }, "2026-12-12").data;
    expect(saved.assessments.at(-1)).toMatchObject({ date: "2026-12-01", title: "Untitled test (1 Dec)" });
    const again = ACTIVITIES.assessment.save(saved, { ...d, context: { ...d.context, date: "2026-12-01" } }, "2026-12-12").data;
    expect(again.assessments.at(-1)!.title).toBe("Untitled test (1 Dec, 2)");
  });
});

describe("roll numbers", () => {
  it("slot a new name in alphabetically", () => {
    const made = records.addStudent(seedData(), "Arya Menon", "7", "A");
    const names = made.data.students.filter((s) => s.className === "7" && s.section === "A").sort((a, b) => a.rollNo - b.rollNo).map((s) => s.name);
    expect(names.slice(0, 4)).toEqual(["Aditi Rao", "Arjun Pillai", "Arya Menon", "Bhavya Jain"]);
  });
});
