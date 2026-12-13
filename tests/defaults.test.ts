import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "../src/lib/activities";
import { totalToConfirm, usualFor } from "../src/lib/defaults";
import { newDraft, openItems, organise } from "../src/lib/nlu/dialog";
import { settleKind } from "../src/lib/nlu/understand";
import { seedData } from "../src/lib/seed";
import { rankClasses } from "../src/lib/suggest";
import type { Data } from "../src/lib/types";

const data = seedData();
const note = (said: string, from: Data = data) => organise(settleKind({ ...newDraft("class"), transcript: said }), from);
const save = (from: Data, said: string) => ACTIVITIES.assessment.save(from, note(said, from), "2026-12-13").data;

describe("usual total marks", () => {
  it("fills the usual total when none is said", () => {
    expect(note("Class 8 A maths unit test 3. Rahul got 18.").context).toMatchObject({ maxMarks: 25, maxFrom: "usual" });
    expect(note("Class 8 A maths mid term. Rahul got 68.").context.maxMarks).toBe(100);
  });
  it("keeps what the teacher says and asks to confirm a different total", () => {
    const d = note("Class 8 A maths unit test 3 out of 20. Rahul got 18.");
    expect(totalToConfirm(d.context, [])).toEqual({ type: "Unit Test", usual: 25, said: 20 });
  });
  it("lets a total said later replace the usual one", () => {
    const d = note("Class 8 A maths unit test 3. Rahul got 18.");
    expect(organise({ ...d, transcript: `${d.transcript} It was out of 20.` }, data).context.maxMarks).toBe(20);
  });
  it("learns after three tests with the same total", () => {
    let next = data;
    for (const n of [3, 4]) next = save(next, `Class 8 A maths unit test ${n} out of 20. Rahul got 18.`);
    expect(usualFor(next.choices, "Unit Test").value).toBe(25);
    next = save(next, "Class 8 A maths unit test 5 out of 20. Rahul got 18.");
    expect(usualFor(next.choices, "Unit Test")).toEqual({ value: 20, learnt: true });
    expect(note("Class 8 A maths unit test 6. Rahul got 18.", next).context.maxMarks).toBe(20);
  });
});

describe("a name that is not on the list", () => {
  const names = (said: string) => note(`Class 8 A maths unit test 3. ${said}`).rows.map((r) => [r.spokenName, r.marks]);
  it.each([
    ["Arya got 18.", 18], ["Arya is good at algebra.", null], ["Arya has 18 marks.", 18], ["Marks of Arya are 18.", 18],
    ["I gave a test to Arya and she got 18.", 18], ["Arya did very well, 18.", 18],
  ])("is kept: %s", (said, marks) => expect(names(said)).toEqual([["Arya", marks]]));
  it("is never saved against someone who shares the surname", () => {
    const [row] = note("Class 8 A maths unit test 3. Arya Sharma scored 20.").rows;
    expect(row.spokenName).toBe("Arya Sharma");
    expect(row.match.status).not.toBe("confident");
  });
  it("is kept in a parent meeting", () => {
    const d = note("I met Arya's mother today. She needs to practise geometry.");
    expect(d.rows[0].spokenName).toBe("Arya");
    expect(openItems(d, data).some((q) => q.kind === "who")).toBe(true);
  });
});

describe("suggestions", () => {
  it("puts the class of the named students first", () => expect(rankClasses(data, {}, ["Aarav", "Diya"])[0]).toBe("8-B"));
  it("puts what was saved before first", () => expect(rankClasses(save(data, "Class 7 A maths unit test 3. Aditi got 18."))[0]).toBe("7-A"));
});
