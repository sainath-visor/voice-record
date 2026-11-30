import { describe, expect, it } from "vitest";
import { seedData } from "@/lib/seed";
import { detectActivity, parseTranscript, rosterFor, toRow } from "@/lib/nlu";
import { parseContext } from "@/lib/nlu/context";
import { matchName } from "@/lib/nlu/match";
import { applyAnswer, fillKnown, nextQuestion } from "@/lib/nlu/followups";
import { applyCorrection, correctRow, rowIssues } from "@/lib/nlu/review";
import { wordsToDigits } from "@/lib/nlu/numbers";
import { splitNames } from "@/lib/nlu/names";
import { ACTIVITIES, savePlan } from "@/lib/activities";
import { history } from "@/lib/insights";
import { newDraft } from "@/lib/nlu/dialog";

const data = seedData();
const A = rosterFor(data.students, { className: "8", section: "A" });
const B = rosterFor(data.students, { className: "8", section: "B" });
const parse = (t: string, roster = A) => parseTranscript(t, roster, "assessment");
const DEMO = "Today I evaluated Class 8, Section A, Mathematics. This was Unit Test 2. Rahul scored 18 out of 25. He is good at algebra but needs to improve geometry. Priya scored 22. Excellent performance and good problem-solving skills.";

describe("seed data", () => {
  it("has classes 7-9 with 10-15 students per section", () => {
    for (const key of ["7-A", "8-A", "8-B", "9-A"]) {
      const n = data.students.filter((s) => `${s.className}-${s.section}` === key).length;
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(15);
    }
  });
});

describe("the challenge example", () => {
  const out = parse(DEMO);
  it("reads the context", () => expect(out.context).toEqual({ className: "8", section: "A", subject: "Mathematics", title: "Unit Test 2", maxMarks: 25 }));
  it("splits students and marks", () => expect(out.heard.map((h) => [h.spokenName, h.marks])).toEqual([["Rahul", 18], ["Priya", 22]]));
  it("separates strengths and improvements", () => {
    expect(out.heard[0].strengths.join()).toMatch(/algebra/i);
    expect(out.heard[0].improvements.join()).toMatch(/geometry/i);
    expect(out.heard[0].strengths.join()).not.toMatch(/geometry/i);
    expect(out.heard[1].strengths.join()).toMatch(/problem.solving/i);
  });
  it("matches both confidently", () => expect(out.heard.map((h) => toRow(h, A).match.status)).toEqual(["confident", "confident"]));
});

describe("unpunctuated speech, as recognisers return it", () => {
  const out = parse("class 8 A maths unit test two rahul got eighteen out of twenty five he is good at algebra needs to improve geometry priya got twenty two she participates well in class");
  it("still works", () => {
    expect(out.context).toMatchObject({ className: "8", section: "A", maxMarks: 25, title: "Unit Test 2" });
    expect(out.heard.map((h) => h.marks)).toEqual([18, 22]);
    expect(out.heard[0].improvements.join()).toMatch(/geometry/i);
    expect(out.heard[1].observations.join()).toMatch(/participates/i);
  });
});

describe("Hinglish and Hindi", () => {
  it("reads '25 mein se 18' as 18 of 25", () => {
    const out = parse("Class 8 A maths unit test 2. Rahul ke 25 mein se 18 aaye. Algebra accha hai lekin geometry mein practice karni chahiye. Priya ko 22 mile.");
    expect(out.heard[0]).toMatchObject({ marks: 18, maxMarks: 25 });
    expect(out.heard[0].strengths.join()).toMatch(/algebra/i);
    expect(out.heard[0].improvements.join()).toMatch(/geometry/i);
    expect(out.heard[1].marks).toBe(22);
  });
  it("handles Devanagari from hi-IN recognition", () => {
    const out = parse("कक्षा 8 सेक्शन A गणित यूनिट टेस्ट 2। राहुल के 25 में से 18 आए। प्रिया के 25 में से 22 आए।");
    expect(out.context).toMatchObject({ className: "8", section: "A", subject: "Mathematics", title: "Unit Test 2", maxMarks: 25 });
    expect(out.heard.map((h) => [toRow(h, A).match.studentId, h.marks])).toEqual([["S8A01", 18], ["S8A02", 22]]);
  });
  it("converts number words", () => expect(wordsToDigits("twenty five and atharah, one of the best")).toBe("25 and 18, one of the best"));
});

