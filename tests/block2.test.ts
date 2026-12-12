import { describe, expect, it } from "vitest";
import { savePlan } from "../src/lib/activities";
import { isSaveCommand, isUndoCommand, newDraft, organise } from "../src/lib/nlu/dialog";
import { explain } from "../src/lib/nlu/explain";
import { rosterFor } from "../src/lib/nlu";
import { reconcile } from "../src/lib/nlu/reconcile";
import { correctRow } from "../src/lib/nlu/review";
import { seedData } from "../src/lib/seed";

const data = seedData();
const run = (said: string) => organise({ ...newDraft("class"), transcript: "Class 8 A maths unit test 3 out of 25. " + said }, data);
const heard = (spokenName: string, marks: number | null) => ({ spokenName, marks, maxMarks: null, absent: false, strengths: ["Algebra"], improvements: [], observations: [], notes: [] });

describe("voice commands", () => {
  it("acts only on a short command", () => {
    expect(isSaveCommand("Save.")).toBe(true);
    expect(isUndoCommand("Undo that")).toBe(true);
    expect(isUndoCommand("Rahul should undo that habit")).toBe(false);
  });
});

describe("AI cross-check", () => {
  const d = run("Rahul got 18. Priya got 22.");
  const roster = rosterFor(data.students, d.context);
  const merged = reconcile(d, { context: {}, heard: [heard("Rahul", 16), heard("Priya", 22)] }, roster);

  it("holds a card when the two readings differ and keeps the built-in mark", () => {
    expect(merged.rows[0]).toMatchObject({ marks: 18, conflict: { rules: 18, ai: 16 }, strengths: ["Algebra"] });
    expect(merged.rows[1].conflict).toBeUndefined();
    expect(savePlan(merged).held).toHaveLength(1);
  });
  it("clears the question once the teacher says the mark", () => {
    expect(correctRow(merged.rows[0], "got 16").conflict).toBeUndefined();
  });
  it("asks before accepting a student only the AI heard", () => {
    const extra = reconcile(d, { context: {}, heard: [heard("Aman", 10)] }, roster).rows.at(-1)!;
    expect(extra.match.status).toBe("check");
  });
});

describe("how Voca understood this", () => {
  it("shows the split, the match and the decision", () => {
    const info = explain(run("18 marks Rahul. Everyone else got 20."), data);
    expect(info.steps[0]).toMatchObject({ heard: "Rahul", decision: "Ready to save" });
    expect(info.steps[0].match).toContain("exact name");
    expect(info.setAside).toHaveLength(1);
  });
});
