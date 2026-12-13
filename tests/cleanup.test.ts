import { describe, expect, it } from "vitest";
import { applyEdit, changedSince, reconcile, records } from "../src/lib/nlu/reconcile";
import { fixName, newDraft, organise, rematch } from "../src/lib/nlu/dialog";
import { seedData } from "../src/lib/seed";
import { toRow } from "../src/lib/nlu";
import type { Cleaned, Draft, Student } from "../src/lib/types";

const roster: Student[] = [{ id: "s1", name: "Rahul Sharma", className: "8", section: "A", rollNo: 1 }, { id: "s2", name: "Priya Nair", className: "8", section: "A", rollNo: 2 }];
const heard = (spokenName: string, more: Partial<Cleaned> = {}): Cleaned => ({ spokenName, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], steps: [], notes: [], ...more });
const note = (...rows: Cleaned[]): Draft => ({ ...newDraft("class"), rows: rows.map((r) => toRow(r, roster)), general: ["uh so yeah the thing is", 'Not added to anyone: "Everyone got 5". Say each mark with the student\'s name.'] });

describe("AI cleanup of the sorted note", () => {
  const draft = note(heard("Rahul", { marks: 18, observations: ["haan so like code"], strengths: ["algebra good is"] }), heard("Basically"));
  const [rahul, junk] = draft.rows;
  const reply = [heard("Rahul", { id: rahul.key, marks: 18, strengths: ["Good at algebra"] }), heard("Basically", { id: junk.key, notAStudent: true })];

  it("sends the sorted cards and notes, by card id", () => {
    expect(records(draft)).toMatchObject({ general: draft.general, students: [{ id: rahul.key, marks: 18 }, { id: junk.key }] });
  });
  it("cleans points, drops junk cards and notes, and keeps warnings", () => {
    const out = reconcile(draft, { context: {}, heard: reply, general: [] }, roster);
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0]).toMatchObject({ key: rahul.key, marks: 18, strengths: ["Good at algebra"], observations: [] });
    expect(out.general).toEqual([draft.general[1]]);
  });
  it("never changes a mark or assigns a name by itself", () => {
    const d = { ...note(heard("Rahul", { marks: 18 }), heard("Biya", { marks: 12 })), transcript: "Rahul got 18. Biya got 12." };
    const out = reconcile(d, { context: {}, heard: [heard("Rahul", { id: d.rows[0].key, marks: 8 }), heard("Priya Nair", { id: d.rows[1].key, marks: 12 })] }, roster);
    expect(out.rows[0]).toMatchObject({ marks: 18, conflict: { rules: 18, ai: 8 } });
    expect(out.rows[1].match.status).not.toBe("confident");
  });
  it("keeps a card with a mark even if the AI says it is not a student", () => {
    const d = note(heard("Basically", { marks: 9 }));
    const out = reconcile(d, { context: {}, heard: [heard("Basically", { id: d.rows[0].key, notAStudent: true })] }, roster);
    expect(out.rows[0].check).toContain("may not be a student");
  });
  it("after more talking, leaves untouched cards and deleted notes alone", () => {
    const before = { ...note(heard("Rahul", { marks: 18, strengths: ["Kept by the teacher"] })), general: [], organised: "Rahul got 18." };
    const after = { ...before, rows: [...before.rows, toRow(heard("Priya", { marks: 20, observations: ["umm ok"] }), roster)] };
    const since = changedSince(before, after);
    expect(since.words("Rahul got 18. Priya got 20.")).toBe("Priya got 20.");
    expect(since.part.rows.map((r) => r.spokenName)).toEqual(["Priya"]);
    const out = since.merge(reconcile(since.part, { context: {}, heard: [heard("Priya", { id: since.part.rows[0].key, marks: 20 })], general: [] }, roster));
    expect(out.rows.map((r) => [r.spokenName, r.strengths, r.observations])).toEqual([["Rahul", ["Kept by the teacher"], []], ["Priya", [], []]]);
  });
});

describe("picking a student from the list", () => {
  const data = seedData();
  const inClass = (key: string) => data.students.filter((s) => `${s.className}-${s.section}` === key);
  const [a, b] = data.settings.classes;
  const pick = inClass(b)[0];

  it("is accepted when the class was not yet known, and sets the class", () => {
    const d = fixName({ ...newDraft("class"), transcript: "Zorblat got 18." }, data, "Zorblat", pick.name);
    const out = organise(d, data);
    expect(`${out.context.className}-${out.context.section}`).toBe(b);
    expect(out.rows[0].match).toMatchObject({ status: "confident", studentId: pick.id });
  });
  it("survives the class being matched again", () => {
    const row = toRow(heard("Zorblat"), inClass(b), { status: "confident", studentId: pick.id, candidates: [pick.id] });
    expect(rematch([row], inClass(b))[0].match.studentId).toBe(pick.id);
    expect(rematch([row], inClass(a))[0].match.studentId).toBeNull();
  });
});

describe("AI as the main reader", () => {
  const read = (transcript: string, ...ai: Cleaned[]) => reconcile({ ...note(), general: [], transcript }, { context: {}, heard: ai }, roster);

  it("accepts a student and mark the built-in reader missed, when both were said", () => {
    expect(read("Rahul code twenty, 20", heard("Rahul", { marks: 20 })).rows[0]).toMatchObject({ match: { status: "confident", studentId: "s1" }, marks: 20 });
  });
  it("offers a name the mic got wrong instead of assigning it", () => {
    const row = read("Biya got 12", heard("Biya", { marks: 12, listName: "Priya Nair" })).rows[0];
    expect(row.match).toMatchObject({ status: "check", studentId: null });
    expect(row.match.candidates[0]).toBe("s2");
  });
  it("does not trust a name or a number that was never said", () => {
    expect(read("Rahul did well", heard("Priya Nair", { strengths: ["Good"] })).rows[0].match.status).toBe("check");
    expect(read("Rahul did well", heard("Rahul", { marks: 15 })).rows[0].check).toBeTruthy();
  });
  it("drops a misheard word once its mark is on the right student", () => {
    const d = { ...note(heard("Basically", { marks: 21 })), transcript: "Priya basically 21" };
    const out = reconcile(d, { context: {}, heard: [heard("Basically", { id: d.rows[0].key, marks: 21, notAStudent: true }), heard("Priya", { marks: 21 })] }, roster);
    expect(out.rows.map((r) => r.spokenName)).toEqual(["Priya"]);
  });
  it("applies a spoken correction and keeps the chosen student", () => {
    const d = note(heard("Rahul", { marks: 18 }), heard("Priya", { marks: 12 }));
    const out = applyEdit(d, d, { context: {}, heard: [heard("Rahul", { id: d.rows[0].key, marks: 19 }), heard("Priya", { id: d.rows[1].key, notAStudent: true })] }, roster);
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0]).toMatchObject({ marks: 19, match: { studentId: "s1" } });
  });
});
