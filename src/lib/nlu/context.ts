import type { Context } from "../types";

export const SUBJECTS: [string, RegExp][] = [
  ["Social Science", /\b(social (science|studies)|sst|samajik vigyan)\b/i],
  ["Mathematics", /\b(math|maths|mathematics|ganit)\b/i],
  ["Science", /\b(science|vigyan)\b/i],
  ["English", /\b(english|angrezi)\b/i],
  ["Hindi", /\bhindi\b/i],
];

const TITLES: [RegExp, string][] = [
  [/\bunit test\s*(?:number\s*)?(\d+)?/i, "Unit Test"],
  [/\bperiodic test\s*(\d+)?/i, "Periodic Test"],
  [/\bclass test\s*(\d+)?/i, "Class Test"],
  [/\bweekly test\s*(\d+)?/i, "Weekly Test"],
  [/\b(?:mid[\s-]?term|half[\s-]?yearly)(?: exam| test)?()/i, "Mid Term"],
  [/\b(?:final|annual) (?:exam|test)()/i, "Final Exam"],
  [/\bquiz\s*(\d+)?/i, "Quiz"],
  [/\bassignment\s*(\d+)?/i, "Assignment"],
];

const ROMAN: Record<string, string> = { vii: "7", viii: "8", ix: "9" };

/** A subject the teacher added themselves, as it would be spoken. */
const spoken = (subject: string) => new RegExp(`(?<![\\p{L}\\p{N}])${subject.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu");

export function parseContext(text: string, mySubjects: string[] = []): Context {
  const ctx: Context = {};
  const cls = text.match(/\b(?:class|grade|standard|std)\.?\s*(\d{1,2}|viii|vii|ix)(?:th|st|nd|rd)?(?!\d)(?:[\s,-]*(?:section\s*)([a-f])\b|[\s-]*([A-F])\b(?!\s+[a-z]+\s+student))?/i)
    ?? text.match(/\b([6-9]|1[0-2])(?:th)\b(?:[\s,-]*(?:section\s*)?([a-f])\b)?/i);
  if (cls) {
    ctx.className = ROMAN[cls[1].toLowerCase()] ?? cls[1];
    // a bare letter only counts when capitalised, so "class 8 a test" is not section A
    // recognisers sometimes lower-case it: accept that only right before a subject or test name
    const after = text.slice(cls.index! + cls[0].length);
    const clearlySection = /^\s*(?:[,.]|$|maths?\b|mathematics|science|english|hindi|social|unit|periodic|class test|weekly|mid|ganit|vigyan)/i.test(after);
    const section = cls[2] ?? (cls[3] && (cls[3] === cls[3].toUpperCase() || clearlySection) ? cls[3] : undefined);
    if (section) ctx.section = section.toUpperCase();
  }
  const sec = text.match(/\bsection\s*([a-f])\b/i);
  if (sec) ctx.section = sec[1].toUpperCase();
  // the teacher's own subjects count too; at the same spot the longer name wins ("Computer Science" over "Science")
  const known: [string, RegExp][] = [...SUBJECTS, ...mySubjects.filter((m) => !SUBJECTS.some(([n]) => n === m)).map((m): [string, RegExp] => [m, spoken(m)])];
  const hits = known.map(([name, re]) => { const m = text.match(re); return m ? { name, at: m.index!, end: m.index! + m[0].length } : null; }).filter((h) => h !== null);
  const subject = hits.filter((h) => !hits.some((o) => o !== h && o.at <= h.at && o.end >= h.end && o.end - o.at > h.end - h.at)).sort((a, b) => a.at - b.at)[0];
  if (subject) ctx.subject = subject.name;
  for (const [re, label] of TITLES) {
    const m = text.match(re);
    if (m) { ctx.title = m[1] ? `${label} ${m[1]}` : label; break; }
  }
  const max = text.match(/\b(?:max(?:imum)?|total)\s*(?:marks?)?\s*(?:is|are|was|:)?\s*(\d{1,3})\b/i)
    ?? text.match(/\b(\d{1,3})\s*marks?\s*(?:ka|ki|ke)?\s*(?:test|exam|paper)\b/i)
    ?? text.match(/\b(?:test|paper|exam|it)\s+(?:is|was)\s+(?:for|of|out of)\s+(\d{1,3})\b/i);
  if (max) ctx.maxMarks = Number(max[1]);
  return ctx;
}
