// Turns what was captured into cards, lists what is still missing, and fills those gaps
// from a tap, typing or speech. Voca never speaks. Pure functions, so each step is testable.
import type { Context, Data, Draft, HeardStudent, Row, Student, Turn } from "../types";
import { parseContext } from "./context";
import { isClassRemark } from "./prepare";
import { ACTION, FOLLOW_UP, formatTurns, parseConversation } from "./conversation";
import { extractStudent, isFeedback } from "./extract";
import { applyAnswer, fillKnown, type Slot } from "./followups";
import { fillFullMarks, normalise, parseTranscript, rosterFor, toRow } from "./index";
import { matchName, ROLL_NAME, similarity } from "./match";
import { emptyMeeting } from "./ptm";
import { readFixes, type Fixes } from "./fixes";
import { applyCorrection, correctRow, maxFor } from "./review";
import { findSegments, introducedName } from "./segment";
import { withUsualTotal } from "../defaults";
import { rankClasses, rankSubjects, suggestTitles } from "../suggest";

export interface Option { label: string; value: string }
export interface Question {
  id: string; kind: "slot" | "who" | "marks" | "step" | "check"; slot?: Slot; rowKey?: string;
  /** meeting sections worth asking about; the teacher may skip them */
  step?: "actions" | "followUps";
  question: string; options: Option[];
  /** every student the teacher may pick from, for a name we could not place */
  pickFrom?: Student[];
}

export const newDraft = (kind: Draft["kind"]): Draft => ({ id: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, updatedAt: new Date().toISOString(), demoRound: 0, answers: [], savedIds: [], kind, activity: kind === "meeting" ? "ptm" : "assessment", stage: "record", transcript: "", turns: [], context: {}, rows: [], meeting: emptyMeeting(), general: [], engine: "rules", organised: "", skipped: [] });

export const sourceText = (d: Draft) => (d.kind === "meeting" ? formatTurns(d.turns) : d.transcript.trim());

