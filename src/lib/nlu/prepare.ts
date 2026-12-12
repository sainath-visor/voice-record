// Rewrites the ways teachers really talk into the "Name got N" shape the parser reads.
import type { Student } from "../types";

const NUM = "\\d{1,3}(?:\\.\\d)?";
const GROUP = /\b(?:everyone|everybody|every one|all (?:the )?(?:students|others)|all of them|others|the rest|sabko|sab ko|sabhi)\b/i;

export function prepare(text: string, roster: Student[]): { text: string; unapplied: string[] } {
  let t = text
    .replace(/\b(?:u+h+|u+m+|h+m+)\b[\s,]*/gi, "")
    .replace(/\b(got|scored|ko|ke)\.\s+(?=\d)/gi, "$1 ");

  // a mark given to a group cannot be attached safely to anyone, so it is set aside and shown
  const unapplied: string[] = [];
  t = t.split(/(?<=[.!?;])\s+/).filter((s) => {
    const group = GROUP.test(s) && /\d/.test(s.replace(/\b(?:class|test)\s*\d+/gi, ""));
    if (group) unapplied.push(s.replace(/[.!?;]+$/, ""));
    return !group;
  }).join(" ");

  const firsts = [...new Set(roster.map((r) => r.name.split(" ")[0]))];
  if (!firsts.length) return { text: t, unapplied };
  const surnames = [...new Set(roster.map((r) => r.name.split(" ").slice(1).join(" ")).filter(Boolean))];
  const name = `\\b(?:${firsts.join("|")})\\b(?:\\s+(?:${surnames.join("|") || "(?!)"})\\b)?`;

  // "sorry, 21 for Rahul"
  t = t.replace(new RegExp(`[,.]?\\s*\\b(?:sorry|actually|no wait|correction|i mean|no)\\b[\\s,]+(?:it(?:'s| is| was)\\s+)?(${NUM})\\s+for\\s+(${name})`, "gi"), ". $2 got $1");

  // "Rahul and Priya were absent", "Rahul, Priya and Riya both got 20"
  const list = new RegExp(`((?:${name}\\s*,\\s*)*${name}\\s*(?:\\band\\b|\\baur\\b|&)\\s*${name})\\s+(?:(?:are|were|was)\\s+)?(?:(?:both|all)\\s+)?(absent|(?:got|scored)\\s+${NUM}(?:\\s*(?:marks?\\s+)?(?:out of|/)\\s*\\d{1,3})?)(?:\\s+each)?`, "gi");
  t = t.replace(list, (_m, names: string, said: string) =>
    (names.match(new RegExp(name, "gi")) ?? []).map((n) => `${n} ${/^absent$/i.test(said) ? "was absent" : said}`).join(". "));

  // "18 marks Rahul", "22 Priya"
  const numberFirst = new RegExp(`^(\\s*)(${NUM})(?:\\s+marks?)?(?:\\s+(?:for|to))?\\s+(${name})\\s*$`, "i");
  t = t.split(/([,;]|[.!?]+(?!\d)|\band\b)/i).map((c) => c.replace(numberFirst, "$1$3 got $2")).join("");
  return { text: t, unapplied };
}
