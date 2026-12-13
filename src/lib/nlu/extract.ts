import type { HeardStudent } from "../types";

const N = "(\\d{1,3}(?:\\.\\d)?)";
const ABSENT = /\b(?:(?:is|was)\s+)?(?<!\b(?:not|never)\s)(?:absent|not (?:present|there)|wasn't (?:present|there)|did not (?:appear|attend|write)|didn't (?:appear|attend|write)|gair ?hazir|(?:aaj )?nahin? (?:aaya|aayi|aayaa))\b(?:\s+(?:hai|tha|thi))?/i;

interface MarkHit { marks: number; max: number | null; at: number; text: string }

function findMarks(text: string): MarkHit[] {
  const patterns: { re: RegExp; marks: number; max?: number }[] = [
    // Hindi order: "25 mein se 18" means 18 out of 25
    { re: new RegExp(`(?:\\b(?:scored|got|ko|ke|ne)\\s+)?\\b${N}\\s*(?:mein|me|main)\\s+se\\s+${N}(?:\\s*(?:marks?|number))?(?:\\s+(?:aaye|aaya|aye|aya|mile|mila|laaye|laye))?(?:\\s+(?:hain|hai))?`, "gi"), marks: 2, max: 1 },
    { re: new RegExp(`(?:\\b(?:has\\s+)?(?:scored|got|gets|obtained|secured|received|marks(?:\\s+(?:is|are|to))?)\\s+)?(?<!\\d)${N}\\s*(?:out of|upon|/)\\s*${N}(?:\\s*marks?)?`, "gi"), marks: 1, max: 2 },
    { re: new RegExp(`\\b(?:scored|score(?: is)?|got|gets|obtained|secured|received|marks?(?:\\s+(?:is|are|to|should be))?)\\s+(?:only\\s+)?${N}(?:\\s*marks?)?\\b`, "gi"), marks: 1 },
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
    // "change that to 16", "make it 16"
    { re: new RegExp(`\\b(?:change|make|correct|update)\\s+(?:that|it|this|his|her)?\\s*(?:marks?\\s+)?(?:to\\s+)?${N}\\b`, "gi"), marks: 1 },
    // "18 nahi 16"
    { re: new RegExp(`(?<=\\d\\s*(?:mile|aaye)?[\\s,]+)(?:nahin?|not|no)[\\s,]+${N}(?:\\s+(?:mile|aaye|hai))?`, "gi"), marks: 1 },
    // "18, sorry" and "wait, it is 13"
    { re: new RegExp(`(?<=[.!?,;]\\s*)${N}[\\s,]+sorry\\b(?=\\s*(?:[.!?]|$))`, "gi"), marks: 1 },
    { re: new RegExp(`\\bwait[\\s,]+it(?:'s| is| was)\\s+${N}\\b`, "gi"), marks: 1 },
    // "Rahul ka 16 karo"
    { re: new RegExp(`\\b(?:ka|ke|ko)\\s+${N}\\s+(?:karo|kar do|kardo|kar dijiye)\\b`, "gi"), marks: 1 },
    // "Priya with 22"
    { re: new RegExp(`^[\\s,:-]*with\\s+${N}(?!\\s*(?:weeks?|days?|minutes?|questions?|mistakes?|others?))`, "gi"), marks: 1 },
  ];
  const hits: MarkHit[] = [];
  for (const p of patterns) {
    for (const m of text.matchAll(p.re)) {
      const at = m.index!, end = at + m[0].length;
      if (/^\s*(?:marks?\s+)?(?:more|less|better|higher|lower|zyada|kam)\b/i.test(text.slice(end))) continue;
      if (hits.some((h) => at < h.at + h.text.length && end > h.at)) continue;
      hits.push({ marks: Number(m[p.marks]), max: p.max ? Number(m[p.max]) : null, at, text: m[0] });
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

const IMPROVE = /\b(needs? (?:to )?(?:improve|work|practi[cs]e|focus|attention|revise|more)|has to (?:improve|work)|should (?:improve|work|practi[cs]e|focus|revise)|improvement|improve (?:in|on|his|her)|weak|struggl\w*|difficulty|difficulties|not (?:very )?(?:good|strong|clear|confident)|poor|mistakes|confus\w*|careless|(?:did not|didn't) do well|can do (?:much )?better|could be better|not (?:so|very|that|too) (?:well|good|strong)|not (?:well|done well)|did(?: not|n't) do|could(?: not|n't) (?!come|attend)|cannot|can't|unable|lacks?|lacking|forgets?|weakness|needs? improvement|work on|focus on|kamzor|sudhar|dhyan dena|mehnat (?:karni|karne)|practice (?:karni|karne|chahiye|ki zaroorat)|mushkil|dikkat|galti\w*)\b/i;
const OBSERVE = /\b(particip\w*|homework|attenti\w*|behavio\w*|attendance|talkative|talks|distract\w*|disciplin\w*|punctual|late|shy|quiet|regular|irregular|sleepy|helps|curious|asks (?:good )?questions|interest\w*|sincere|hardworking|hard working|neat|class mein)\b/i;
const STRENGTH = /\b(good|great|excellent|strong|outstanding|brilliant|very well|doing well|well done|did well|done well|did (?:really|quite) well|nicely|able to|quickly|neatly|improved|improving|confident|mastered|clear (?:concepts|understanding)|understands|accha|achha|acha|acchi|achhi|acche|badhiya|shandaar|mazboot|tez)\b/i;

// headings a teacher may say out loud, which decide where the words after them belong
const GOOD_HEAD = /^(?:what (?:(?:he|she|they) )?(?:did|was done) well (?:was|is)|done well|(?:(?:his|her) )?strengths?(?: (?:is|are))?)\s*[:\s]\s*/i;
const BAD_HEAD = /^(?:what (?:(?:he|she|they) )?(?:(?:did(?: not|n't) do)|was not done) well (?:was|is)|not done well|(?:(?:his|her) )?weakness(?:es)?(?: (?:is|are))?)\s*[:\s]\s*/i;
const STEP_HEAD = /^(?:improvements?|next steps?|how to improve|to improve)(?:\s*:|\s+(?:is|are)\b\s*:?|\s+would be)\s*(?:to\s+)?/i;
// advice on what to do next, as opposed to what is weak
const STEP = /\b(?:should|must)\b|\b(?:has|have) to\b|\bto practi[cs]e\b|\bpracti[cs]e (?:daily|every ?day|regularly)\b|^try to\b|\bneeds? to (?:read|revise|write|solve|attempt|ask|listen|submit|sleep|practi[cs]e (?:daily|every ?day|tables|more))\b/i;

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

/** Words that mean "that was wrong". What they refer to is not always clear. */
const TAKE_BACK = /\b(?:remove|delete|hata(?:o| do| dijiye)?|swap|ulta|instead|i meant|that was|wasn't|galti se|(?:his|her) (?:marks? )?is)\b|\b(?:not|nahin?)\s+\d/i;
const CUE = /\b(?:wait|maaf (?:kijiye|karna|karo)|sorry|actually|no wait|i mean|correction|scratch that|make (?:that|it)|change|nahin?|no)\b/i;
/** Whether these words say something about how a child is doing. */
export const isFeedback = (text: string) => IMPROVE.test(text) || STRENGTH.test(text) || STEP.test(text);

/** Left-over words from a correction or a broken sentence. They are not feedback about anyone. */
const FILLER = /^(?:i meant?|that was|that is|his is|her is|his|her|him|swap(?: them| it)?|remove(?: (?:him|her|it))?|mile|aaye|hai|ko|ke|ne|and the other|the other|same(?: for)?|then comes|comes|in class|nahin?|wait|oh|yes|no|got|scored|number|marks?|so|also|then|today|(?:the )?student)$/i;

export function extractStudent(spokenName: string, text: string): HeardStudent {
  const out: HeardStudent = { spokenName, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] };
  let rest = text;
  if (CUE.test(text)) out.corrected = true;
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
    const different = hits.find((h) => h.marks !== last.marks);
    if (different && !out.corrected) out.earlier = different.marks;
    else if (different)
      out.notes.push(`Heard more than one mark (${hits.map((h) => h.marks).join(", ")}). Used the last one.`);
    for (const h of [...hits].reverse()) rest = rest.slice(0, h.at) + ". " + rest.slice(h.at + h.text.length);
  }
  // a number that was heard but not used must never vanish quietly
  const stray = rest.match(/(?<!\b(?:test|quiz|assignment|roll|class|chapter|exercise|section|grade|unit|number|no|out of|lesson|question|table of)\s*)\b\d{1,3}(?:\.\d)?\b(?!\s*(?:th|st|nd|rd|times|weeks?|days?|months?|minutes?|hours?|questions?|chapters?|sums?|%|more|less|better|zyada|kam|marks? (?:more|less|better)))/i);
  if (stray && !unsure) {
    const usable = out.marks === null && !out.absent && !/\bminus\b/i.test(text);
    out.suggest = usable ? Number(stray[0]) : undefined;
    out.check = usable ? `Heard "${stray[0]}". Is that the mark?` : `Heard "${stray[0]}" but did not use it as a mark. Please check.`;
  }
  if (TAKE_BACK.test(rest)) out.check = `You said “${text.replace(/^[\s,.]+|[\s,.]+$/g, "")}”. Please check this one.`;
  // the list the last point went into, so "done well. in algebra" stays one point
  let last: string[] | null = null;
  const put = (list: string[], text: string) => { list.push(text); last = list; };
  for (const raw of rest.split(new RegExp(BREAKS, "gi")).flatMap((c) => splitAdvice(c ?? ""))) {
    const clause = tidy(raw ?? "");
    if (clause.replace(/[^A-Za-z]/g, "").length < 4 || /^(sorry|actually|no wait|i mean|okay|next|then|correction|next is|and next|first|firstly|good morning)$/i.test(clause)) continue;
    if (/\bnot absent\b/i.test(clause)) continue;
    if (FILLER.test(clause.replace(/[.!?]+$/, "")) || TAKE_BACK.test(clause)) continue;
    const before = last as string[] | null;
    if (before && /^in (?!class\b)/i.test(clause) && /\b(?:well|good)$/i.test(before[before.length - 1])) {
      before[before.length - 1] += ` ${clause.charAt(0).toLowerCase()}${clause.slice(1)}`;
      continue;
    }
    const head = [GOOD_HEAD, BAD_HEAD, STEP_HEAD].findIndex((re) => re.test(clause));
    const after = head < 0 ? "" : tidy(clause.replace([GOOD_HEAD, BAD_HEAD, STEP_HEAD][head], ""));
    if (after) put([out.strengths, out.improvements, (out.steps ??= [])][head], after);
    else if (/\bnot (?:weak|poor|careless|struggling)\b/i.test(clause)) put(out.strengths, clause);
    else if (STEP.test(clause)) put((out.steps ??= []), clause);
    else if (IMPROVE.test(clause)) put(out.improvements, clause);
    else if (OBSERVE.test(clause)) put(out.observations, clause);
    else if (STRENGTH.test(clause)) put(out.strengths, clause);
    else put(out.observations, clause);
  }
  return out;
}
