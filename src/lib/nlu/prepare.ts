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
    .replace(/\b(got|scored|ko|ke)\.\s+(?=\d)/gi, "$1 ")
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

  // "Rahul, roll number 1, got 18": the name is enough
  t = t.replace(new RegExp(`(${name})[\\s,]+roll\\s+(?:number\\s+|no\\s+)?\\d{1,3}\\b,?`, "gi"), "$1");
  const oneClass = new Set(roster.map((r) => `${r.className}-${r.section}`)).size === 1;
  // "roll number 6 got 12" is the child with that roll number, never whoever was named before
  t = t.split(/(?<=[.!?;])\s+|,\s*(?=roll\b)|\s+and\s+(?=roll\b)/i).map((s) => s.replace(/\broll\s+(?:number\s+|no\s+)?(\d{1,3})\b/gi, (said, n: string) => {
    const hit = roster.filter((r) => r.rollNo === Number(n));
    if (hit.length === 1) return hit[0].name;
    // several classes: keep the number until the class is known. One class: nobody has it, so set it aside.
    if (oneClass) { unapplied.push(s.replace(/[.!?;]+$/, "")); return "\u0000"; }
    return `Roll number ${n}`;
  })).filter((s) => !s.includes("\u0000")).map((s) => (/[.!?;]$/.test(s) ? s : `${s}.`)).join(" ");

  // "Sharma got 18", when only one child has that surname
  for (const surname of surnames) {
    const owners = roster.filter((r) => r.name.split(" ").slice(1).join(" ") === surname);
    if (owners.length === 1) t = t.replace(new RegExp(`(?<!\\b(?:${firsts.join("|")})\\s+)\\b${surname}\\b(?=\\s+(?:got|scored|is absent|was absent|(?:ko|ne|ke)\\s+(?=\\d)))`, "gi"), owners[0].name);
  }

  // "Rahul got 18. Actually not Rahul, Rohan got 18": take the mark back from the first child
  const swap = new RegExp(`\\b(?:sorry|actually|no wait|correction|i mean|no)\\b[\\s,]+not\\s+(${name})[\\s,]+(?:but\\s+|it(?:'s| is| was)\\s+)?(${name})`, "i");
  for (let m = t.match(swap); m; m = t.match(swap)) {
    const [whole, wrong, right] = m;
    let before = t.slice(0, m.index), after = t.slice(m.index! + whole.length);
    let taken = "";
    const said = [...before.matchAll(new RegExp(`\\b${wrong}\\b\\s+((?:got|scored)\\s+${NUM}(?:\\s*(?:marks?\\s+)?(?:out of|/)\\s*\\d{1,3})?(?:\\s*marks?)?)`, "gi"))].pop();
    if (said) {
      taken = said[1];
      const rest = before.slice(said.index! + said[0].length);
      before = before.slice(0, said.index) + (/^\s*(?:[.!?;]|$)/.test(rest) ? rest.replace(/^\s*[.!?;]\s*/, "") : wrong + rest);
    }
    const hasOwn = /^\s+(?:got|scored|is|was)\b/i.test(after);
    t = `${before}${right} ${hasOwn ? "" : taken}${after}`;
  }

  // "Rahul's marks are 18 and Priya's are 22"
  t = t.replace(new RegExp(`(${name})'s\\s+(?:marks?\\s+)?(?:is|are)\\s+(?=\\d)`, "gi"), "$1 got ");
  // "full marks to Priya"
  t = t.replace(new RegExp(`\\bfull marks\\s+(?:to|for)\\s+((?:${name})(?:\\s*(?:,|\\band\\b)\\s*(?:${name}))*)`, "gi"), "$1 got full marks");

  // "sorry, 21 for Rahul"
  t = t.replace(new RegExp(`[,.]?\\s*\\b(?:sorry|actually|no wait|correction|i mean|no)\\b[\\s,]+(?:it(?:'s| is| was)\\s+)?(${NUM})\\s+for\\s+(${name})`, "gi"), ". $2 got $1");

  // "Rahul and Priya were absent", "Rahul, Priya and Riya both got 20"
  const list = new RegExp(`((?:${name}\\s*,\\s*)*${name}\\s*(?:\\band\\b|\\baur\\b|&)\\s*${name})\\s+(?:(?:are|were|was)\\s+)?(?:(?:both|all)\\s+)?(absent|(?:got|scored)\\s+full marks|(?:got|scored)\\s+${NUM}(?:\\s*(?:marks?\\s+)?(?:out of|/)\\s*\\d{1,3})?)(?:\\s+each)?`, "gi");
  t = t.replace(list, (_m, names: string, said: string) =>
    (names.match(new RegExp(name, "gi")) ?? []).map((n) => `${n} ${/^absent$/i.test(said) ? "was absent" : said}`).join(". "));

  // "18 marks Rahul", "22 Priya"
  const numberFirst = new RegExp(`^(\\s*)(${NUM})(?:\\s+marks?)?(?:\\s+(?:for|to))?\\s+(${name})\\s*$`, "i");
  t = t.split(/([,;]|[.!?]+(?!\d)|\band\b)/i).map((c) => c.replace(numberFirst, "$1$3 got $2")).join("");
  return { text: t, unapplied };
}
