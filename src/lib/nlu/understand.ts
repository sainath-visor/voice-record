import { withUsualTotal } from "../defaults";
import type { Context } from "../types";
// The step between talking and records: what kind of note is this, and what has been picked up so far.
// One mic takes everything, so the teacher never chooses a form first.
import type { Data, Draft, Turn } from "../types";
import { organise, sourceText } from "./dialog";
import { normalise } from "./index";

const PARENT = "(?:parents?|mother|father|mum|mom|dad|mummy|papa|guardian)";

export function detectKind(text: string): Draft["kind"] {
  const t = normalise(text);
  if (/\b(ptm|parents?(?:[\s-]teachers?)? meeting|thank(?:s| you) for coming|(?:your|my) (?:son|daughter|child))\b/i.test(t)) return "meeting";
  // several marks mean a test is being read out, even if a parent is mentioned on the way
  if ((t.match(/\b(?:scored|got|gets)\s+\d/gi)?.length ?? 0) >= 2) return "class";
  return new RegExp(`\\b${PARENT}\\b`, "i").test(t) && /\b(met|meet|meeting|spoke|talk\w*|came|said|says|told|called|visited|discuss\w*|baat)\b/i.test(t) ? "meeting" : "class";
}

/** One mic cannot tell voices apart, so only lines that are plainly the parent's are marked so. The teacher can tap to switch. */
const FROM_PARENT = new RegExp(`\\b(?:(?:${PARENT}|she|he|they) (?:said|says|told|feels?|mentioned|(?:is|was|are) worried)|at home|my (?:son|daughter|child)|ma'?am|sir)\\b`, "i");

export function toTurns(text: string): Turn[] {
  return text.split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean)
    .map((s) => ({ speaker: FROM_PARENT.test(s) ? "Parent" : "Teacher", text: s }));
}

export function setKind(d: Draft, kind: Draft["kind"]): Draft {
  if (d.kind === kind) return d;
  const base = { ...d, kind, organised: "", rows: [], context: {}, general: [] };
  return kind === "meeting"
    ? { ...base, activity: "ptm", transcript: "", turns: toTurns(d.transcript) }
    : { ...base, activity: "assessment", turns: [], transcript: d.turns.map((t) => t.text).join(" ") };
}

/** Sorts a first capture into the right kind, unless the teacher or a sample already chose. */
export function settleKind(d: Draft): Draft {
  return d.kind === "class" && !d.kindSet && !d.demoFlow && !d.organised && detectKind(d.transcript) === "meeting" ? setKind(d, "meeting") : d;
}

export interface Picked { kind: Draft["kind"]; details: string[]; context: Context; students: PickedStudent[] }
export interface PickedStudent { /** as the mic wrote it, used to put it right */ spoken: string; name: string; detail: string; unknown: boolean; score: string; done: string[]; notDone: string[]; how: string[] }

/** What the built-in reader makes of the words so far. Same code as the real summary, so it never promises more. */
export function pickUp(d: Draft, data: Data, extra = ""): Picked {
  const more = extra.trim();
  const heard: Draft = !more ? d : d.kind === "meeting"
    ? { ...d, turns: [...d.turns, { speaker: "Teacher", text: more }] }
    : { ...d, transcript: `${d.transcript} ${more}`.trim() };
  const settled = settleKind(heard);
  if (!sourceText(settled)) return { kind: settled.kind, context: withUsualTotal({ ...d.chosen }, data.choices), details: [], students: [] };
  const r = organise(settled, data);
  const c = r.context;
  const points = Object.values(r.meeting).flat().length;
  return {
    kind: r.kind,
    context: c,
    details: r.kind === "meeting"
      ? (points ? [`${points} point${points > 1 ? "s" : ""} noted`] : [])
      : [c.className && `Class ${c.className}${c.section ?? ""}`, c.subject, c.title, c.maxMarks && `Out of ${c.maxMarks}`].filter((x): x is string => Boolean(x)),
    students: r.rows.filter((row) => row.spokenName || row.match.studentId).map((row) => {
      const s = data.students.find((x) => x.id === row.match.studentId);
      const feedback = row.strengths.length + row.improvements.length + row.observations.length + (row.steps?.length ?? 0);
      const max = row.maxMarks ?? c.maxMarks;
      return {
        unknown: !s,
        spoken: row.spokenName,
        score: row.absent ? "Absent" : row.marks === null ? "" : max ? `${row.marks}/${max}` : String(row.marks),
        done: row.strengths, notDone: row.improvements, how: row.steps ?? [],
        name: s ? s.name.split(" ")[0] : `${row.spokenName}?`,
        detail: [row.absent ? "absent" : row.marks, feedback ? `${feedback} note${feedback > 1 ? "s" : ""}` : ""].filter((x) => x !== null && x !== "").join(" · "),
      };
    }),
  };
}
