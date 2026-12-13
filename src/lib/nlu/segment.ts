import type { Student } from "../types";
import { similarity } from "./match";

export interface Segment { spokenName: string; text: string;
  /** a "sorry" or "actually" just before the name */
  afterCue?: boolean }

// Words that can sit next to "scored" or "is" but are never a student's name.
export const STOP = new Set(("a an the and but also he she they his her their him them it its is are was were has have had who whom which that this these those today yesterday " +
  "i we you my our your class section grade standard test unit exam paper quiz assignment periodic weekly mid term final annual maths math mathematics science english hindi social studies " +
  "subject marks mark total maximum max out of in on at to for with from by as scored score got gets obtained secured good very excellent great weak strong well needs need improve improved " +
  "performance student students next then now okay ok so evaluated checked everyone all both some one no not sorry actually wait number absent present homework overall " +
  "parent parents mother father meeting spoke talked discussion teacher sir madam mam ptm concern concerns follow action feedback progress " +
  "ke ko ne ki ka hai hain tha thi mein me se aur lekin magar par bhi toh yeh woh uska uski unka usne accha achha acha acchi achhi bahut kamzor aaye aaya mile mila " +
  "algebra geometry fractions grammar reading writing handwriting spelling comprehension arithmetic physics chemistry biology history geography civics he's she's keep keeps overall also however " +
  "nahi nahin haan bas kiya kiye diya liya correction wait make change scratch galti " +
  "mean upon been papa mummy else sabko sab sabhi everybody kaha bola said says there here present remove delete swap change " +
  "only just full almost about around roll " +
  "solving problem skills concept concepts participation attention focus practice practise more really quite").split(" "));

// capitalised words that open a sentence but are not a child
const NOT_NAME = new Set(("attendance behaviour behavior discipline notebook classwork project answers calculation drawing sports music art nothing something everything most many few half boys girls children kids " +
  "improvement improvements strength strengths weakness performance what done not his her practice " +
  "good morning afternoon evening thank thanks please however but finally first second last next everybody overall participation handwriting homework").split(" "));
export const couldBeName = (word: string) => /^[A-Z][a-z]{2,}$/.test(word) && !STOP.has(word.toLowerCase()) && !NOT_NAME.has(word.toLowerCase());

