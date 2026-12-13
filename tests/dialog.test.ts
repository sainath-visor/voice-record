import { describe, expect, it } from "vitest";
import { seedData } from "@/lib/seed";
import { answerItem, fillByVoice, isSaveCommand, keepSaid, newDraft, openItems, organise, regenerate, relevantSample, speakToCard } from "@/lib/nlu/dialog";
import { parseConversation } from "@/lib/nlu/conversation";
import { ACTIVITIES, savePlan } from "@/lib/activities";
import { DEMO_FLOWS } from "@/lib/demo";
import type { Draft } from "@/lib/types";

const data = seedData();
const start = (transcript: string, more: Partial<Draft> = {}) => organise({ ...newDraft("class"), transcript, ...more }, data);
const flow = (id: string) => DEMO_FLOWS.find((f) => f.id === id)!;
const demo = (id: string) => {
  const lines = flow(id).parts.flat();
  return flow(id).kind === "meeting"
    ? organise({ ...newDraft("meeting"), turns: lines.map((l) => ({ speaker: l.speaker!, text: l.text })) }, data)
    : start(lines.map((l) => l.text).join(" "));
};
const ready = (d: Draft) => expect(ACTIVITIES[d.activity].blockers(d)).toEqual([]);
const marks = (d: Draft) => d.rows.map((r) => (r.absent ? "absent" : r.marks));

describe("everything said is captured", () => {
  const d = demo("clear");
  it("fills a card per student with nothing missing", () => {
    expect(openItems(d, data)).toEqual([]);
    expect(marks(d)).toEqual([18, 22, 20]);
    ready(d);
  });
  it("keeps a class-wide remark", () => expect(d.general).toEqual(["Overall the class has done better than last time"]));
  it("places every said detail somewhere", () => {
    const everything = [...d.general, ...d.rows.flatMap((r) => [...r.strengths, ...r.improvements, ...r.observations])].join(" ").toLowerCase();
    for (const phrase of ["better than last time", "algebra", "geometry", "problem solving", "participates"]) expect(everything).toContain(phrase);
  });
});

describe("gaps", () => {
  it("lists all missing items at once", () => {
    expect(openItems(demo("missing"), data).map((q) => q.question)).toEqual(["Test name", "Which Ananya?", "“Gurmeet” is not in this class", "Marks for Kavya (out of 25)"]);
  });
  it("can be filled one at a time, in any order", () => {
    let d = demo("missing");
    for (const [match, answer] of [[/Kavya/, "16"], [/Gurmeet/, "remove"], [/Test name/, "Unit Test 3"], [/Ananya/, "Das"]] as const) {
      const q = openItems(d, data).find((x) => match.test(x.question))!;
      d = answerItem(d, data, q, answer)!;
    }
    expect(openItems(d, data)).toEqual([]);
    expect(marks(d)).toEqual([21, 16, 19]);
    ready(d);
  });
  it("can all be filled by one recording", () => {
    const out = fillByVoice(demo("missing"), data, flow("missing").fill!);
    expect(openItems(out.draft, data)).toEqual([]);
    expect(out.draft.rows.map((r) => r.match.studentId)).toEqual(["S8A05", "S8A09", "S8A01"]);
    ready(out.draft);
  });
  it("copes with speech that has no punctuation", () => {
    const out = fillByVoice(demo("missing"), data, "it was unit test three and ananya das and remove gurmeet and kavya got sixteen");
    expect(openItems(out.draft, data)).toEqual([]);
  });
  it("does not take a mark as a test name", () => {
    const out = fillByVoice(demo("missing"), data, "Kavya got 16");
    expect(out.draft.context.title).toBeUndefined();
    expect(out.filled).toBe(1);
  });
  it("says so when nothing matched", () => expect(fillByVoice(demo("missing"), data, "hmm let me think").message).toMatch(/Nothing matched/));
  it("flags and fixes a mark above the total", () => {
    const d = demo("dropped");
    expect(openItems(d, data).map((q) => q.question)).toEqual(["Vikram: 28 is more than 25"]);
    const fixed = fillByVoice(d, data, flow("dropped").fill!).draft;
    expect(marks(fixed)).toEqual([23, "absent", 17]);
    ready(fixed);
  });
  it("also corrects a card by voice", () => expect(fillByVoice(demo("clear"), data, "Priya got 23").draft.rows[1].marks).toBe(23));
  it("rematches cards once the class is given", () => {
    // nobody named is on any list, so the class has to be asked
    const d = start("Unit test 3 maths out of 25. Gurmeet got 18");
    const q = openItems(d, data).find((x) => x.slot === "class")!;
    expect(answerItem(d, data, q, "8 A")!.context).toMatchObject({ className: "8", section: "A" });
  });
});

