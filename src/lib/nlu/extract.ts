import type { HeardStudent } from "../types";

const N = "(\\d{1,3}(?:\\.\\d)?)";
const ABSENT = /\b(?:(?:is|was)\s+)?(?<!\b(?:not|never)\s)(?:absent|not (?:present|there)|wasn't (?:present|there)|did not (?:appear|attend|write)|didn't (?:appear|attend|write)|gair ?hazir|nahi aaya|nahin aaya|nahi aayi)\b(?:\s+(?:hai|tha|thi))?/i;

interface MarkHit { marks: number; max: number | null; at: number; text: string }

function findMarks(text: string): MarkHit[] {
  const patterns: { re: RegExp; marks: number; max?: number }[] = [
    // Hindi order: "25 mein se 18" means 18 out of 25
    { re: new RegExp(`(?:\\b(?:scored|got|ko|ke|ne)\\s+)?\\b${N}\\s*(?:mein|me|main)\\s+se\\s+${N}(?:\\s*(?:marks?|number))?(?:\\s+(?:aaye|aaya|aye|aya|mile|mila|laaye|laye))?(?:\\s+(?:hain|hai))?`, "gi"), marks: 2, max: 1 },
    { re: new RegExp(`(?:\\b(?:has\\s+)?(?:scored|got|gets|obtained|secured|received|marks(?:\\s+(?:is|are|to))?)\\s+)?(?<!\\d)${N}\\s*(?:out of|upon|/)\\s*${N}(?:\\s*marks?)?`, "gi"), marks: 1, max: 2 },
    { re: new RegExp(`\\b(?:scored|score is|got|gets|obtained|secured|received|marks?(?:\\s+(?:is|are|to|should be))?)\\s+(?:only\\s+)?${N}(?:\\s*marks?)?\\b`, "gi"), marks: 1 },
    { re: new RegExp(`\\b${N}\\s*(?:marks?|number|ank)\\b(?!\\s*(?:ka|ki|ke)?\\s*(?:test|exam|paper))(?:\\s+(?:aaye|aaya|mile|mila|liye|laaye|laye))?(?:\\s+(?:hain|hai))?`, "gi"), marks: 1 },
    { re: new RegExp(`\\b(?:ke|ko|ne)\\s+${N}(?:\\s+(?:aaye|aaya|aye|aya|mile|mila|laaye|laye))(?:\\s+(?:hain|hai))?`, "gi"), marks: 1 },
    // "Priya ko 22", "Rahul ko 20 karo"
    { re: new RegExp(`^[\\s,:-]*(?:ko|ke|ne)\\s+${N}(?=$|\\s*[,.;]|\\s+(?:karo|kar do|kardo)\\b)(?:\\s+(?:karo|kar do|kardo))?`, "gi"), marks: 1 },
    // the name was followed directly by a number: "Priya 22"
    { re: new RegExp(`^[\\s,:-]*${N}(?!\\s*(?:th|st|nd|rd|times))(?=$|[\\s,.;])`, "gi"), marks: 1 },
    // corrections: "sorry, 19"
    { re: new RegExp(`\\b(?:sorry|actually|no wait|i mean|correction|make that|scratch that)[\\s,]+(?:it(?:'s| is| was)\\s+)?${N}\\b`, "gi"), marks: 1 },
    // "no, 16", "nahi nahi 16", "not 18, 15"
    { re: new RegExp(`(?<=(?:^|[,.;])\\s*)(?:no|nahin?(?:\\s+nahin?)?)[\\s,]+${N}\\b`, "gi"), marks: 1 },
    { re: new RegExp(`\\bnot\\s+\\d{1,3}(?:\\.\\d)?[\\s,]+(?:but\\s+)?${N}\\b`, "gi"), marks: 1 },
  ];
  const hits: MarkHit[] = [];
  for (const p of patterns) {
    for (const m of text.matchAll(p.re)) {
      const at = m.index!, end = at + m[0].length;
      if (hits.some((h) => at < h.at + h.text.length && end > h.at)) continue;
      hits.push({ marks: Number(m[p.marks]), max: p.max ? Number(m[p.max]) : null, at, text: m[0] });
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

const IMPROVE = /\b(needs? (?:to )?(?:improve|work|practi[cs]e|focus|attention|revise|more)|has to (?:improve|work)|should (?:improve|work|practi[cs]e|focus|revise)|improvement|improve (?:in|on|his|her)|weak|struggl\w*|difficulty|difficulties|not (?:very )?(?:good|strong|clear|confident)|poor|mistakes|confus\w*|careless|(?:did not|didn't) do well|can do (?:much )?better|work on|focus on|kamzor|sudhar|dhyan dena|mehnat (?:karni|karne)|practice (?:karni|karne|chahiye|ki zaroorat)|mushkil|dikkat|galti\w*)\b/i;
const OBSERVE = /\b(particip\w*|homework|attenti\w*|behavio\w*|attendance|talkative|talks|distract\w*|disciplin\w*|punctual|late|shy|quiet|regular|irregular|sleepy|helps|curious|asks (?:good )?questions|interest\w*|sincere|hardworking|hard working|neat|class mein)\b/i;
const STRENGTH = /\b(good|great|excellent|strong|outstanding|brilliant|very well|doing well|well done|improved|improving|confident|mastered|clear (?:concepts|understanding)|understands|accha|achha|acha|acchi|achhi|acche|badhiya|shandaar|mazboot|tez)\b/i;

const BREAKS = /[.!?;]+(?!\d)|,|\b(?=(?:but|however|although|lekin|magar)\b)|\b(?=(?:he|she|they)\s+(?:is|are|has|needs?|should|can|was|also|participates|does|did|keeps|got)\b)|\b(?=and\s+(?:needs?|should|has|is|good|very|excellent|weak)\b)|\b(?=(?<!(?:he|she|they|and|but|also|lekin)\s)needs? to\b)/i;

const ADVICE = /\b(?:needs?|weak (?:in|at)|struggl\w*|has to|should (?:improve|work|practi[cs]e|focus|revise))\b/i;

/** "good in algebra needs practice in geometry": the praise and the advice are separate points. */
function splitAdvice(clause: string): string[] {
  const at = clause.match(ADVICE)?.index;
  if (!at) return [clause];
  const before = clause.slice(0, at);
  return STRENGTH.test(before) && !IMPROVE.test(before) ? [before, clause.slice(at)] : [clause];
}

function tidy(clause: string): string {
  let c = clause.trim();
  for (let prev = ""; prev !== c; ) {
    prev = c;
    c = c.replace(/^(?:but|however|although|and|also|he|she|they|is|are|has been|was|lekin|magar|par|aur|woh|wo|usko|use|unko|overall)\b[\s,]*/i, "")
      .replace(/[\s,]+(?:and|but|also|aur|lekin|magar|hai|hain)$/i, "");
  }
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : "";
}

export function extractStudent(spokenName: string, text: string): HeardStudent {
  const out: HeardStudent = { spokenName, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] };
  let rest = text;
  if (ABSENT.test(rest)) { out.absent = true; rest = rest.replace(ABSENT, ". "); }
  const hits = findMarks(rest);
  // "Rahul is good at algebra, 18": the only number, said last
  const tail = !hits.length && (rest.match(/\d+/g)?.length === 1) ? rest.match(/,\s*(\d{1,3}(?:\.\d)?)\s*[.!]?\s*$/) : null;
  if (tail) hits.push({ marks: Number(tail[1]), max: null, at: tail.index!, text: tail[0] });
  const unsure = rest.match(/\b(\d{1,3})\s+(?:or|ya)\s+(\d{1,3})\b/i);
  if (unsure) {
    out.notes.push(`Heard "${unsure[0]}". Please add the right mark.`);
    rest = hits.reduceRight((r, h) => r.slice(0, h.at) + ". " + r.slice(h.at + h.text.length), rest).replace(/\b(?:or|ya)\s+\d{1,3}\b/gi, "");
  } else if (hits.length) {
    const last = hits[hits.length - 1];
    out.marks = last.marks;
    out.maxMarks = last.max ?? hits.find((h) => h.max !== null)?.max ?? null;
    if (new Set(hits.map((h) => h.marks)).size > 1)
      out.notes.push(`Heard more than one mark (${hits.map((h) => h.marks).join(", ")}). Used the last one.`);
    for (const h of [...hits].reverse()) rest = rest.slice(0, h.at) + ". " + rest.slice(h.at + h.text.length);
  }
  // a number that was heard but not used must never vanish quietly
  const stray = rest.match(/(?<!\b(?:test|quiz|assignment|roll|class|chapter|exercise|section|grade|unit|number|no|out of|lesson|question|table of)\s*)\b\d{1,3}(?:\.\d)?\b(?!\s*(?:th|st|nd|rd|times|weeks?|days?|months?|minutes?|hours?|questions?|chapters?|sums?|%))/i);
  if (stray && !unsure) out.notes.push(`Heard "${stray[0]}" but did not use it as a mark. Please check.`);
  for (const raw of rest.split(new RegExp(BREAKS, "gi")).flatMap((c) => splitAdvice(c ?? ""))) {
    const clause = tidy(raw ?? "");
    if (clause.replace(/[^A-Za-z]/g, "").length < 4 || /^(sorry|actually|no wait|i mean|okay|next|then|correction|next is|and next|first|firstly|good morning)$/i.test(clause)) continue;
    if (/\bnot absent\b/i.test(clause)) continue;
    if (/\bnot (?:weak|poor|careless|struggling)\b/i.test(clause)) out.strengths.push(clause);
    else if (IMPROVE.test(clause)) out.improvements.push(clause);
    else if (OBSERVE.test(clause)) out.observations.push(clause);
    else if (STRENGTH.test(clause)) out.strengths.push(clause);
    else out.observations.push(clause);
  }
  return out;
}