const opts = (...labels: string[]): Option[] => labels.map((l) => ({ label: l, value: l }));
const SKIP = /\b(skip|leave (?:it|out|them|him|her)|remove|ignore|not needed|don't know|chhod|chodo|rehne do|hata)\b/i;
const YES = /^(yes|yeah|yep|correct|right|haan|han|ji|sahi)\b/i;
const first = (name: string) => name.split(" ")[0];
const blank = (spokenName: string): HeardStudent => ({ spokenName, marks: null, maxMarks: null, absent: false, strengths: [], improvements: [], observations: [], notes: [] });

/** Students the current draft may refer to. A class with no students never borrows another class's. */
export function draftRoster(d: Draft, data: Data): Student[] {
  const mine = data.students.filter((s) => data.settings.classes.includes(`${s.className}-${s.section}`));
  if (d.kind === "meeting") return mine;
  const scoped = rosterFor(data.students, d.context);
  return scoped.length || (d.context.className && d.context.section) ? scoped : mine;
}

// ---------------------------------------------------------------- organising

/**
 * If we know who was named, we usually know the class: the one list those students are on.
 * Only a clear winner counts, so a name shared by two classes still asks.
 */
export function classFromNames(names: string[], data: Data, className?: string): { className: string; section: string } | null {
  const scores = data.settings.classes
    .filter((key) => !className || key.startsWith(`${className}-`))
    .map((key) => {
      const [cls, section] = key.split("-");
      const roster = rosterFor(data.students, { className: cls, section });
      const isExact = (n: string) => roster.some((s) => s.name.toLowerCase() === n.toLowerCase() || first(s.name).toLowerCase() === n.toLowerCase());
      const exact = names.filter(isExact).length;
      const near = names.filter((n) => !isExact(n) && roster.some((s) => similarity(n, first(s.name)) >= 0.93)).length;
      return { className: cls, section, exact, near };
    });
  // exact names decide. Near spellings ("Neha" and "Sneha") only count when nothing is exact anywhere.
  const key = scores.some((x) => x.exact) ? "exact" : "near";
  const [best, next] = [...scores].sort((a, b) => b[key] - a[key]);
  return best && best[key] > 0 && best[key] > (next?.[key] ?? 0) ? { className: best.className, section: best.section } : null;
}

/** Fills in the class and section from the named students when they were not said. */
function withClass(context: Context, heard: HeardStudent[], data: Data): Context {
  if (context.className && context.section) return context;
  // a roll number exists in every class, so it says nothing about which one
  const found = classFromNames(heard.map((h) => h.spokenName).filter((n) => !ROLL_NAME.test(n)), data, context.className);
  return found ? { ...context, ...found, classFromNames: true } : context;
}

/** Remarks said before or without any student. Class and test details are not repeated here. */
function generalNotes(text: string, roster: Student[], subjects: string[]): string[] {
  const { header } = findSegments(normalise(text), roster, subjects);
  // said after a student's name, it is still about the class
  const later = normalise(text).slice(header.length).split(/[.!?]+(?!\d)\s*/).map((s) => s.trim()).filter((s) => isClassRemark(s, roster));
  return union(later, header.split(/[.!?]+(?!\d)\s*/).map((s) => s.trim()).filter((s) =>
    s.split(/\s+/).length >= 4 && !/\b(?:about|by|with|to|for|of|from|sirf|sirph|student|name is)$/i.test(s) && !Object.keys(parseContext(s, subjects)).length && !/\b(out of|today i|i (?:have )?(?:evaluated|checked|corrected))\b/i.test(s)));
}

const union = (a: string[], b: string[]) => [...a, ...b.filter((x) => !a.some((y) => y.toLowerCase() === x.toLowerCase()))];

/** Adds newly heard details to existing cards. What the teacher already fixed is kept. */
function mergeRows(rows: Row[], heard: HeardStudent[], roster: Student[]): Row[] {
  const out = [...rows];
  for (const h of heard) {
    const fresh = toRow(h, roster);
    const at = !h.spokenName ? -1 : out.findIndex((r) => r.spokenName.toLowerCase() === h.spokenName.toLowerCase()
      || (fresh.match.status === "confident" && r.match.status === "confident" && r.match.studentId === fresh.match.studentId));
    if (at < 0) { out.push(fresh); continue; }
    const r = out[at];
    const differs = r.marks !== null && h.marks !== null && r.marks !== h.marks;
    // two different marks with no "sorry" between them: the teacher picks, we do not
    const conflict = differs && !h.corrected ? { rules: r.marks, ai: h.marks } : fresh.conflict ?? (h.marks !== null || h.absent ? undefined : r.conflict);
    const changed = differs && h.corrected ? [`Two marks were said (${r.marks}, then ${h.marks}). Using ${h.marks}.`] : [];
    out[at] = { ...r, conflict, check: h.check ?? (h.marks !== null || h.absent ? undefined : r.check),
      marks: conflict ? r.marks : h.marks ?? r.marks, maxMarks: h.maxMarks ?? r.maxMarks, absent: h.absent || (h.marks === null && r.absent),
      strengths: union(r.strengths, h.strengths), improvements: union(r.improvements, h.improvements), observations: union(r.observations, h.observations), steps: union(r.steps ?? [], h.steps ?? []), notes: union(r.notes.filter((n) => !changed.length || !n.startsWith("Two marks")), [...h.notes, ...changed]) };
  }
  return out;
}

/** Matches the cards against another class list. A student already chosen who is on it stays chosen. */
export const rematch = (rows: Row[], roster: Student[]): Row[] => rows.map((r) =>
  (r.match.status === "confident" && roster.some((s) => s.id === r.match.studentId) ? r : { ...toRow(r, roster), key: r.key }));

/** Renames, merges or drops the cards the teacher has put right. */
export function applyFixes(rows: Row[], fixes: Fixes, roster: Student[]): Row[] {
  return Object.entries(fixes).reduce((list, [from, to]) => {
    const wrong = list.filter((r) => r.spokenName.toLowerCase() === from);
    if (!wrong.length || to.toLowerCase() === from) return list;
    const rest = list.filter((r) => !wrong.includes(r));
    if (!to) return rest;
    return mergeRows(rest, wrong.map((r) => ({ ...r, spokenName: to, check: undefined })), roster);
  }, rows);
}

/** A tap or a spoken fix on one name. Remembered on the note. */
export function fixName(d: Draft, data: Data, from: string, to: string): Draft {
  const key = from.toLowerCase();
  const fixes = { ...d.fixes, [key]: to };
  return { ...d, fixes, rows: applyFixes(d.rows, { [key]: to }, draftRoster(d, data)) };
}

/** Joins the other card for the same child into this one. Two different marks are asked about. */
export function mergeSame(d: Draft, data: Data, key: string): Draft {
  const mine = d.rows.find((r) => r.key === key);
  const id = mine?.match.studentId;
  if (!mine || !id) return d;
  const others = d.rows.filter((r) => r.key !== key && r.match.studentId === id);
  return { ...d, rows: mergeRows(d.rows.filter((r) => !others.includes(r)), others.map((r) => ({ ...r, spokenName: mine.spokenName })), draftRoster(d, data)) };
}

/** The turns spoken since the summary was last made. */
function newTurns(d: Draft): Turn[] {
  let last: Turn["speaker"] = "Teacher";
  const built = d.organised.split("\n").pop() ?? "";
  if (built.startsWith("Parent:")) last = "Parent";
  return sourceText(d).slice(d.organised.length).split("\n").map((line): Turn | null => {
    const m = line.match(/^(Teacher|Parent):\s*(.*)$/);
    if (m) last = m[1] as Turn["speaker"];
    const text = (m ? m[2] : line).trim();
    return text ? { speaker: last, text } : null;
  }).filter((t) => t !== null);
}

function organiseMeeting(d: Draft, data: Data): Draft {
  const roster = draftRoster(d, data);
  let rows = d.rows;
  if (!rows.length) {
    const spoken = roster.map((s) => first(s.name)).find((n) => new RegExp(`\\b${n}\\b`, "i").test(normalise(d.turns.map((t) => t.text).join(" "))));
    const said = d.turns.map((t) => t.text).join(" ");
    rows = [toRow(blank(spoken ?? introducedName(said) ?? ""), roster)];
  }
  // after more talking, only the new lines are read, so the teacher's edits survive
  const more = Boolean(d.organised) && sourceText(d).startsWith(d.organised);
  const read = parseConversation(more ? newTurns(d) : d.turns);
  const meeting = more ? (Object.fromEntries(Object.entries(d.meeting).map(([k, v]) => [k, union(v, read[k as keyof typeof read])])) as unknown as Draft["meeting"]) : read;
  return { ...d, rows, meeting, organised: sourceText(d) };
}

/** Creates the summary when the teacher taps Done, and tops it up after more talking. */
export function organise(d: Draft, data: Data): Draft {
  if (d.kind === "meeting") return organiseMeeting(d, data);
  const text = sourceText(d);
  const subjects = data.settings.subjects;
  // words added after a summary exist are merged in; an edited transcript is read again from the start
  const more = d.organised && text.startsWith(d.organised) ? text.slice(d.organised.length) : null;
  const spoken = readFixes(more ?? text, data.students);
  const fixes = { ...d.fixes, ...spoken.fixes };
  const added = more === null ? null : spoken.text;
  const words = spoken.text;
  // a total Voca filled in itself gives way to anything the teacher says
  const kept: Context = { ...d.context };
  if (kept.maxFrom === "usual") { delete kept.maxMarks; delete kept.maxFrom; }
  const said = { ...parseContext(normalise(words), subjects), ...(added !== null ? kept : {}) };
  // names are read against every class first, so the class can be worked out from them
  const everyone = draftRoster({ ...d, context: {} }, data);
  // the class is worked out from who the teacher says was meant, not only from what the mic wrote
  const meant = (heard: HeardStudent[]) => heard.map((h) => ({ ...h, spokenName: Object.entries(fixes).reduce((name, [from, to]) => (name.toLowerCase() === from ? to : name), h.spokenName) })).filter((h) => h.spokenName);
  const known = fillKnown(withClass(said, meant(parseTranscript(words, everyone, "assessment", subjects).heard), data), data.settings, data.students);
  const scoped = rosterFor(data.students, known);
  const roster = scoped.length ? scoped : draftRoster({ ...d, context: known }, data);
  const parsed = parseTranscript(words, roster, "assessment", subjects);
  const context = withUsualTotal(fillKnown(withClass({ ...parsed.context, ...(added !== null ? kept : {}), ...d.chosen }, meant(parsed.heard), data), data.settings, data.students), data.choices);
  const heard = parsed.heard.map((h) => { const copy = { ...h, observations: [...h.observations], notes: [...h.notes] }; fillFullMarks(copy, context.maxMarks); return copy; });
  // coming back to a student, in the same breath or later, always lands on the same card
  const rows = applyFixes(mergeRows(added !== null ? d.rows : [], heard, roster), fixes, roster);
  // "she did well in fractions": feedback with no name still gets a card, and the teacher says whose it is
  let nameless = "";
  if (!rows.length) {
    const sentences = normalise(words).split(/[.!?]+(?!\d)\s*/);
    const from = sentences.findIndex((s) => /\b(?:she|he)\b/i.test(s) && isFeedback(s));
    if (from >= 0) {
      nameless = sentences.slice(from).join(". ").replace(/^.*?\b(?=(?:she|he)\b)/i, "");
      rows.push(toRow(extractStudent("", nameless), roster));
    }
  }
  const notUsed = (parsed.unapplied ?? []).map((s) => `Not added to anyone: "${s}". Say each mark with the student's name.`);
  const general = union(added !== null ? d.general : [], [...generalNotes(words, roster, subjects).filter((s) => !notUsed.some((n) => n.includes(s)) && !(nameless && /\b(?:she|he)\b/i.test(s))), ...notUsed]);
  return { ...d, context, rows, general, fixes, organised: text };
}

/** For live view and AI results: replaces the cards with what a parser heard. */
export const cardsFrom = (heard: HeardStudent[], roster: Student[]) => heard.map((h) => toRow(h, roster));

// ---------------------------------------------------------------- what is missing

function slotItem(slot: Slot, question: string, options: string[]): Question {
  return { id: slot, kind: "slot", slot, question, options: opts(...options) };
}

/** Everything still needed before saving, all at once, so the teacher can fill them in any order. */
export function openItems(d: Draft, data: Data): Question[] {
  const items: Question[] = [];
  const roster = draftRoster(d, data);
  if (d.kind === "class") {
    const c = d.context;
    if (!c.className || !c.section) items.push(slotItem("class", "Class and section", rankClasses(data, c, d.rows.map((r) => r.spokenName)).map((k) => `Class ${k.replace("-", " section ")}`)));
    if (!c.subject) items.push(slotItem("subject", "Subject", rankSubjects(data)));
    if (!c.title?.trim()) items.push(slotItem("title", "Test name", suggestTitles(data, c)));
    if (!c.maxMarks && d.rows.some((r) => r.marks !== null && r.maxMarks === null)) items.push(slotItem("maxMarks", "Total marks", ["10", "20", "25", "50", "80", "100"]));
  }
  for (const r of d.rows) if (r.match.status !== "confident") items.push(whoItem(r, d, roster));
  for (const r of d.rows) if (r.check || r.conflict) items.push(checkItem(r, roster));
  if (d.kind === "meeting") {
    const hasTalk = Object.values(d.meeting).some((v) => v.length);
    const steps = [["actions", "Agreed action"], ["followUps", "Follow-up"]] as const;
    for (const [step, question] of steps)
      if (hasTalk && !d.meeting[step].length && !d.skipped.includes(step)) items.push({ id: `step-${step}`, kind: "step", step, question, options: opts("Skip") });
    return items;
  }

  const marked = d.rows.some((r) => r.marks !== null);
  for (const r of d.rows) {
    if (r.absent || r.check || r.conflict || d.skipped.includes(r.key)) continue;
    const name = first(roster.find((s) => s.id === r.match.studentId)?.name ?? r.spokenName);
    const max = maxFor(r, d.context);
    const total = d.context.maxMarks;
    const mismatch = r.maxMarks !== null && total !== undefined && r.maxMarks !== total;
    const impossible = r.marks !== null && (r.marks < 0 || (total !== undefined && r.marks > total));
    if (impossible || mismatch)
      items.push({ id: `fix-${r.key}`, kind: "marks", rowKey: r.key, options: opts("Skip"),
        question: mismatch ? `${name}: you said out of ${r.maxMarks}, but this test is out of ${total}` : `${name}: ${r.marks} is more than ${total}` });
    // a student already saved from this note has nothing missing
    else if (r.marks === null && marked && !d.savedIds.includes(r.match.studentId ?? ""))
      items.push({ id: `marks-${r.key}`, kind: "marks", rowKey: r.key, question: `Marks for ${name}${max ? ` (out of ${max})` : ""}`, options: opts("Absent", "Skip") });
  }
  return items;
}

function checkItem(r: Row, roster: Student[]): Question {
  const name = first(roster.find((s) => s.id === r.match.studentId)?.name ?? r.spokenName);
  const marks = r.conflict ? [r.conflict.rules, r.conflict.ai].filter((v): v is number => v !== null) : [];
  return { id: `check-${r.key}`, kind: "check", rowKey: r.key, question: r.conflict ? `Which mark for ${name}?` : `Check ${name}`,
    options: r.conflict ? marks.map((m) => ({ label: String(m), value: String(m) })) : opts("Yes, it's right", "Remove") };
}

function whoItem(r: Row, d: Draft, roster: Student[]): Question {
  const candidates = roster.filter((s) => r.match.candidates.includes(s.id));
  const base = { id: `who-${r.key}`, kind: "who" as const, rowKey: r.key };
  const leave: Option[] = d.kind === "meeting" ? [] : [{ label: "Remove", value: "remove" }];
  const person = (s: Student) => ({ label: `${s.name} · Roll ${s.rollNo}`, value: s.name });
  if (candidates.length === 1 && r.match.status === "check") return { ...base, question: `Is “${r.spokenName}” ${candidates[0].name}?`, options: [person(candidates[0]), ...leave], pickFrom: roster };
  const shared = candidates.every((s) => first(s.name).toLowerCase() === r.spokenName.toLowerCase());
  if (candidates.length > 1 && r.match.status === "check") return { ...base, question: shared ? `Which ${r.spokenName}?` : `Which student did you mean by “${r.spokenName}”?`, options: [...candidates.map(person), ...leave] };
  return { ...base, question: r.spokenName ? `“${r.spokenName}” is not in this class` : "Which student was this about?", options: [...candidates.map(person), ...leave], pickFrom: roster };
}

// ---------------------------------------------------------------- filling

function pickStudent(text: string, row: Row, roster: Student[]): Student | null {
  const candidates = roster.filter((s) => row.match.candidates.includes(s.id));
  const t = text.toLowerCase().replace(/[.?!,]/g, "").trim();
  if (candidates.length === 1 && YES.test(t)) return candidates[0];
  const full = roster.filter((s) => t.includes(s.name.toLowerCase()));
  if (full.length === 1) return full[0];
  const pool = candidates.length ? candidates : roster;
  const roll = t.match(/\broll(?:\s*(?:number|no))?\s*(\d+)/);
  if (roll) return pool.find((s) => s.rollNo === Number(roll[1])) ?? null;
  if (candidates.length > 1) {
    const position = [/\b(first|pehl[ai]|pahl[ai])\b/, /\b(second|dusr[ai]|doosr[ai])\b/, /\b(third|teesr[ai])\b/].findIndex((re) => re.test(t));
    if (position >= 0) return candidates[position] ?? null;
    // a surname alone is enough: "Das"
    const words = t.split(/\s+/);
    const bySurname = candidates.filter((s) => words.some((w) => similarity(w, s.name.split(" ").slice(1).join(" ")) >= 0.92));
    if (bySurname.length === 1) return bySurname[0];
  }
  const match = matchName(t.replace(/^(it(?:'s| is)|i meant?|this is)\s+/, ""), pool);
  return match.status === "confident" ? pool.find((s) => s.id === match.studentId) ?? null : null;
}

/** Fills one gap. Returns null when the answer could not be understood. */
export function answerItem(d: Draft, data: Data, q: Question, answer: string): Draft | null {
  const text = normalise(answer);
  if (q.kind === "slot") {
    const changed = applyAnswer(d.context, q.slot!, answer, data.settings.subjects);
    if (JSON.stringify(changed) === JSON.stringify(d.context)) return null;
    const chosen = q.slot === "maxMarks" ? { ...changed, maxFrom: "said" as const } : changed;
    const context = withUsualTotal(fillKnown(q.slot === "class" ? { ...chosen, classFromNames: false } : chosen, data.settings, data.students), data.choices);
    // a later answer replaces what was tapped while recording
    const tapped = d.chosen && { ...d.chosen, ...changed };
    d = { ...d, chosen: tapped };
    if (q.slot !== "class") return { ...d, context };
    // now that the class is known, match every card against that class list again
    const roster = rosterFor(data.students, context);
    return { ...d, context, rows: rematch(d.rows, roster) };
  }
  if (q.kind === "step") {
    if (SKIP.test(text)) return { ...d, skipped: [...d.skipped, q.step!] };
    const said = answer.trim().replace(/[.]+$/, "");
    return said.length < 4 ? null : { ...d, meeting: { ...d.meeting, [q.step!]: [...d.meeting[q.step!], said.charAt(0).toUpperCase() + said.slice(1)] } };
  }
  const row = d.rows.find((r) => r.key === q.rowKey);
  if (!row) return null;
  const patch = (change: Partial<Row>) => d.rows.map((r) => (r.key === row.key ? { ...r, ...change } : r));
  if (q.kind === "who") {
    if (SKIP.test(text) && d.kind === "class") return { ...d, rows: d.rows.filter((r) => r.key !== row.key) };
    const student = pickStudent(text, row, draftRoster(d, data));
    return student && { ...d, rows: patch({ picked: true, match: { status: "confident", studentId: student.id, candidates: [student.id, ...row.match.candidates.filter((c) => c !== student.id)] } }) };
  }
  if (q.kind === "check") {
    const was = { check: row.check, conflict: row.conflict, marks: row.marks };
    if (/\b(remove|delete|hata)\b/i.test(text)) return { ...d, rows: d.rows.filter((r) => r.key !== row.key) };
    const n = text.match(/\d{1,3}(?:\.\d)?/);
    if (n) return { ...d, rows: patch({ was, check: undefined, conflict: undefined, marks: Number(n[0]), absent: false, notes: [] }) };
    return YES.test(text) && !row.conflict ? { ...d, rows: patch({ was, check: undefined, notes: [], marks: row.suggest ?? row.marks }) } : null;
  }
  if (SKIP.test(text)) return { ...d, skipped: [...d.skipped, row.key], rows: patch({ check: undefined, conflict: undefined, marks: null, maxMarks: null, notes: [] }) };
  const heard = extractStudent(row.spokenName, text);
  if (heard.absent) return { ...d, rows: patch({ check: undefined, conflict: undefined, absent: true, marks: null, maxMarks: null, notes: [] }) };
  if (/\d\s*(?:or|ya)\s+\d/i.test(text)) return null;
  const bare = text.match(/\d{1,3}(?:\.\d)?/);
  const marks = heard.marks ?? (bare ? Number(bare[0]) : null);
  const max = d.context.maxMarks ?? row.maxMarks;
  if (marks === null || (max && marks > max)) return null;
  return { ...d, rows: patch({ check: undefined, conflict: undefined, marks, maxMarks: null, absent: false, notes: [] }) };
}

/** Does this part of a sentence clearly answer this gap? Stricter than a direct answer. */
function answers(clause: string, q: Question, d: Draft, data: Data): Draft | null {
  const text = normalise(clause);
  if (q.kind === "slot") {
    const found = parseContext(text, data.settings.subjects);
    const clear = q.slot === "class" ? found.className : q.slot === "subject" ? found.subject : q.slot === "title" ? found.title
      : found.maxMarks ?? text.match(/\b(?:out of|total(?: marks)?(?: is)?)\s*\d+/i)?.[0];
    if (!clear) return null;
    return answerItem(d, data, q, q.slot === "title" ? found.title! : q.slot === "maxMarks" ? String(text.match(/\d+/)![0]) : clause);
  }
  if (q.kind === "step") {
    const fits = q.step === "followUps" ? FOLLOW_UP.test(text) : ACTION.test(text) && !FOLLOW_UP.test(text);
    return fits ? answerItem(d, data, q, clause) : null;
  }
  const row = d.rows.find((r) => r.key === q.rowKey)!;
  const roster = draftRoster(d, data);
  const known = roster.find((s) => s.id === row.match.studentId);
  const called = [row.spokenName, known ? first(known.name) : ""].filter(Boolean).some((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
  if (q.kind === "who") {
    if (SKIP.test(text)) return called ? answerItem(d, data, q, "remove") : null;
    const candidates = roster.filter((s) => row.match.candidates.includes(s.id));
    const named = (candidates.length ? candidates : roster).filter((s) =>
      text.toLowerCase().includes(s.name.toLowerCase()) || (candidates.length > 1 && text.toLowerCase().split(/\W+/).includes(s.name.split(" ").slice(1).join(" ").toLowerCase())));
    return named.length === 1 ? answerItem(d, data, q, named[0].name) : null;
  }
  if (q.kind === "check") return called ? answerItem(d, data, q, text.replace(new RegExp(`\\b${row.spokenName}\\b`, "i"), "").trim()) : null;
  if (!called || !/\d|absent|skip/i.test(text)) return null;
  return answerItem(d, data, q, text.replace(new RegExp(`\\b${row.spokenName}\\b`, "i"), ""));
}

/**
 * One recording that fills several gaps ("Unit test 3, Ananya Das, remove Gurmeet, Kavya got 16")
 * or corrects a card ("Priya got 23").
 */
export function fillByVoice(d: Draft, data: Data, said: string): { draft: Draft; filled: number; message: string } {
  // removals are left to the reader below, which says what it removed
  const spoken = readFixes(said, data.students, false);
  let speech = spoken.text;
  let draft = d;
  let filled = 0;
  for (const [from, to] of Object.entries(spoken.fixes)) {
    const next = fixName(draft, data, from, to);
    if (JSON.stringify(next.rows) !== JSON.stringify(draft.rows)) { draft = next; filled++; }
    // no card by that name, so the words may mean something else
    else speech = `${speech} ${from} ${to}`.trim();
  }
  const leftover: string[] = [];
  for (const clause of speech.split(/[,;.!?]+(?!\d)|\band\b/i).map((c) => c.trim()).filter(Boolean)) {
    let used = false;
    // keep going: "unit test 3 out of 25" answers two gaps
    for (const item of openItems(draft, data)) {
      if (!openItems(draft, data).some((q) => q.id === item.id)) continue;
      const next = answers(clause, item, draft, data);
      if (next) { draft = next; filled++; used = true; if (item.kind !== "slot") break; }
    }
    if (!used) leftover.push(clause);
  }
  let corrected = "";
  // "out of 20" said later replaces the usual total Voca had filled in
  const total = leftover.map((l) => parseContext(normalise(l)).maxMarks ?? Number(normalise(l).match(/^out of (\d{1,3})$/i)?.[1] ?? 0)).find(Boolean);
  if (total && draft.context.maxFrom === "usual") { draft = { ...draft, context: { ...draft.context, maxMarks: total, maxFrom: "said" } }; filled++; }
  if (leftover.length && draft.kind === "class") {
    const result = applyCorrection(draft.rows, leftover.join(". "), draftRoster(draft, data));
    if (/^(Updated|Added|Removed)/.test(result.message)) { draft = { ...draft, rows: result.rows }; corrected = result.message; }
  }
  if (leftover.length && draft.kind === "meeting") {
    const more = parseConversation([{ speaker: "Teacher", text: leftover.map((l) => `${l}.`).join(" ") }]);
    const added = Object.values(more).flat().length;
    if (added) {
      draft = { ...draft, meeting: Object.fromEntries(Object.entries(draft.meeting).map(([k, v]) => [k, union(v, more[k as keyof typeof more])])) as unknown as Draft["meeting"] };
      corrected = `Added ${added} line${added > 1 ? "s" : ""} to the summary.`;
    }
  }
  const left = openItems(draft, data).length;
  const message = filled || corrected
    ? [filled ? `Filled ${filled}.` : "", corrected, left ? `${left} still missing.` : "Nothing is missing."].filter(Boolean).join(" ")
    : "Nothing matched. Say the detail with the name, like “Kavya got 16”.";
  return { draft, filled, message };
}

/** Remembers speech given on the summary screen, beside the transcript. */
export const keepSaid = (d: Draft, said: string): Draft => (said.trim() ? { ...d, answers: [...d.answers, said.trim()] } : d);

/** Builds the summary again from an edited transcript, then applies the summary-screen answers again. */
export function regenerate(d: Draft, data: Data): Draft {
  const fresh = organise({ ...d, organised: "", rows: d.kind === "meeting" ? d.rows : [], context: {}, general: [], skipped: [] }, data);
  const again = d.answers.reduce((draft, said) => fillByVoice(draft, data, said).draft, fresh);
  // students already saved from this note do not come back as new cards
  return again.kind === "class" ? { ...again, rows: again.rows.filter((r) => !(r.match.studentId && d.savedIds.includes(r.match.studentId))) } : again;
}

/** Speech about one card: "got 20, and asks good questions". The name is not needed. */
export function speakToCard(row: Row, said: string, names: string[]): Row {
  const text = names.filter(Boolean).reduce((t, n) => t.replace(new RegExp(`\\b${n}(?:'s)?\\b`, "gi"), ""), said).replace(/^[\s,.:-]+/, "");
  return text.trim() ? correctRow(row, text) : row;
}

/** For a partly saved note, the demo voice says only what still fills a gap. */
export function relevantSample(sample: string | undefined, d: Draft, data: Data): string | undefined {
  if (!sample || !d.savedIds.length) return sample;
  const useful = sample.split(/(?<=\.)\s+/).filter((sentence) => fillByVoice(d, data, sentence).filled > 0);
  return useful.length ? useful.join(" ") : undefined;
}

/** "Undo" on its own takes back the last change. */
export const isUndoCommand = (text: string) => /^(?:please\s+)?(?:undo(?:\s+(?:that|it|karo|the last change))?|wapas karo)(?:\s+please)?$/i.test(text.replace(/[.!?,]/g, "").trim());

/** Only a short, explicit command saves. Ordinary sentences containing "save" do not. */
export const isSaveCommand = (text: string) =>
  /^(?:(?:yes|ok|okay|haan)[\s,]*)?(?:please\s+)?(?:save(?:\s+(?:it|them|all|karo|kar do|kijiye))?|confirm(?: and save)?)(?:\s+please)?$/i.test(text.replace(/[.!?]/g, "").trim());