describe("continuing the transcript", () => {
  it("adds new speech without undoing a fix", () => {
    const d = start("Class 8 A maths unit test 3 out of 25. Rahul got 18.");
    const edited = { ...d, rows: [{ ...d.rows[0], marks: 19 }] };
    const more = organise({ ...edited, transcript: `${d.transcript} Priya got 22.` }, data);
    expect(marks(more)).toEqual([19, 22]);
  });
  it("saves the original words with the records", () => {
    const d = start("Class 8 A maths unit test 3 out of 25. Rahul got 18.");
    const saved = ACTIVITIES.assessment.save(data, d, "2026-11-27").data.sessions.at(-1)!;
    expect(saved).toMatchObject({ studentIds: ["S8A01"] });
    expect(saved.transcript).toContain("Rahul got 18");
  });
});

describe("parent meeting conversation", () => {
  const d = demo("meeting");
  it("finds the student and is ready to save", () => {
    expect(d.rows[0].match.studentId).toBe("S8A01");
    ready(d);
  });
  it("sorts lines by who said them", () => {
    const m = d.meeting;
    expect(m.strengths.join()).toMatch(/algebra/);
    expect(m.progress.join()).toMatch(/steady/);
    expect(m.concerns.join()).toMatch(/mobile phone/);
    expect(m.concerns.join()).toMatch(/worried/);
    expect(m.home.join()).toMatch(/drawing/);
    expect(m.feedback.join()).toMatch(/geometry/);
    expect(m.actions.join()).toMatch(/limit the phone/);
    expect(m.actions.join()).toMatch(/practice sheet|Friday/);
    expect(m.followUps.join()).toMatch(/2 weeks/);
  });
  it("keeps a short reply beside its question", () => expect(Object.values(d.meeting).flat()).toContain("How long does he study in the evening? About half an hour"));
  it("leaves greetings and unanswered questions out of the summary", () => {
    expect(Object.values(d.meeting).flat().join(" ")).not.toMatch(/good morning|thank you/i);
  });
  it("moves a line when the speaker is corrected", () => {
    expect(parseConversation([{ speaker: "Teacher", text: "He enjoys drawing a lot." }]).home).toEqual([]);
    expect(parseConversation([{ speaker: "Parent", text: "He enjoys drawing a lot." }]).home).toHaveLength(1);
  });
});

describe("save by voice", () => {
  it.each(["save", "Save it.", "yes save", "save karo", "okay, confirm and save"])("accepts %s", (t) => expect(isSaveCommand(t)).toBe(true));
  it.each(["don't save", "Rahul can save time", "save Priya got 20", "yes"])("ignores %s", (t) => expect(isSaveCommand(t)).toBe(false));
});

describe("the class follows from the students", () => {
  const ctx = (t: string) => start(t).context;
  it("one student who is on only one list is enough", () => expect(ctx("Rahul got 18")).toMatchObject({ className: "8", section: "A" }));
  it("finds another class the same way", () => expect(ctx("Neha got 18. Omkar got 20")).toMatchObject({ className: "8", section: "B" }));
  it("fills the section when only the class number is said", () => expect(ctx("Class 8 maths. Neha got 18")).toMatchObject({ className: "8", section: "B" }));
  it("never overrides a class that was said", () => expect(ctx("Class 7 A maths. Rahul got 18")).toMatchObject({ className: "7", section: "A" }));
  it("still asks when the names do not decide it", () => expect(ctx("Rahul got 18. Neha got 19").className).toBeUndefined());
});

