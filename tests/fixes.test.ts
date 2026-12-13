import { describe, expect, it } from "vitest";
import { fillByVoice, fixName, mergeSame, newDraft, organise } from "../src/lib/nlu/dialog";
import { reconcile } from "../src/lib/nlu/reconcile";
import { seedData } from "../src/lib/seed";

const data = seedData();
const note = (said: string) => organise({ ...newDraft("class"), transcript: `Class 8 A maths unit test. ${said}` }, data);
const cards = (d: ReturnType<typeof note>) => d.rows.map((r) => [r.spokenName.split(" ")[0], r.marks]);

describe("what the mic gets wrong", () => {
  it("reads the teacher's own words: 'code' for 'scored', and a broken 'out of'", () => {
    const d = note("I am talking about student Rahul. yes code 27 out of. 30. now this is about Rahul. Rahul has code 27. he is very he has done well in mathematics. not so well in arithmetics. he has to improve handwriting");
    expect(cards(d)).toEqual([["Rahul", 27]]);
    expect(d.context.maxMarks).toBe(30);
    expect(d.rows[0].steps?.join()).toMatch(/handwriting/i);
    expect(d.rows[0].improvements.join()).toMatch(/arithmetic/i);
  });

  const two = () => note("Rahul is good at algebra. Gurmeet got 18.");
  it.each(["Merge Gurmeet with Rahul.", "Gurmeet is actually Rahul.", "Change Gurmeet to Rahul."])("merges by voice: %s", (said) => {
    expect(cards(fillByVoice(two(), data, said).draft)).toEqual([["Rahul", 18]]);
    const d = two();
    expect(cards(organise({ ...d, transcript: `${d.transcript} ${said}` }, data))).toEqual([["Rahul", 18]]);
  });
  it("removes by voice while still talking", () => expect(cards(note("Rahul got 20. Gurmeet got 18. Remove Gurmeet."))).toEqual([["Rahul", 20]]));
  it("renames a card to a child who has none", () => expect(cards(fixName(two(), data, "Gurmeet", "Priya Nair"))).toEqual([["Rahul", null], ["Priya", 18]]));
  it("keeps the fix when the teacher says the wrong name again", () => {
    const d = fixName(two(), data, "Gurmeet", "Rahul Sharma");
    expect(cards(organise({ ...d, transcript: `${d.transcript} Gurmeet is weak in fractions.` }, data))).toEqual([["Rahul", 18]]);
  });
  it("asks which mark is right when the merged cards differ", () => {
    const d = fixName(note("Rahul got 20. Gurmeet got 18."), data, "Gurmeet", "Rahul Sharma");
    expect(d.rows).toHaveLength(1);
    expect(d.rows[0].conflict).toEqual({ rules: 20, ai: 18 });
  });
  it("joins two cards for one child", () => {
    const d = note("Rahul got 20. Gurmeet is good at algebra.");
    const same = { ...d, rows: d.rows.map((r) => ({ ...r, match: d.rows[0].match })) };
    expect(mergeSame(same, data, same.rows[0].key).rows).toHaveLength(1);
  });
  it("leaves a mark correction alone", () => expect(cards(note("Rahul got 18. Change Rahul to 19."))).toEqual([["Rahul", 19]]));
});

describe("sorting what was said", () => {
  const said = "Rahul. student score 79. yes done well. in basic mathematics. not done well in terms of advanced mathematics. yes to practice everyday";
  it("files advice, joins a broken sentence and does not repeat the mark", () => {
    const r = organise({ ...newDraft("class"), transcript: `Class 8 A maths mid term. ${said}` }, data).rows[0];
    expect(r.marks).toBe(79);
    expect(r.strengths).toEqual(["Has done well in basic mathematics"]);
    expect(r.improvements.join()).toMatch(/advanced mathematics/i);
    expect(r.steps?.join()).toMatch(/practice everyday/i);
    expect(r.observations).toEqual([]);
  });
  it("takes the AI's sorting but not its mark", () => {
    const d = organise({ ...newDraft("class"), transcript: `Class 8 A maths mid term. Rahul got 79. he likes to practice` }, data);
    const out = reconcile(d, { context: {}, heard: [{ spokenName: "Rahul", marks: 97, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], steps: ["Practise every day"], notes: [] }] }, data.students);
    expect(out.rows[0]).toMatchObject({ marks: 79, steps: ["Practise every day"], observations: [], conflict: { rules: 79, ai: 97 } });
  });
});

describe("details tapped while recording", () => {
  it("win over what was heard and survive more talking", () => {
    const d = organise({ ...newDraft("class"), chosen: { className: "8", section: "A", subject: "Science", title: "Mid Term" }, transcript: "Rahul got 79" }, data);
    expect(d.context).toMatchObject({ className: "8", section: "A", subject: "Science", title: "Mid Term", maxMarks: 100 });
    expect(organise({ ...d, transcript: `${d.transcript}. Priya got 80` }, data).context.subject).toBe("Science");
  });
  it("reads 'unit term' as a unit test", () => expect(note("unit term. Rahul got 18").context.title).toMatch(/Unit Test/));
});

it("never takes a class or test name the model made up", () => {
  const d = organise({ ...newDraft("class"), transcript: "Rahul got 18" }, data);
  const out = reconcile(d, { context: { className: "0", section: "A", title: "Assessment", subject: "Mathematics" }, heard: [] }, data.students);
  expect(out.context.title).toBeUndefined();
  expect(out.context.className).toBe(d.context.className);
  expect(out.context.subject).toBe("Mathematics");
});
