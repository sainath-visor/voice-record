import { describe, expect, it } from "vitest";
import { newDraft, organise } from "../src/lib/nlu/dialog";
import { seedData } from "../src/lib/seed";

const data = seedData();
const read = (text: string) => {
  const d = organise({ ...newDraft("class"), transcript: `Class 8 A maths out of 25. ${text}` }, data);
  return { marks: Object.fromEntries(d.rows.map((r) => [r.spokenName.split(" ")[0], r.marks])), rows: d.rows, general: d.general.join(" ") };
};

describe("everyday ways of saying marks", () => {
  it.each([
    ["Rahul got 18. Actually not Rahul, Rohan got 18.", { Rohan: 18 }],
    ["Rahul got 18. Sorry, not Rahul, Rohan.", { Rohan: 18 }],
    ["Priya scored 22, roll number 6 got 12.", { Priya: 22, Vikram: 12 }],
    ["Roll number 1 got 18.", { Rahul: 18 }],
    ["Roll no. 1 got 18.", { Rahul: 18 }],
    ["Rahul, roll number 1, got 18.", { Rahul: 18 }],
    ["Sharma got 18.", { Rahul: 18 }],
    ["Rahul got only 9 marks.", { Rahul: 9 }],
    ["Rahul's marks are 18 and Priya's are 22.", { Rahul: 18, Priya: 22 }],
    ["Full marks to Priya.", { Priya: 25 }],
    ["Full marks to Priya and Rahul.", { Priya: 25, Rahul: 25 }],
    ["Rahul is good at algebra, 18.", { Rahul: 18 }],
  ])("%s", (text, marks) => expect(read(text).marks).toEqual(marks));

  it("keeps a class remark off the last student", () => {
    const r = read("Rahul got 18. Overall the class did well.");
    expect(r.rows[0].observations).toEqual([]);
    expect(r.general).toContain("class did well");
  });
  it("never gives an unknown roll number's mark to the child before", () => {
    const r = read("Priya scored 22, roll number 99 got 12.");
    expect(r.marks).toEqual({ Priya: 22 });
  });
});
