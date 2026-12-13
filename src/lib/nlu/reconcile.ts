// The AI is the main reader. The built-in reader is the backup and the second opinion: where the two
// disagree on a mark, or the AI's answer cannot be traced to the words, the teacher decides.
import type { Cleaned, Context, Draft, MeetingFields, Row, Student } from "../types";
import { normalise, toRow } from "./index";
import { matchName } from "./match";

export interface Reading { context: Context; heard: Cleaned[]; general?: string[]; meeting?: MeetingFields }

/** What is sent to be cleaned: the sorted note, without anything only the app needs. */
export const records = (d: Draft) => (d.kind === "meeting"
  ? { meeting: d.meeting }
  : { general: d.general, students: d.rows.map((r) => ({ id: r.key, spokenName: r.spokenName, marks: r.marks, absent: r.absent, strengths: r.strengths, improvements: r.improvements, steps: r.steps ?? [], observations: r.observations })) });

/** lines that tell the teacher something was left off a student are never cleaned away */
const WARNING = /^Not added to anyone:/;

const has = (text: string, word: string) => new RegExp(`(^|[^a-z0-9])${word.toLowerCase().replace(/[^a-z0-9. ]/g, "")}($|[^a-z0-9])`).test(text);
const CHECK_MARK = "Please check this student's mark.";

/** Who the AI's entry is. A name is only assigned outright if it was really said and matches. */
function who(h: Cleaned, roster: Student[], words: string): Row["match"] {
  const match = matchName(h.spokenName, roster);
  const heard = !words || has(words, h.spokenName.split(" ")[0]) || /^roll /i.test(h.spokenName);
  if (match.status === "confident") return heard ? match : { status: "check", studentId: null, candidates: match.candidates };
  const meant = h.listName ? roster.find((s) => s.name.toLowerCase() === h.listName!.toLowerCase()) : undefined;
  // a name the mic got wrong is offered for one tap, never assigned
  return meant ? { status: "check", studentId: null, candidates: [meant.id, ...match.candidates.filter((id) => id !== meant.id)].slice(0, 4) } : match;
}

export function reconcile(draft: Draft, ai: Reading, roster: Student[]): Draft {
  const words = normalise(draft.kind === "meeting" ? draft.turns.map((t) => t.text).join(" ") : draft.transcript).toLowerCase();
  if (draft.kind === "meeting") {
    // an empty reply is a failed reply, not a meeting with nothing in it
    if (!ai.meeting || !Object.values(ai.meeting).some((v) => v.length)) return draft;
    const child = ai.heard[0];
    const rows = child && draft.rows[0]?.match.status !== "confident"
      ? [toRow(child, roster, who(child, roster, words))] : draft.rows;
    return { ...draft, rows, meeting: ai.meeting, engine: "ai" };
  }
  const chosen = draft.chosen ?? {};
  const context: Context = { ...draft.context };
  if (ai.context.subject && !chosen.subject) context.subject = ai.context.subject;
  const total = ai.context.maxMarks;
  // a total must have been said; the model may not supply one of its own
  if (total && !chosen.maxMarks && (!words || has(words, String(total)))) Object.assign(context, { maxMarks: total }, context.maxMarks !== total && { maxFrom: "said" as const });
  const general = ai.general ? [...new Set([...ai.general, ...draft.general.filter((g) => WARNING.test(g))])] : draft.general;
  // an empty reply leaves the built-in result as it is
  if (!ai.heard.length) return { ...draft, context, general };

  const used = new Set<Row>();
  const rows: Row[] = [];
  for (const h of ai.heard) {
    const match = who(h, roster, words);
    const fresh = toRow(h, roster, match);
    const id = match.studentId;
    const old = draft.rows.find((r) => !used.has(r) && r.key === h.id)
      ?? draft.rows.find((r) => !used.has(r) && ((id && r.match.studentId === id) || r.spokenName.toLowerCase() === h.spokenName.toLowerCase()));
    if (old) used.add(old);
    if (h.notAStudent) {
      // something real hangs on it, so it is asked about rather than dropped
      // a mark the AI gave to a real student was only mistaken for this "name"
      const moved = old?.match.status === "unknown" && ai.heard.some((x) => !x.notAStudent && x.marks === old.marks && old.marks !== null);
      if (old && !moved && (old.marks !== null || old.absent || old.match.status === "confident")) rows.push({ ...old, check: old.check ?? "This may not be a student. Please check." });
      continue;
    }
    const { id: _id, notAStudent: _junk, listName: _list, ...said } = fresh as Row & Cleaned;
    const next: Row = { ...said, key: old?.key ?? said.key, steps: h.steps ?? [], notes: [] };
    // what the teacher picked by hand stands, and so does a sure match the built-in reader made
    if (old && (old.picked || (old.match.status === "confident" && !id))) Object.assign(next, { match: old.match, picked: old.picked, spokenName: old.spokenName });
    const max = context.maxMarks;
    if (old && !old.absent && !next.absent && old.marks !== null && next.marks !== null && old.marks !== next.marks) {
      next.conflict = { rules: old.marks, ai: next.marks };
      // until the teacher picks, the card shows the AI's number, provided it can be traced to the words
      if (!has(words, String(next.marks))) next.marks = old.marks;
    }
    else if (old && old.marks !== null && next.marks === null && !next.absent) Object.assign(next, { marks: old.marks, check: CHECK_MARK });
    else if (old && old.absent !== next.absent && (old.absent || old.marks !== null)) next.check = `This student may have been ${next.absent ? "present" : "absent"}. Please check.`;
    // a number the built-in reader did not see has to appear in the words, or be the total ("full marks")
    else if (next.marks !== null && old?.marks !== next.marks && words && !has(words, String(next.marks)) && next.marks !== max) next.check = CHECK_MARK;
    rows.push(next);
  }
  // what only the built-in reader found: a real student, or a mark, is never dropped quietly
  for (const r of draft.rows) if (!used.has(r) && (r.marks !== null || r.absent || r.match.status === "confident"))
    rows.push({ ...r, check: r.check ?? CHECK_MARK });
  return { ...draft, context, general, rows, engine: "ai" };
}