describe("student identity is never guessed", () => {
  it("asks when two students share a first name", () => expect(matchName("Ananya", A)).toMatchObject({ status: "check", studentId: null, candidates: ["S8A04", "S8A05"] }));
  it("resolves with a surname", () => expect(matchName("Ananya Das", A).studentId).toBe("S8A05"));
  it("asks for two Aaravs", () => expect(matchName("Aarav", B).candidates).toHaveLength(2));
  it("tolerates spelling variants", () => expect(matchName("Sidharth", A).studentId).toBe("S8A12"));
  it("flags unknown names", () => {
    const out = parse("Class 8 A maths class test 4. Gurmeet scored 12 out of 25.");
    expect(toRow(out.heard[0], A).match.status).toBe("unknown");
  });
  it("blocks saving until chosen, and blocks duplicates", () => {
    const rows = parse("Ananya scored 20 out of 25").heard.map((h) => toRow(h, A));
    expect(rowIssues(rows[0], rows, { maxMarks: 25 }).some((i) => i.level === "block")).toBe(true);
    const twice = parse("Priya scored 20. Priya scored 21.").heard.map((h) => toRow(h, A));
    expect(rowIssues(twice[0], twice, {}).map((i) => i.text).join()).toMatch(/twice/);
  });
});

describe("marks are never invented", () => {
  it("leaves unmentioned marks empty", () => expect(parse("Rahul is good at algebra").heard[0].marks).toBeNull());
  it("records absence", () => expect(parse("Rahul was absent. Priya got 20 out of 25").heard[0]).toMatchObject({ absent: true, marks: null }));
  it("blocks marks above maximum", () => {
    const rows = parse("Rahul scored 28").heard.map((h) => toRow(h, A));
    expect(rowIssues(rows[0], rows, { maxMarks: 25 })[0].level).toBe("block");
  });
  it("takes a spoken self-correction and flags it", () => {
    const h = parse("Rahul scored 18, sorry 19").heard[0];
    expect(h.marks).toBe(19);
    expect(h.notes).toHaveLength(1);
  });
  it("does not treat class numbers as marks", () => expect(parse("Class 8 A maths. Rahul is a good student of class 8").heard[0].marks).toBeNull());
});

describe("follow-up questions", () => {
  const settings = { ...data.settings };
  it("asks only for what is missing, one at a time", () => {
    const out = parse("Rahul scored 18. Priya scored 22.");
    let ctx = fillKnown(out.context, settings, data.students);
    const asked: string[] = [];
    const answers: Record<string, string> = { class: "eight A", subject: "maths", title: "unit test two", maxMarks: "twenty five" };
    for (let q = nextQuestion(ctx, out.heard, settings); q; q = nextQuestion(ctx, out.heard, settings)) {
      asked.push(q.slot);
      ctx = applyAnswer(ctx, q.slot, answers[q.slot]);
    }
    expect(asked).toEqual(["class", "subject", "title", "maxMarks"]);
    expect(ctx).toEqual({ className: "8", section: "A", subject: "Mathematics", title: "Unit Test 2", maxMarks: 25 });
  });
  it("asks nothing when everything was said", () => expect(nextQuestion(parse(DEMO).context, parse(DEMO).heard, settings)).toBeNull());
  it("does not read 'a test' as section A", () => expect(parseContext("class 8 a test was held").section).toBeUndefined());
});

describe("voice corrections", () => {
  const rows = parse(DEMO).heard.map((h) => toRow(h, A));
  it("changes only the marks", () => {
    const r = correctRow(rows[0], "nineteen");
    expect(r.marks).toBe(19);
    expect(r.strengths).toEqual(rows[0].strengths);
  });
  it("applies a named correction", () => expect(applyCorrection(rows, "change Priya marks to 23", A).rows.map((r) => r.marks)).toEqual([18, 23]));
  it("adds an observation", () => expect(applyCorrection(rows, "Rahul participates well in class", A).rows[0].observations.join()).toMatch(/participates/i));
});

