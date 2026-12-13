import { describe, expect, it } from "vitest";
import { newDraft, organise } from "@/lib/nlu/dialog";
import { addTurns, detectKind, pickUp, settleKind } from "@/lib/nlu/understand";
import { seedData } from "@/lib/seed";

const data = seedData();
const note = (transcript: string) => ({ ...newDraft("class"), transcript });

describe("one mic works out the kind of note", () => {
  it("reads marks as a class update", () => expect(detectKind("Class 8 A maths. Rahul got 18. Priya got 22.")).toBe("class"));
  it("keeps a class update that mentions a parent in passing", () => expect(detectKind("Rahul got 18. Priya got 22. Her mother said she studied hard.")).toBe("class"));
  it("turns an account of a parent talk into a meeting", () => {
    const d = settleKind(note("I met Rahul's mother today. She said he uses the mobile too much. We will check his homework daily."));
    expect(d.kind).toBe("meeting");
    const made = organise(d, data);
    expect(made.meeting.concerns.join(" ")).toMatch(/mobile/);
    expect(made.meeting.actions.join(" ")).toMatch(/homework/);
    expect(made.rows[0].match.studentId).toBeTruthy();
  });
  it.each(["This is a parent teacher meet for Rahul.", "Rahul's mom is here.", "Rahul ke papa aaye hain.", "Aapka beta class mein achha hai."])("hears a meeting in: %s", (words) => expect(detectKind(words)).toBe("meeting"));
  it("switches while recording, and back if marks follow", () => {
    const d = settleKind(note("Rahul's mother said well done."));
    expect(d.kind).toBe("meeting");
    expect(settleKind({ ...d, turns: addTurns(d.turns, "Rahul got 18. Priya got 22.") }).kind).toBe("class");
  });
  it("leaves the teacher's own choice alone", () => expect(settleKind({ ...note("I met Rahul's mother."), kindSet: true }).kind).toBe("class"));
  it("shows names and marks while words are still arriving", () => {
    const picked = pickUp(note("Class 8 A maths."), data, "Rahul got 18");
    expect(picked.details).toContain("Class 8A");
    expect(picked.students).toMatchObject([{ name: "Rahul", detail: "18", score: "18" }]);
  });
});