/** A spoken correction, as the AI understood it. `base` has what the built-in reader did with the same words. */
export function applyEdit(before: Draft, base: Draft, ai: Reading, roster: Student[]): Draft {
  const words = before.rows.map((r) => r.spokenName);
  const rows = before.rows.flatMap((r): Row[] => {
    const h = ai.heard.find((x) => x.id === r.key);
    const mine = base.rows.find((x) => x.key === r.key);
    if (!h) return mine ? [mine] : [];
    if (h.notAStudent) return [];
    const row = mine ?? r;
    const changedMark = h.marks !== r.marks || h.absent !== r.absent;
    return [{ ...row, marks: h.absent ? null : h.marks, absent: h.absent, strengths: h.strengths, improvements: h.improvements, observations: h.observations, steps: h.steps ?? [],
      ...(changedMark && { check: undefined, conflict: undefined, notes: [], maxMarks: null }) }];
  });
  for (const h of ai.heard) {
    if (h.id || h.notAStudent || words.includes(h.spokenName)) continue;
    const match = who(h, roster, "");
    if (rows.some((r) => r.match.studentId && r.match.studentId === match.studentId)) continue;
    const { listName: _list, ...heard } = h;
    rows.push(toRow(heard, roster, match));
  }
  const { subject, maxMarks, title } = ai.context;
  return { ...base, rows, context: { ...base.context, ...(subject && { subject }), ...(title && { title }), ...(maxMarks && { maxMarks, maxFrom: "said" as const }) }, engine: "ai" };
}

/**
 * After more talking, only what the new words touched is cleaned, from the new words alone.
 * The teacher's edits stay, and nothing they deleted can come back.
 */
export function changedSince(before: Draft, after: Draft): { part: Draft; words: (text: string) => string; merge: (cleaned: Draft) => Draft } {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const rows = after.rows.filter((r) => !same(r, before.rows.find((x) => x.key === r.key)));
  const general = after.general.filter((g) => !before.general.includes(g));
  const keys = Object.keys(after.meeting) as (keyof MeetingFields)[];
  const lines = (pick: (k: keyof MeetingFields) => string[]) => Object.fromEntries(keys.map((k) => [k, pick(k)])) as unknown as MeetingFields;
  const part: Draft = { ...after, rows, general, meeting: lines((k) => after.meeting[k].filter((x) => !before.meeting[k].includes(x))) };
  return {
    part,
    words: (text) => (text.startsWith(before.organised) ? text.slice(before.organised.length).trim() || text : text),
    merge: (cleaned) => ({
      ...after,
      context: cleaned.context,
      rows: [...after.rows.flatMap((r) => (rows.includes(r) ? cleaned.rows.filter((x) => x.key === r.key) : [r])), ...cleaned.rows.filter((x) => !after.rows.some((r) => r.key === x.key || r.match.studentId === x.match.studentId))],
      general: [...new Set([...after.general.filter((g) => !general.includes(g)), ...cleaned.general])],
      meeting: lines((k) => [...new Set([...after.meeting[k].filter((x) => before.meeting[k].includes(x)), ...cleaned.meeting[k]])]),
      engine: cleaned.engine,
    }),
  };
}
