import type { Context, HeardStudent, Settings, Student } from "../types";
import { parseContext } from "./context";
import { normalise } from "./index";

export type Slot = "class" | "subject" | "title" | "maxMarks";
export interface FollowUp { slot: Slot; question: string; options: string[] }

/** Fill what can be known for certain, so we never ask for it. */
export function fillKnown(ctx: Context, settings: Settings, students: Student[]): Context {
  const out = { ...ctx };
  if (!out.className && settings.classes.length === 1) [out.className, out.section] = settings.classes[0].split("-");
  if (out.className && !out.section) {
    const sections = [...new Set(students.filter((s) => s.className === out.className).map((s) => s.section))];
    const mine = sections.filter((x) => settings.classes.includes(`${out.className}-${x}`));
    const options = mine.length ? mine : sections;
    if (options.length === 1) out.section = options[0];
  }
  if (!out.subject && settings.subjects.length === 1) out.subject = settings.subjects[0];
  return out;
}

/** The single next question, or null when nothing essential is missing. */
export function nextQuestion(ctx: Context, heard: HeardStudent[], settings: Settings): FollowUp | null {
  if (!ctx.className || !ctx.section)
    return { slot: "class", question: ctx.className ? `Section for class ${ctx.className}` : "Class and section",
      options: settings.classes.filter((c) => !ctx.className || c.startsWith(`${ctx.className}-`)).map((c) => `Class ${c.replace("-", " section ")}`) };
  if (!ctx.subject) return { slot: "subject", question: "Subject", options: settings.subjects };
  if (!ctx.title) return { slot: "title", question: "Assessment name", options: ["Unit Test 3", "Class Test 1", "Mid Term", "Assignment 1"] };
  if (!ctx.maxMarks && heard.some((h) => !h.absent && h.maxMarks === null))
    return { slot: "maxMarks", question: "Maximum marks", options: ["10", "20", "25", "50", "80", "100"] };
  return null;
}

export function applyAnswer(ctx: Context, slot: Slot, answer: string, mySubjects: string[] = []): Context {
  const text = normalise(answer).replace(/[.?!]+$/, "");
  if (!text) return ctx;
  const found = parseContext(slot === "class" && /^\d/.test(text) ? `class ${text}` : text, mySubjects);
  const out = { ...ctx };
  if (slot === "class") {
    // when answering this question a lone lower-case letter is the section
    const letter = text.match(/(?:^|[\s-]|\d(?:th)?)([a-f])$/i)?.[1];
    if (found.className) out.className = found.className;
    const section = found.section ?? letter?.toUpperCase();
    if (section) out.section = section;
  } else if (slot === "subject") {
    if (found.subject) out.subject = found.subject;
  } else if (slot === "title") {
    out.title = found.title ?? text.replace(/^(?:it(?:'s| is| was)\s+(?:the\s+|a\s+)?)/i, "").replace(/\b\w/g, (c) => c.toUpperCase());
  } else {
    const n = text.match(/\d{1,3}/);
    if (n && Number(n[0]) > 0) out.maxMarks = Number(n[0]);
  }
  return out;
}
