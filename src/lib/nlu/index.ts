import type { ActivityId, Context, HeardStudent, Match, MeetingFields, Row, Student } from "../types";
import { parseContext } from "./context";
import { extractStudent } from "./extract";
import { matchName } from "./match";
import { prepare } from "./prepare";
import { wordsToDigits } from "./numbers";
import { romanise } from "./hindi";
import { parseMeeting } from "./ptm";
import { findSegments } from "./segment";

// what speech recognition commonly writes for classroom phrases
const MISHEARD: [RegExp, string][] = [
  [/\b(has |have |he |she )(?:code|cord|court|scar)(?= \d)/gi, "$1scored"],
  [/\byes (?:code|cord|court|scar)(?= \d)/gi, "scored"],
  [/\byes (?=to (?:practi[cs]e|improve|work|revise|focus|read)\b|done\b)/gi, "he has "],
  [/\bunit term\b/gi, "unit test"],
  [/\bout of\s*[.,]\s*(?=\d)/gi, "out of "],
];

export const normalise = (text: string) => MISHEARD.reduce((t, [re, to]) => t.replace(re, to), romanise(wordsToDigits(text)).replace(/\s+/g, " ")).trim();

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
  const named = segments.map((s) => {
    const h = extractStudent(s.spokenName, s.text);
    if (s.afterCue) h.corrected = true;
    return h;
  });
  const heard = activity === "assessment" ? [...namelessMarks(header), ...named] : named;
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

// details of the test itself, whose numbers are not anyone's mark
const ABOUT_TEST = /\b(?:class|grade|standard|std)\.?\s*\d{1,2}(?:th|st|nd|rd)?(?:\s*(?:section\s*)?[a-f]\b)?|\b(?:unit|periodic|class|weekly)?\s*(?:test|quiz|assignment)\s*(?:number\s*)?\d+|\b(?:out of|total(?:\s+marks)?(?:\s+is)?|max(?:imum)?(?:\s+marks)?(?:\s+is)?)\s*\d{1,3}|\b\d{1,3}\s*marks?\s*(?:ka|ki|ke)?\s*(?:test|exam|paper)|\broll\s+(?:number\s+|no\s+)?\d{1,3}/gi;
const LONE = /^(?:(?:and|then|also|next)\s+)?(?:(?:he|she|someone)\s+)?(?:(?:has\s+)?(?:got|scored|secured)\s+(\d{1,3}(?:\.\d)?)(?:\s*marks?)?|(\d{1,3}(?:\.\d)?)(?:\s*(?:marks?|number))?(?:\s+(?:aaye|aaya|mile|mila))?(?:\s+hain?)?)$/i;

/** Marks said before, or without, any name. The teacher is asked whose they are. */
export function namelessMarks(header: string): HeardStudent[] {
  return header.replace(ABOUT_TEST, " , ").split(/[,;!?]+|\.(?!\d)/).flatMap((part) => {
    const m = part.replace(/\s+/g, " ").trim().match(LONE);
    return m ? [{ ...extractStudent("", ""), marks: Number(m[1] ?? m[2]) }] : [];
  });
}

export const rosterFor = (students: Student[], ctx: Context) =>
  students.filter((s) => s.className === ctx.className && s.section === ctx.section);

let counter = 0;
export function toRow(h: HeardStudent, roster: Student[], match?: Match): Row {
  const conflict = h.earlier === undefined ? undefined : { rules: h.earlier, ai: h.marks };
  return { ...h, conflict, key: `row-${Date.now().toString(36)}-${counter++}`, match: match ?? matchName(h.spokenName, roster) };
}
