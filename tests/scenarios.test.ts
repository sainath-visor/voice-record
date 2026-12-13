import { describe, expect, it } from "vitest";
import { seedData } from "@/lib/seed";
import { fillByVoice, newDraft, openItems, organise } from "@/lib/nlu/dialog";
import { ACTIVITIES } from "@/lib/activities";
import { DEMO_FLOWS } from "@/lib/demo";
import { describeChanges } from "@/lib/nlu/changes";
import { sentencesAbout } from "@/lib/nlu/source";

const data = seedData();

/** What each demo scenario must ask for. Every one must then be saveable. */
const EXPECTED: Record<string, RegExp[]> = {
  clear: [], hinglish: [], correction: [], meeting: [],
  noheader: [/Subject/, /Test name/, /Total marks/],
  partial: [/Marks for Priya/, /Marks for Pooja/],
  missing: [/Test name/, /Which Ananya/, /Gurmeet/, /Marks for Kavya/],
  dropped: [/Vikram: 28 is more than 25/],
  "open-meeting": [/Agreed action/, /Follow-up/],
  "unnamed-meeting": [/Which student/],
};

describe.each(DEMO_FLOWS)("demo: $name", (flow) => {
  const lines = flow.parts.flat();
  const draft = flow.kind === "meeting"
    ? organise({ ...newDraft("meeting"), turns: lines.map((l) => ({ speaker: l.speaker!, text: l.text })) }, data)
    : organise({ ...newDraft("class"), transcript: lines.map((l) => l.text).join(" ") }, data);

  it("asks for exactly what it describes", () => {
    const asked = openItems(draft, data).map((q) => q.question);
    expect(asked).toHaveLength(EXPECTED[flow.id].length);
    EXPECTED[flow.id].forEach((pattern, i) => expect(asked[i]).toMatch(pattern));
  });

  it("can be completed and saved", () => {
    const done = flow.fill ? fillByVoice(draft, data, flow.fill).draft : draft;
    expect(openItems(done, data).map((q) => q.question)).toEqual([]);
    expect(ACTIVITIES[done.activity].blockers(done)).toEqual([]);
    expect(() => ACTIVITIES[done.activity].save(data, done, "2026-11-27")).not.toThrow();
  });
});

describe("scenario details", () => {
  const run = (id: string) => organise({ ...newDraft("class"), transcript: DEMO_FLOWS.find((f) => f.id === id)!.parts.flat().map((l) => l.text).join(" ") }, data);
  it("Hinglish marks", () => expect(run("hinglish").rows.map((r) => r.marks)).toEqual([18, 22, 17]));
  it("self-correction, absence and full marks", () => expect(run("correction").rows.map((r) => (r.absent ? "absent" : r.marks))).toEqual([19, "absent", 25]));
  it("works out the class from the names, then fills the rest", () => {
    expect(run("noheader").context).toMatchObject({ className: "8", section: "A", classFromNames: true });
    const d = fillByVoice(run("noheader"), data, DEMO_FLOWS.find((f) => f.id === "noheader")!.fill!).draft;
    expect(d.context).toMatchObject({ className: "8", section: "A", subject: "Mathematics", title: "Unit Test 3", maxMarks: 25 });
    expect(d.rows.map((r) => [r.match.studentId, r.marks])).toEqual([["S8A01", 18], ["S8A02", 22], ["S8A07", 20]]);
  });
});

describe.each(DEMO_FLOWS)("demo can be changed: $name", (flow) => {
  const lines = flow.parts.flat();
  const first = flow.kind === "meeting"
    ? organise({ ...newDraft("meeting"), turns: lines.map((l) => ({ speaker: l.speaker!, text: l.text })) }, data)
    : organise({ ...newDraft("class"), transcript: lines.map((l) => l.text).join(" ") }, data);
  const filled = flow.fill ? fillByVoice(first, data, flow.fill).draft : first;

  it("updates the summary after continuing the transcript", () => {
    const longer = flow.kind === "meeting"
      ? { ...filled, turns: [...filled.turns, ...flow.more.map((l) => ({ speaker: l.speaker!, text: l.text }))] }
      : { ...filled, transcript: `${filled.transcript} ${flow.more.map((l) => l.text).join(" ")}` };
    const updated = organise(longer, data);
    expect(describeChanges(filled, updated, data).length).toBeGreaterThan(0);
    expect(updated.rows.map((r) => r.match.studentId)).toEqual(filled.rows.map((r) => r.match.studentId));
    expect(ACTIVITIES[updated.activity].blockers(updated)).toEqual([]);
  });

  it("has a spoken correction that changes something", () => {
    const out = fillByVoice(filled, data, flow.correct);
    expect(describeChanges(filled, out.draft, data).length).toBeGreaterThan(0);
  });
});

describe("a student mentioned twice", () => {
  const said = "Class 8 A maths unit test 3 out of 25. Rahul got 18, good at algebra. Priya got 22. Rahul got 19, sorry. Rahul helps others.";
  it("gets one card with the latest mark, flagged", () => {
    const d = organise({ ...newDraft("class"), transcript: said }, data);
    expect(d.rows.map((r) => [r.match.studentId, r.marks])).toEqual([["S8A01", 19], ["S8A02", 22]]);
    expect(d.rows[0].notes.join()).toMatch(/18, then 19/);
    expect(d.rows[0].strengths.join()).toMatch(/algebra/i);
    expect(ACTIVITIES.assessment.blockers(d)).toEqual([]);
  });
  it("still gets one card when the summary is regenerated after continuing and editing", () => {
    const first = organise({ ...newDraft("class"), transcript: said }, data);
    const longer = organise({ ...first, transcript: `${first.transcript} Priya got 23.` }, data);
    const again = organise({ ...longer, transcript: longer.transcript.replace("Priya got 23", "Priya got 24"), organised: "", rows: [] }, data);
    // a new mark with no "sorry" is not chosen for the teacher
    expect(again.rows.map((r) => r.marks)).toEqual([19, 22]);
    expect(again.rows[1].conflict).toEqual({ rules: 22, ai: 24 });
  });
});

describe("edits survive an update", () => {
  it("keeps a hand-edited mark and a deleted line", () => {
    const d = organise({ ...newDraft("class"), transcript: "Class 8 A maths unit test 3 out of 25. Rahul got 18, good at algebra." }, data);
    const edited = { ...d, rows: [{ ...d.rows[0], marks: 21, strengths: [] }] };
    const next = organise({ ...edited, transcript: `${d.transcript} Priya got 22.` }, data);
    expect(next.rows[0]).toMatchObject({ marks: 21, strengths: [] });
    expect(next.rows).toHaveLength(2);
  });
  it("keeps a meeting edit and reads only the new lines", () => {
    const d = organise({ ...newDraft("meeting"), turns: [{ speaker: "Teacher", text: "Rahul is very good at algebra." }] }, data);
    const edited = { ...d, meeting: { ...d.meeting, strengths: ["Strong in algebra"] } };
    const next = organise({ ...edited, turns: [...edited.turns, { speaker: "Parent", text: "We will practise every day." }] }, data);
    expect(next.meeting.strengths).toEqual(["Strong in algebra"]);
    expect(next.meeting.actions).toEqual(["We will practise every day"]);
  });
  it("points a card back to its words", () => {
    const roster = data.students.filter((s) => s.className === "8" && s.section === "A");
    const marked = sentencesAbout("Class 8 A maths. Rahul got 18. He is good at algebra. Priya got 22.", "Rahul Sharma", roster);
    expect(marked.filter((s) => s.hit).map((s) => s.text)).toEqual(["Rahul got 18.", "He is good at algebra."]);
  });
});