describe("parent-teacher meetings", () => {
  const text = "I met Rahul's mother today for a parent teacher meeting. His maths performance has been steady this term. He is very good at algebra. His mother said she is worried about his screen time. I suggested daily geometry practice. We agreed that the parents will limit mobile use. Follow up after two weeks.";
  it("is detected", () => {
    expect(detectActivity(text)).toBe("ptm");
    expect(detectActivity(DEMO)).toBe("assessment");
  });
  it("organises the discussion", () => {
    const out = parseTranscript(text, A, "ptm");
    expect(out.heard.map((h) => h.spokenName)).toEqual(["Rahul"]);
    expect(out.meeting.concerns.join()).toMatch(/screen time/);
    expect(out.meeting.strengths.join()).toMatch(/algebra/);
    expect(out.meeting.feedback.join()).toMatch(/geometry practice/);
    expect(out.meeting.actions.join()).toMatch(/limit mobile/);
    expect(out.meeting.followUps.join()).toMatch(/2 weeks/);
    expect(out.meeting.progress.join()).toMatch(/steady/);
  });
});

describe("roster dictation", () => {
  it("splits spoken and pasted names", () => {
    expect(splitNames("rahul sharma next priya nair\n3. Riya Gupta, Priya Nair")).toEqual(["Rahul Sharma", "Priya Nair", "Riya Gupta"]);
  });
});

describe("continuing a round on the review screen", () => {
  it("adds a student who has no card yet", () => {
    const rows = parse(DEMO).heard.map((h) => toRow(h, A));
    const next = applyCorrection(rows, "Sneha got 20 out of 25", A).rows;
    expect(next).toHaveLength(3);
    expect(next[2]).toMatchObject({ marks: 20, match: { studentId: "S8A07" } });
  });
});

describe("saving", () => {
  it("adds records without erasing earlier ones", () => {
    const rows = parse(DEMO).heard.map((h) => toRow(h, A));
    const context = parse(DEMO).context;
    const draft = { ...newDraft("class"), transcript: DEMO, context, rows };
    expect(ACTIVITIES.assessment.blockers(draft)).toEqual([]);
    const first = ACTIVITIES.assessment.save(data, draft, "2026-11-27").data;
    expect(first.records.length).toBe(data.records.length + 2);
    const again = ACTIVITIES.assessment.save(first, { ...draft, rows: [{ ...rows[0], marks: null, strengths: [], improvements: [], observations: ["Neat work"] }] }, "2026-11-28").data;
    expect(again.records.length).toBe(first.records.length);
    expect(again.records.find((r) => r.studentId === "S8A01" && r.observations.includes("Neat work"))).toMatchObject({ marks: 18 });
  });
});

describe("messy speech found while probing", () => {
  it("reads a lower-case section before a subject", () => expect(parseContext("class 8 a science periodic test 1").section).toBe("A"));
  it("fills 'full marks' and flags it", () => {
    const h = parse("Class 8 A maths unit test 3 total marks 25. Zoya got full marks").heard[0];
    expect(h.marks).toBe(25);
    expect(h.notes.join()).toMatch(/full marks/);
  });
  it("does not invent a student called nahi", () => expect(parse("Zoya ko 25 mein se 30 nahi, 20 mile").heard.map((h) => h.spokenName)).toEqual(["Zoya"]));
  it("treats 'can do better' as an area of improvement", () => expect(parse("Rohan scored 15 but he can do better").heard[0].improvements.join()).toMatch(/do better/));
  it("handles a bare roll call", () => expect(parse("Rahul 18 Priya 22 Riya 15 Vikram 9").heard.map((h) => h.marks)).toEqual([18, 22, 15, 9]));
  it("saves without a test name or total, and says what that means", () => {
    const rows = parse("Rahul scored 18").heard.map((h) => toRow(h, A));
    const draft = { ...newDraft("class"), context: { className: "8", section: "A" }, rows };
    expect(ACTIVITIES.assessment.blockers(draft)).toEqual([]);
    expect(savePlan(draft).gaps).toHaveLength(3);
    const out = ACTIVITIES.assessment.save(data, draft, "2026-11-27");
    const test = out.data.assessments.at(-1)!;
    expect(test).toMatchObject({ subject: "General", maxMarks: 0 });
    expect(test.title).toMatch(/^Untitled test/);
    const point = history(out.data, "S8A01").at(-1)!;
    expect(point).toMatchObject({ marks: 18, percent: null });
  });
});
