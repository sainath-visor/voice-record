import { describe, expect, it } from "vitest";
import { organise, newDraft, fillByVoice } from "../src/lib/nlu/dialog";
import { applyCorrection } from "../src/lib/nlu/review";
import { rosterFor } from "../src/lib/nlu";
import { seedData } from "../src/lib/seed";

const data = seedData();
const HEAD = "Class 8 A maths unit test 3 out of 25. ";
const run = (said: string, head = HEAD) => organise({ ...newDraft("class"), transcript: head + said }, data);
const card = (said: string, who: string) => run(said).rows.find((r) => r.spokenName.startsWith(who))!;
const marks = (said: string) => Object.fromEntries(run(said).rows.map((r) => [r.spokenName.split(" ")[0], r.absent ? "A" : r.marks]));

describe("how teachers really say it", () => {
  it.each([
    ["18 marks Rahul, 22 Priya.", { Rahul: 18, Priya: 22 }],
    ["Eighteen marks for Rahul.", { Rahul: 18 }],
    ["Rahul got 18, Priya got 22, sorry 21 for Rahul.", { Rahul: 21, Priya: 22 }],
    ["Rahul scored 18, no 16.", { Rahul: 16 }],
    ["Rahul got 18. Sorry, not 18, 15.", { Rahul: 15 }],
    ["Rahul got 18, nahi nahi 16.", { Rahul: 16 }],
    ["Rahul and Priya were absent.", { Rahul: "A", Priya: "A" }],
    ["Rahul and Priya both got 20.", { Rahul: 20, Priya: 20 }],
    ["Rahul got 18, he was not absent.", { Rahul: 18 }],
    ["Rahul got 18, I mean 15.", { Rahul: 15 }],
    ["Priya ko bais.", { Priya: 22 }],
    ["Priya ke 22.", { Priya: 22 }],
    ["Rahul got. 18.", { Rahul: 18 }],
    ["Rahul got uh 18.", { Rahul: 18 }],
    ["Rahul got 18. Everyone else got 20.", { Rahul: 18 }],
  ])("%s", (said, expected) => expect(marks(said)).toEqual(expected));

  it("leaves an unsure mark empty and says why", () => {
    const r = card("Rahul got 18 or 19.", "Rahul");
    expect(r.marks).toBeNull();
    expect(r.notes.join()).toContain("18 or 19");
  });

  it("shows a mark given to a group instead of dropping it", () => {
    for (const said of ["Everyone got 20.", "Sabko 20."]) {
      const d = run(said);
      expect(d.rows).toHaveLength(0);
      expect(d.general.join()).toContain("Not added to anyone");
    }
  });

  it("flags a number it did not use", () => {
    expect(card("Rahul did well in 17 overall.", "Rahul").notes.join()).toContain("17");
  });

  it("keeps the total said up front", () => {
    expect(run("Rahul got 18. Next test is out of 50.").context.maxMarks).toBe(25);
  });

  it("reads not weak and did not do well the right way round", () => {
    expect(card("Rahul is not weak, he is good.", "Rahul").improvements).toEqual([]);
    expect(card("Rahul did not do well.", "Rahul").improvements).toHaveLength(1);
  });

  it("reads Hindi section letters", () => {
    const d = run("राहुल को 18 मिले.", "कक्षा 8 ए गणित. ");
    expect(d.context.section).toBe("A");
    expect(d.rows[0].match.status).toBe("confident");
  });

  it("only says Updated when something changed", () => {
    const d = run("Rahul got 18. Priya got 22.");
    const roster = rosterFor(data.students, d.context);
    expect(applyCorrection(d.rows, "Rahul ko 20 karo", roster).rows[0].marks).toBe(20);
    expect(applyCorrection(d.rows, "Rahul ko", roster).message).toContain("Nothing changed");
    const removed = fillByVoice(d, data, "Remove Priya");
    expect(removed.draft.rows).toHaveLength(1);
    expect(removed.message).toContain("Removed Priya");
  });
});
