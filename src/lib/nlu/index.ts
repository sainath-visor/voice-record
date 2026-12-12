import type { ActivityId, Context, HeardStudent, Match, MeetingFields, Row, Student } from "../types";
import { parseContext } from "./context";
import { extractStudent } from "./extract";
import { matchName } from "./match";
import { prepare } from "./prepare";
import { wordsToDigits } from "./numbers";
import { romanise } from "./hindi";
import { parseMeeting } from "./ptm";
import { findSegments } from "./segment";

export const normalise = (text: string) => romanise(wordsToDigits(text)).replace(/\s+/g, " ").trim();

export function detectActivity(text: string): ActivityId {
  const t = normalise(text);
  const person = /\b(parent|parents|mother|father|guardian|mummy|papa|abhibhavak|ptm)\b/i.test(t);
  const talk = /\b(meeting|met|spoke|talked|discussion|discussed|ptm|baat|called|visited)\b/i.test(t);
  return person && talk ? "ptm" : "assessment";
}

export interface Parsed { context: Context; heard: HeardStudent[]; meeting: MeetingFields; unapplied?: string[] }

/** The built-in parser. Needs no key and no network. */
export function parseTranscript(transcript: string, roster: Student[], activity: ActivityId, mySubjects: string[] = []): Parsed {
  const said = normalise(transcript);
  const { text, unapplied } = activity === "assessment" ? prepare(said, roster) : { text: said, unapplied: [] };
  const { header, segments } = findSegments(text, roster, mySubjects);
  // what was said before the first student wins; later text only fills gaps
  const context: Context = { ...parseContext(text, mySubjects), ...parseContext(header, mySubjects) };
  const heard = segments.map((s) => extractStudent(s.spokenName, s.text));
  if (activity === "assessment") {
    // the total said up front beats anything said later, such as "next test is out of 50"
    const upFront = parseContext(header, mySubjects).maxMarks ?? header.match(/\bout of (\d{1,3})\b/i)?.[1];
    if (upFront !== undefined) context.maxMarks = Number(upFront);
    else if (context.maxMarks === undefined) {
      const maxima = heard.map((h) => h.maxMarks).filter((m): m is number => m !== null);
      if (maxima.length) context.maxMarks = mostCommon(maxima);
    }
    heard.forEach((h) => fillFullMarks(h, context.maxMarks));
    return { context, heard, meeting: parseMeeting(""), unapplied };
  }
  // a meeting is about one child: keep the first one that matches the roster
  const subject = segments.find((s) => matchName(s.spokenName, roster).status !== "unknown")
    ?? roster.map((r) => ({ spokenName: r.name.split(" ")[0] })).find((r) => new RegExp(`\\b${r.spokenName}\\b`, "i").test(text));
  return { context, heard: subject ? [extractStudent(subject.spokenName, "")] : [], meeting: parseMeeting(text) };
}

const FULL = /\b(?:(?:got|scored|has got|secured) )?full marks\b|\bpoore (?:marks|number)\b/i;

/** "Full marks" is a number once the maximum is known. It is flagged so the teacher sees it. */
export function fillFullMarks(h: HeardStudent, max: number | undefined) {
  if (h.marks !== null || !max || !h.observations.some((o) => FULL.test(o))) return;
  h.marks = max;
  h.observations = h.observations.filter((o) => !FULL.test(o));
  h.notes.push(`Heard "full marks". Filled in ${max}.`);
}

function mostCommon(values: number[]): number {
  const count = (v: number) => values.filter((x) => x === v).length;
  return values.reduce((best, v) => (count(v) > count(best) ? v : best), values[0]);
}

export const rosterFor = (students: Student[], ctx: Context) =>
  students.filter((s) => s.className === ctx.className && s.section === ctx.section);

let counter = 0;
export function toRow(h: HeardStudent, roster: Student[], match?: Match): Row {
  return { ...h, key: `row-${Date.now().toString(36)}-${counter++}`, match: match ?? matchName(h.spokenName, roster) };
}