/** The child named in passing, as in "I met Arya's mother", whether or not they are on a list. */
export function introducedName(text: string): string | undefined {
  const patterns = [/\b([A-Z][a-z]+)'s\s+(?:mother|father|parents?|mum|mom|dad|mummy|papa|guardian)\b/g, /\b(?:[Mm]other|[Ff]ather|[Pp]arents?|[Gg]uardian)\s+of\s+([A-Z][a-z]+)/g, /\b(?:met|about|regarding|named|called|[Nn]ame is|[Ss]tudent)\s+([A-Z][a-z]+)/g];
  return patterns.flatMap((re) => [...text.matchAll(re)].map((m) => m[1])).find(couldBeName);
}

// What typically follows a name when a teacher starts talking about a new student.
const TRIGGER = /^[\s,:-]*(?:has\s+\d{1,3}(?:\.\d)?\s*marks?\b|(?:has\s+)?(?:scored|got|gets|obtained|secured|received)\b|(?:is|was)\s+absent\b|absent\b|ke\b|ko\b|ne\b|\d{1,3}(?:\.\d)?\b(?!\s*(?:th|st|nd|rd)))/i;

export function findSegments(text: string, roster: Student[], ignore: string[] = []): { header: string; segments: Segment[] } {
  // words in the teacher's own subject names are never students
  const skip = new Set(ignore.flatMap((s) => s.toLowerCase().split(/\s+/)));
  const tokens = [...text.matchAll(/[A-Za-z][A-Za-z']*/g)].map((m) => ({ word: m[0].replace(/'s$/, ""), start: m.index!, end: m.index! + m[0].length }));
  const firsts = new Map(roster.map((r) => [r.name.split(" ")[0].toLowerCase(), r.name]));
  const surnames = new Set(roster.map((r) => r.name.split(" ").slice(1).join(" ").toLowerCase()));
  const mentions: { name: string; start: number; end: number }[] = [];

  // a roll number that could not be turned into a name yet still starts a card of its own
  for (const m of text.matchAll(/\broll\s+(?:number\s+|no\s+)?\d{1,3}\b/gi))
    mentions.push({ name: m[0], start: m.index, end: m.index + m[0].length });

  for (let i = 0; i < tokens.length; i++) {
    const { word, start } = tokens[i];
    let end = tokens[i].end;
    const lower = word.toLowerCase();
    if (lower.length < 3 || (STOP.has(lower) && !firsts.has(lower)) || (skip.has(lower) && !firsts.has(lower))) continue;
    const exact = firsts.has(lower);
    const next = tokens[i + 1];
    let name = word;
    let hasSurname = false;
    if (next && /^\s+$/.test(text.slice(end, next.start))) {
      const nl = next.word.toLowerCase();
      const fuzzySurname = !STOP.has(nl) && /^[A-Z]/.test(next.word) && [...surnames].some((s) => similarity(s, nl) >= 0.9);
      if (surnames.has(nl) || fuzzySurname) { name = `${word} ${next.word}`; end = next.end; hasSurname = true; }
    }
    // "for student Arya the score is 26": calling someone a student is enough to open a card
    const named = !exact && couldBeName(word) && /\b[Ss]tudent(?:'s)?\s+(?:(?:name\s+is|named|called)\s+)?$/.test(text.slice(0, start));
    // "the bus got", "the storage 26": a word after "the" is a thing, not a child
    if (!exact && !hasSurname && /\b(?:the|a|an)\s+$/i.test(text.slice(0, start))) continue;
    // "better than Priya", "helps Priya": spoken about, not the student being marked
    if (/\b(?:than|helps?|helping|like|beats?|from)\s+$/i.test(text.slice(0, start)) || /^\s+se\s+(?:better|accha|achha|zyada|kam)\b/i.test(text.slice(end))) continue;
    // a first name with a surname nobody has, such as "Rahul Verma", is asked about as one name
    if (!hasSurname && exact && next && /^\s+$/.test(text.slice(end, next.start)) && /^[A-Z][a-z]{2,}$/.test(next.word)
      && !STOP.has(next.word.toLowerCase()) && !firsts.has(next.word.toLowerCase()) && TRIGGER.test(text.slice(next.end))) {
      name = `${word} ${next.word}`; end = next.end; hasSurname = true;
    }
    const triggered = TRIGGER.test(text.slice(end));
    const startsSentence = /(^|[.!?]\s*)$/.test(text.slice(0, start));
    const fuzzy = !exact && /^[A-Z]/.test(word) && startsSentence &&
      [...firsts.keys()].some((f) => similarity(f, lower) >= 0.86);
    // Unknown names are still captured (and flagged) when speech clearly introduces a student.
    // "Arya is good at algebra": a new name opening a sentence, followed by something said about them
    const about = !exact && !skip.has(lower) && couldBeName(word) && startsSentence && /^\s+(?:is|was|has|did|does|needs|can|should)\b/i.test(text.slice(end));
    if (!(exact || triggered || fuzzy || named || about || (hasSurname && startsSentence))) continue;
    mentions.push({ name, start, end });
    if (hasSurname) i++;
  }

  mentions.sort((a, b) => a.start - b.start);
  const segments = mentions.map((m, i) => ({
    spokenName: m.name,
    afterCue: /\b(?:sorry|actually|no wait|i mean|correction)\b[\s,.]*$/i.test(text.slice(0, m.start)),
    text: text.slice(m.end, mentions[i + 1]?.start ?? text.length).trim(),
  }));
  return { header: mentions.length ? text.slice(0, mentions[0].start) : text, segments };
}
