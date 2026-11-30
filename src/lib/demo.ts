// Demo mode plays these words instead of using the mic. Only the voice is simulated:
// the words go through the same organising, filling and saving steps as real speech.
import type { Draft, Speaker } from "./types";

export interface DemoLine { speaker?: Speaker; text: string }
export type DemoGroup = "complete" | "gaps" | "trouble";
export const DEMO_GROUPS: Record<DemoGroup, string> = { complete: "Everything is said", gaps: "Something is missing", trouble: "Something goes wrong" };

export interface DemoFlow {
  id: string; kind: Draft["kind"]; group: DemoGroup; name: string; about: string;
  /** each part is one stretch of talking */
  parts: DemoLine[][];
  /** shown when the first part is cut off */
  interruption?: string;
  /** a sample of the teacher filling every gap in one go */
  fill?: string;
  /** played after "Continue transcript", to show the summary being updated */
  more: DemoLine[];
  /** a sample spoken correction, for the voice screen when nothing is missing */
  correct: string;
}

const say = (...lines: string[]): DemoLine[] => lines.map((text) => ({ text }));
const T = (text: string): DemoLine => ({ speaker: "Teacher", text });
const P = (text: string): DemoLine => ({ speaker: "Parent", text });

export const DEMO_FLOWS: DemoFlow[] = [
  { id: "clear", kind: "class", group: "complete", name: "Full class update", about: "Marks and feedback for three students. Ready to save.",
    parts: [say("Class 8 section A, Mathematics, Unit Test 3, out of 25.", "Overall the class has done better than last time.", "Rahul scored 18. He is good at algebra but needs to improve geometry.", "Priya got 22. Excellent problem solving.", "Sneha got 20. She participates well in class.")],
    more: say("Rahul got 19, sorry.", "Priya also helps her classmates."), correct: "Priya got 23. Sneha needs to practise geometry." },
  { id: "hinglish", kind: "class", group: "complete", name: "Hinglish update", about: "Mixed Hindi and English, the way teachers often talk.",
    parts: [say("Class 8 A maths unit test 3.", "Rahul ke 25 mein se 18 aaye, algebra accha hai lekin geometry mein practice karni chahiye.", "Priya ko 25 mein se 22 mile, bahut badhiya.", "Kavya ke 25 mein se 17 aaye.")],
    more: say("Kavya ko 25 mein se 19 mile, sorry."), correct: "Rahul got 19." },
  { id: "correction", kind: "class", group: "complete", name: "A mark is corrected", about: "The teacher fixes a mark mid-sentence, and one student is absent.",
    parts: [say("Class 8 A maths, Unit Test 3, out of 25.", "Rahul scored 18, sorry 19.", "Aman was absent.", "Zoya got full marks.")],
    more: say("Zoya got 24, sorry.", "Rahul participates well in class."), correct: "Rahul needs to practise geometry." },
  { id: "noheader", kind: "class", group: "gaps", name: "No test details", about: "Only names and marks. The class is worked out from the names.",
    parts: [say("Rahul got 18, good at algebra.", "Priya got 22.", "Sneha got 20, needs to practise geometry.")], fill: "Maths. Unit test 3. Out of 25.",
    more: say("Rahul participates well in class."), correct: "Priya got 23." },
  { id: "partial", kind: "class", group: "gaps", name: "Some marks missing", about: "Two students have marks, two have only feedback.",
    parts: [say("Class 8 A maths, Unit Test 3, out of 25.", "Rahul got 18.", "Priya is excellent at problem solving.", "Rohan got 15, weak in fractions.", "Pooja participates well in class.")], fill: "Priya got 23. Pooja got 20.",
    more: say("Rahul needs to practise geometry."), correct: "Rahul got 19." },
  { id: "missing", kind: "class", group: "gaps", name: "Unclear students", about: "Two Ananyas, an unknown name, no test name and a missing mark.",
    parts: [say("Class 8 A maths, out of 25.", "Ananya got 21, very good work.", "Gurmeet got 12.", "Kavya is weak in fractions.", "Rahul got 19.")], fill: "Unit test 3. Ananya Das. Remove Gurmeet. Kavya got 16.",
    more: say("Rahul is good at algebra."), correct: "Rahul got 20." },
  { id: "dropped", kind: "class", group: "trouble", name: "Connection drops", about: "Recording stops midway. You continue, then fix a mark that is too high.",
    parts: [say("Class 8 A maths, Unit Test 3, out of 25.", "Vikram got 28, needs to practise word problems."), say("Aman was absent.", "Pooja got 17, her handwriting is neat.")],
    interruption: "Connection lost. Everything so far is kept. Tap the mic to continue.", fill: "Vikram got 23.",
    more: say("Pooja got 18, sorry."), correct: "Aman needs extra practice in word problems." },

  { id: "meeting", kind: "meeting", group: "complete", name: "Full parent meeting", about: "Progress, a concern, advice, agreed actions and a follow-up.",
    parts: [[
      T("Good morning, thank you for coming."), P("Good morning ma'am."),
      T("Rahul's maths marks have been steady this term. He is very good at algebra. He needs to practise geometry."),
      P("At home he spends too much time on the mobile phone. He does enjoy drawing."),
      T("How long does he study in the evening?"), P("About half an hour. I am worried it is not enough."),
      T("I suggest twenty minutes of geometry practice every day."), P("Yes, we will limit the phone on school days."),
      T("I will share a practice sheet every Friday. Let's meet again after two weeks."),
    ]],
    more: [T("He also participates well in class discussions."), P("We will read with him every evening.")], correct: "We will check the homework diary every Friday." },
  { id: "open-meeting", kind: "meeting", group: "gaps", name: "No next steps agreed", about: "Concerns are discussed, but no action or follow-up is decided.",
    parts: [[
      T("Thank you for coming. I wanted to talk about Priya."), P("Is everything alright ma'am?"),
      T("Priya's science marks are very good. She is confident in class."),
      P("She is stressed before every test. She does not sleep well."),
      T("She should take short breaks while studying."),
    ]], fill: "We will make a study timetable together. Follow up after two weeks.",
    more: [T("She also participates well in group work."), P("We will help her sleep on time.")], correct: "We will check her study plan every Friday." },
  { id: "unnamed-meeting", kind: "meeting", group: "gaps", name: "Student never named", about: "The child is only called \"your son\", so you choose who it is.",
    parts: [[
      T("Thank you for coming in today."), P("Thank you ma'am. How is my son doing?"),
      T("He is very good at drawing diagrams. His homework is often incomplete."),
      P("He watches too much TV in the evening."), P("We will check his homework every night."),
      T("Let's meet again next month."),
    ]], fill: "Vikram Singh.",
    more: [T("He is very helpful in class."), P("We will limit the TV to one hour.")], correct: "We will sign his homework diary daily." },
];

/** Each time the teacher records, the next stretch of the example plays. */
export function demoRounds(flow: DemoFlow): DemoLine[][] {
  const correction: DemoLine = flow.kind === "meeting" ? { speaker: "Teacher", text: `${flow.correct}` } : { text: flow.correct };
  return [...flow.parts, flow.more, [correction]];
}
