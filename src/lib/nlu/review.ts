import type { Context, Row, Student } from "../types";
import { extractStudent } from "./extract";
import { normalise, toRow } from "./index";
import { matchName } from "./match";
import { prepare } from "./prepare";
import { findSegments } from "./segment";

export interface Issue { level: "block" | "warn"; text: string }

export const maxFor = (row: Row, ctx: Context) => row.maxMarks ?? ctx.maxMarks ?? null;

/** Everything that must be shown to the teacher before a row can be saved. */
export function rowIssues(row: Row, rows: Row[], ctx: Context): Issue[] {
  const issues: Issue[] = [];
  const id = row.match.studentId;
  if (!id) issues.push({ level: "block", text: !row.spokenName ? "No name was heard. Choose the student or remove the card." : row.match.candidates.length ? "Which student is this? Please choose." : `"${row.spokenName}" is not on this class list. Choose a student or remove the card.` });
  else if (row.match.status === "check") issues.push({ level: "block", text: `Heard "${row.spokenName}". Please confirm the student.` });
  if (id && row.match.status === "confident" && rows.some((r) => r.key !== row.key && r.match.status === "confident" && r.match.studentId === id)) issues.push({ level: "block", text: "This student appears twice." });
  if (row.check) issues.push({ level: "block", text: row.check });
  if (row.conflict) issues.push({ level: "block", text: `Which mark is right for ${row.spokenName}?` });
  if (!row.absent) {
    const max = maxFor(row, ctx);
    if (row.marks === null) issues.push({ level: "warn", text: "Marks not heard. Add them, or save without marks." });
    else if (row.marks < 0 || (max !== null && row.marks > max)) issues.push({ level: "block", text: `Marks ${row.marks} do not fit the maximum of ${max}.` });
    if (row.maxMarks !== null && ctx.maxMarks !== undefined && row.maxMarks !== ctx.maxMarks)
      issues.push({ level: "block", text: `Heard "out of ${row.maxMarks}" but this test is out of ${ctx.maxMarks}.` });
  }
  row.notes.forEach((text) => issues.push({ level: "warn", text }));
  return issues;
}

/** Apply a spoken correction to one card. Only the fields that were mentioned change. */
export function correctRow(row: Row, utterance: string): Row {
  const text = normalise(utterance).replace(/^(?:please\s+)?(?:change|correct|update|set|make)\s+(?:the\s+|his\s+|her\s+)?/i, "");
  const replaceList = /^(?:replace|remove all|instead)\b/i.test(text);
  const heard = extractStudent(row.spokenName, /^\d{1,3}(\.\d)?[.\s]*$/.test(text) ? `marks ${text}` : text);
  const merge = (a: string[], b: string[]) => (replaceList && b.length ? b : [...a, ...b.filter((x) => !a.includes(x))]);
  const gotMarks = heard.marks !== null;
  return {
    ...row,
    marks: heard.absent ? null : gotMarks ? heard.marks : row.marks,
    maxMarks: heard.maxMarks ?? row.maxMarks,
    absent: heard.absent ? true : gotMarks || /\bnot absent\b/i.test(text) ? false : row.absent,
    strengths: merge(row.strengths, heard.strengths),
    improvements: merge(row.improvements, heard.improvements),
    observations: merge(row.observations, heard.observations),
    // left off a card with none, so an unchanged card compares as unchanged
    ...((row.steps || heard.steps) && { steps: merge(row.steps ?? [], heard.steps ?? []) }),
    notes: gotMarks ? [] : row.notes,
    check: gotMarks || heard.absent ? undefined : row.check,
    conflict: gotMarks || heard.absent ? undefined : row.conflict,
  };
}

/** A review-screen correction such as "Priya got 23" or "change Rahul to 19". */
export function applyCorrection(rows: Row[], utterance: string, roster: Student[]): { rows: Row[]; message: string } {
  const text = prepare(normalise(utterance), roster).text;
  const { segments } = findSegments(text, roster);
  const named = segments[0]?.spokenName
    ?? roster.map((s) => s.name.split(" ")[0]).find((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
  if (!named) return { rows, message: "No student name found. Try: Priya got 23." };
  const target = matchName(named, roster);
  const ids = target.studentId ? [target.studentId] : target.candidates;
  const hits = rows.filter((r) => (r.match.studentId && ids.includes(r.match.studentId)) || r.spokenName.toLowerCase() === named.toLowerCase());
  if (/\b(?:remove|delete)\b|\bhata (?:do|dijiye)\b/i.test(text) && !/\d/.test(text) && !/\b(?:absent|mark|point|note)/i.test(text)) {
    if (hits.length !== 1) return { rows, message: hits.length ? `More than one card matches ${named}. Remove it on the card.` : `There is no card for ${named}.` };
    return { rows: rows.filter((r) => r.key !== hits[0].key), message: `Removed ${named}.` };
  }
  // a student who is not on screen yet is added, so an interrupted round can simply continue
  if (!hits.length && segments.length) {
    const added = segments.map((s) => toRow(extractStudent(s.spokenName, s.text), roster));
    return { rows: [...rows, ...added], message: `Added ${added.map((r) => r.spokenName).join(", ")}.` };
  }
  if (hits.length !== 1) return { rows, message: hits.length ? `More than one card matches ${named}. Use the mic on the right card.` : `There is no card for ${named}.` };
  let rest = segments[0]?.text ?? text.slice(text.toLowerCase().indexOf(named.toLowerCase()) + named.length);
  rest = rest.replace(/^[\s,]*(?:'s\s+)?(?:marks?\s+)?(?:to|should be|is|=)\s+(?=\d)/i, "marks ").replace(/^'s\s+/, "");
  const next = correctRow(hits[0], rest);
  if (JSON.stringify(next) === JSON.stringify(hits[0])) return { rows, message: `Nothing changed for ${named}. Try: ${named} got 23.` };
  return { rows: rows.map((r) => (r.key === hits[0].key ? next : r)), message: `Updated ${named}.` };
}
