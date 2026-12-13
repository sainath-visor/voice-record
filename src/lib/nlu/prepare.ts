import { couldBeName } from "./segment";
// Rewrites the ways teachers really talk into the "Name got N" shape the parser reads.
import type { Student } from "../types";

const NUM = "\\d{1,3}(?:\\.\\d)?";
const GROUP = /\b(?:everyone|everybody|every one|all (?:the )?(?:students|others)|all of them|others|the rest|sabko|sab ko|sabhi)\b/i;

/** A sentence about the class as a whole, with no child and no number in it. */
export const isClassRemark = (s: string, roster: Student[]) =>
  /^(?:(?:overall|on the whole)[\s,]+)?(?:(?:the|whole|entire)\s+)*class\s+(?:did|has|is|was|needs|performed|overall)\b/i.test(s) && !/\d/.test(s)
  && !roster.some((r) => new RegExp(`\\b${r.name.split(" ")[0]}\\b`, "i").test(s));

export function prepare(text: string, roster: Student[]): { text: string; unapplied: string[] } {
  let t = text
    .replace(/\b(?:u+h+|u+m+|h+m+)\b[\s,]*/gi, "")
    .replace(/\b(got|scored|ko|ke)\s*[.…,]+\s*(?=\d)/gi, "$1 ")
    .replace(/\broll\s+no\.\s*(?=\d)/gi, "roll number ");

  // a mark given to a group cannot be attached safely to anyone, so it is set aside and shown
  const unapplied: string[] = [];
  t = t.split(/(?<=[.!?;])\s+/).filter((s) => {
    const group = GROUP.test(s) && /\d/.test(s.replace(/\b(?:class|test)\s*\d+/gi, ""));
    if (group) unapplied.push(s.replace(/[.!?;]+$/, ""));
    return !group;
  }).join(" ");

  // a remark about the whole class belongs to nobody (the class notes pick it up from the original words)
  t = t.split(/(?<=[.!?;])\s+/).filter((s) => !isClassRemark(s, roster)).join(" ");

  const firsts = [...new Set(roster.map((r) => r.name.split(" ")[0]))];
  if (!firsts.length) return { text: t, unapplied };
  const surnames = [...new Set(roster.map((r) => r.name.split(" ").slice(1).join(" ")).filter(Boolean))];
  const name = `\\b(?:${firsts.join("|")})\\b(?:\\s+(?:${surnames.join("|") || "(?!)"})\\b)?`;

  // a pause between a first name and surname: "Ananya. Iyer"
  for (const full of roster.map((r) => r.name).filter((n) => n.includes(" "))) {
    const [one, ...others] = full.split(" ");
    t = t.replace(new RegExp(`\\b${one}[.,…]+\\s*(?:(?:uh|um)\\s+)?${others.join(" ")}\\b`, "gi"), full);
  }

  // "roll numbers one to three", "roll number 3 and 4"
  t = t.replace(/\broll\s+(?:numbers?|no\.?)\s+(\d{1,3})\s+(?:to|se)\s+(\d{1,3})(?:\s+tak)?\b/gi, (said, a: string, b: string) => {
    const from = Number(a), to = Number(b);
    if (to <= from || to - from >= 60) return said;
    const all = Array.from({ length: to - from + 1 }, (_, i) => `roll number ${from + i}`);
    return `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
  });
  t = t.replace(/\broll\s+(?:numbers?\s+|no\s+)?(\d{1,3})((?:\s*(?:,|\band\b|\baur\b)\s*\d{1,3})+)(?=\s+(?:(?:are|were|was)\s+)?(?:(?:both|all)\s+)?(?:absent|got|scored))/gi,
    (_m, a: string, more: string) => [a, ...(more.match(/\d+/g) ?? [])].map((n) => `roll number ${n}`).join(" and "));

  // "Rahul, roll number 1, got 18": the name is enough
  t = t.replace(new RegExp(`(${name})[\\s,]+roll\\s+(?:number\\s+|no\\s+)?\\d{1,3}\\b,?`, "gi"), "$1");
  const oneClass = new Set(roster.map((r) => `${r.className}-${r.section}`)).size === 1;
  // "roll number 6 got 12" is the child with that roll number, never whoever was named before
  t = t.split(/(?<=[.!?;])\s+|(?:,|\s+and)\s*(?=roll\s+(?:number\s+|no\s+)?\d{1,3}\s+(?:got|scored|is|was|ko|ke|ne|absent)\b)(?<!roll\s(?:number\s|no\s)?\d{1,3}(?:,|\sand)\s?)/i).map((s) => s.replace(/\broll\s+(?:number\s+|no\s+)?(\d{1,3})\b/gi, (said, n: string) => {
    const hit = roster.filter((r) => r.rollNo === Number(n));
    if (hit.length === 1) return hit[0].name;
    // several classes: keep the number until the class is known. One class: nobody has it, so set it aside.
    if (oneClass) { unapplied.push(s.replace(/[.!?;]+$/, "")); return "\u0000"; }
    return `Roll number ${n}`;
  })).filter((s) => !s.includes("\u0000")).map((s) => (/[.!?;]$/.test(s) ? s : `${s}.`)).join(" ");

  // "Sharma got 18", when only one child has that surname
  // "Arya and she got 18", "marks of Arya are 18"
  t = t.replace(/\b([A-Z][a-z]+)\s+and\s+(?:he|she)\s+(?=(?:has\s+)?(?:got|scored)\b)/g, (said, n: string) => (couldBeName(n) ? `${n} ` : said));
  t = t.replace(/\b[Mm]arks\s+of\s+([A-Z][a-z]+)\s+(?:are|is|was|were)\s+(?=\d)/g, "$1 got ");

  for (const surname of surnames) {
    const owners = roster.filter((r) => r.name.split(" ").slice(1).join(" ") === surname);
    if (owners.length === 1) t = t.replace(new RegExp(`(?<!\\b(?:${firsts.join("|")})\\s+)\\b${surname}\\b(?=\\s+(?:got|scored|is absent|was absent|(?:ko|ne|ke)\\s+(?=\\d)))`, "gi"), (said: string, at: number, all: string) => {
      // "Arya Sharma" is somebody else, not the one Sharma on the list
      const before = all.slice(0, at).match(/([A-Za-z]+)\s+$/)?.[1];
      return before && couldBeName(before) ? said : owners[0].name;
    });
  }

  // "Actually not Rahul, Rohan", "that was Riya not Priya", "sorry, I meant Rohan": move the mark
  const cue = "(?:sorry|actually|no wait|correction|i mean(?:t)?|no)";
  const end = "(?=\\s*(?:[.!?;]|$))";
  const takeBacks: [RegExp, (m: RegExpMatchArray) => { wrong?: string; right: string }][] = [
    [new RegExp(`\\b${cue}\\b[\\s,]+(?:i meant?\\s+)?not\\s+(${name})[\\s,]+(?:but\\s+|it(?:'s| is| was)\\s+)?(${name})`, "i"), (m) => ({ wrong: m[1], right: m[2] })],
    [new RegExp(`(?:\\b${cue}\\b[\\s,.]+)?\\b(?:that|it)\\s+(?:was|is)\\s+(${name})[\\s,]+not\\s+(${name})`, "i"), (m) => ({ wrong: m[2], right: m[1] })],
    [new RegExp(`\\b(${name})\\s+(?:nahi|nahin)[\\s,]+(${name})${end}`, "i"), (m) => ({ wrong: m[1], right: m[2] })],
    [new RegExp(`\\b${cue}\\b[\\s,]+(?:i meant?\\s+)?(?:it(?:'s| is| was)\\s+)?(${name})${end}`, "i"), (m) => ({ right: m[1] })],
  ];
  takeBacks.push(
    // "Not Rohan, it was Aman", with no "sorry" first
    [new RegExp(`\\bnot\\s+(${name})[\\s,]+(?:but\\s+|it(?:'s| is| was)\\s+)(${name})`, "i"), (m) => ({ wrong: m[1], right: m[2] })],
    [new RegExp(`(?:\\b(?:oh\\s+)?${cue}\\b[\\s,.]+)?\\b(?:that|it|this)\\s+(?:is|was)\\s+(${name})(?:'s)\\s+(?:marks?|number)`, "i"), (m) => ({ right: m[1] })],
    [new RegExp(`\\bgalti se[\\s,]+(${name})\\s+(?:ke|ka|ki)\\s+(?:the|tha|thi|hai|hain)\\b`, "i"), (m) => ({ right: m[1] })],
  );
  const marked = (who: string) => new RegExp(`\\b(${who})\\b\\s+((?:got|scored|ko|ke|ne)\\s+${NUM}(?:\\s*(?:marks?\\s+)?(?:out of|/)\\s*\\d{1,3})?(?:\\s*(?:marks?|mile|aaye))?)`, "gi");
  for (const [pattern, read] of takeBacks) {
    for (let n = 0, m = t.match(pattern); m && n < 10; n++, m = t.match(pattern)) {
      const { wrong, right } = read(m);
      let before = t.slice(0, m.index), after = t.slice(m.index! + m[0].length);
      let taken = "";
      const said = [...before.matchAll(marked(wrong ?? name))].pop();
      if (said) {
        taken = said[2];
        const rest = before.slice(said.index! + said[0].length);
        before = before.slice(0, said.index) + (/^\s*(?:[.!?;,]|$)/.test(rest) ? rest.replace(/^\s*[.!?;,]\s*/, "") : said[1] + rest);
      }
      const hasOwn = /^\s+(?:got|scored|is|was)\b/i.test(after);
      t = `${before}${right} ${hasOwn ? "" : taken}${after}`;
    }
  }

  // "All present except Rahul and Priya"
  t = t.replace(new RegExp(`\\b(?:all|everyone|everybody|sab)\\s+(?:is\\s+|are\\s+|were\\s+)?present\\s+except\\s+((?:${name})(?:\\s*(?:,|\\band\\b)\\s*(?:${name}))*)`, "gi"), "$1 was absent");

  // "Rahul got 18, same for Priya", "Priya ko bhi same"
  const same = new RegExp(`\\b(?:same\\s+(?:for|to)\\s+(${name})|(${name})\\s+(?:(?:ko|ke|ne)\\s+)?(?:(?:also|bhi)\\s+)?(?:(?:got|scored)\\s+)?(?:the\\s+)?same(?:\\s+(?:marks?|number))?)`, "i");
  for (let m = t.match(same); m; m = t.match(same)) {
    const before = t.slice(0, m.index);
    const last = [...before.matchAll(new RegExp(`\\b(?:got|scored|ko|ke|ne)\\s+(${NUM})`, "gi"))].pop()?.[1];
    if (!last) break;
    t = `${before}. ${m[1] ?? m[2]} got ${last}${t.slice(m.index! + m[0].length)}`;
  }

  // "change Rahul to 16", "Rahul ka 16 karo"
  t = t.replace(new RegExp(`\\b(?:change|make|correct|update)\\s+(${name})(?:'s)?\\s+(?:marks?\\s+)?(?:to\\s+)?(${NUM})\\b`, "gi"), "sorry. $1 got $2");

  // "Rahul's marks are 18 and Priya's are 22"
  t = t.replace(new RegExp(`(${name})'s\\s+(?:marks?\\s+)?(?:is|are)\\s+(?=\\d)`, "gi"), "$1 got ");
  // "full marks to Priya"
  t = t.replace(new RegExp(`\\bfull marks\\s+(?:to|for)\\s+((?:${name})(?:\\s*(?:,|\\band\\b)\\s*(?:${name}))*)`, "gi"), "$1 got full marks");

  // "sorry, 21 for Rahul"
  t = t.replace(new RegExp(`[,.]?\\s*\\b(?:sorry|actually|no wait|correction|i mean|no)\\b[\\s,]+(?:it(?:'s| is| was)\\s+)?(${NUM})\\s+for\\s+(${name})`, "gi"), ". Sorry. $2 got $1");

  // "Rahul and Priya were absent", "Rahul, Priya and Riya both got 20"
  const list = new RegExp(`((?:${name}\\s*,\\s*)*${name}\\s*(?:\\band\\b|\\baur\\b|&)\\s*${name})\\s+(?:(?:are|were|was)\\s+)?(?:(?:both|all)\\s+)?(absent|(?:got|scored)\\s+full marks|(?:got|scored)\\s+${NUM}(?:\\s*(?:marks?\\s+)?(?:out of|/)\\s*\\d{1,3})?)(?:\\s+each)?`, "gi");
  t = t.replace(list, (_m, names: string, said: string, at: number, whole: string) => {
    const all = names.match(new RegExp(name, "gi")) ?? [];
    const give = (n: string) => `${n} ${/^absent$/i.test(said) ? "was absent" : said}`;
    // "21 for Rohan and Ananya scored 17": Rohan already has a number, so only the second gets this one
    return /\d(?:\s+marks?)?(?:\s+(?:for|to))?\s+$/i.test(whole.slice(0, at)) ? [all[0], ...all.slice(1).map(give)].join(". ") : all.map(give).join(". ");
  });

  // "18 marks Rahul", "22 Priya"
  const numberFirst = new RegExp(`^(\\s*)(${NUM})(?:\\s+marks?)?(?:\\s+(?:for|to))?\\s+(${name})(\\s*)$`, "i");
  t = t.split(/([,;]|[.!?]+(?!\d)|\band\b)/i).map((c) => c.replace(numberFirst, "$1$3 got $2$4")).join("");
  return { text: t, unapplied };
}