describe("speaking on the summary screen", () => {
  it("keeps instructions out of the transcript", () => {
    const d = start("Class 8 A maths out of 25. Rahul got 18.");
    const next = keepSaid(d, "Remove Gurmeet");
    expect(next.transcript).toBe(d.transcript);
    expect(next.answers).toEqual(["Remove Gurmeet"]);
    expect(next.organised).toBe(next.transcript);
  });
  it("applies those answers again after the summary is regenerated", () => {
    const before = demo("missing");
    const filled = keepSaid(fillByVoice(before, data, flow("missing").fill!).draft, flow("missing").fill!);
    const again = regenerate(filled, data);
    expect(openItems(again, data)).toEqual([]);
    expect(marks(again)).toEqual([21, 16, 19]);
    expect(again.context.title).toBe("Unit Test 3");
  });
  it("updates one card without needing the name", () => {
    const row = start("Class 8 A maths out of 25. Rahul got 18.").rows[0];
    const out = speakToCard(row, "Rahul got 20 and he asks good questions", ["Rahul"]);
    expect(out.marks).toBe(20);
    expect([...out.observations, ...out.strengths].join()).toMatch(/good questions/i);
    expect(out.observations).not.toContain("Rahul");
  });
});

describe("saving never waits for every detail", () => {
  it("saves the safe cards and keeps the unclear ones in the draft", () => {
    const d = demo("missing");
    const plan = savePlan(d);
    expect(plan.ready.map((r) => r.spokenName)).toEqual(["Kavya", "Rahul"]);
    expect(plan.held.map((h) => h.row.spokenName)).toEqual(["Ananya", "Gurmeet"]);
    const out = ACTIVITIES.assessment.save(data, d, "2026-11-27");
    expect(out.studentIds).toEqual(["S8A09", "S8A01"]);
    expect(out.remaining!.rows.map((r) => r.spokenName)).toEqual(["Ananya", "Gurmeet"]);
    expect(out.remaining!.savedIds).toEqual(["S8A09", "S8A01"]);
  });
  it("never asks again for the marks of a student already saved", () => {
    const first = ACTIVITIES.assessment.save(data, demo("missing"), "2026-11-27");
    const more = organise({ ...first.remaining!, transcript: `${first.remaining!.transcript} Rahul is good at algebra.` }, first.data);
    expect(openItems(more, first.data).filter((q) => q.kind === "marks")).toEqual([]);
  });
  it("lets the rest join the same test later", () => {
    const first = ACTIVITIES.assessment.save(data, demo("missing"), "2026-11-27");
    const rest = fillByVoice(first.remaining!, first.data, "Ananya Das. Remove Gurmeet.").draft;
    const second = ACTIVITIES.assessment.save(first.data, rest, "2026-11-27");
    expect(second.remaining).toBeNull();
    expect(second.data.assessments.length).toBe(first.data.assessments.length);
    const test = second.data.assessments.at(-1)!;
    expect(second.data.records.filter((r) => r.assessmentId === test.id).map((r) => r.studentId).sort()).toEqual(["S8A01", "S8A05", "S8A09"]);
  });
  it("saves one edited student even while others are incomplete", () => {
    const d = demo("partial");
    expect(openItems(d, data).length).toBeGreaterThan(0);
    expect(ACTIVITIES.assessment.blockers(d)).toEqual([]);
    expect(ACTIVITIES.assessment.save(data, d, "2026-11-27").remaining).toBeNull();
  });
  it("keeps the demo voice away from students already saved", () => {
    const left = ACTIVITIES.assessment.save(data, demo("missing"), "2026-11-27").remaining!;
    const sample = relevantSample(flow("missing").fill, left, data)!;
    expect(sample).not.toMatch(/Kavya/);
    expect(fillByVoice(left, data, sample).draft.rows.map((r) => r.match.studentId)).toEqual(["S8A05"]);
  });
  it("never saves an impossible mark", () => {
    const out = ACTIVITIES.assessment.save(data, demo("dropped"), "2026-11-27");
    expect(out.studentIds).not.toContain("S8A06");
    expect(out.remaining!.rows.map((r) => r.spokenName)).toEqual(["Vikram"]);
  });
  it("does not bring saved students back when regenerated", () => {
    const left = ACTIVITIES.assessment.save(data, demo("missing"), "2026-11-27").remaining!;
    expect(regenerate(left, data).rows.map((r) => r.spokenName)).toEqual(["Ananya", "Gurmeet"]);
  });
  it("keeps two unnamed tests apart", () => {
    const draft = start("Class 8 A maths out of 25. Rahul got 18.");
    const one = ACTIVITIES.assessment.save(data, draft, "2026-11-27");
    expect(one.data.assessments.at(-1)!.title).toMatch(/Untitled test \(/);
  });
});
