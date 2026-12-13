// Usual total marks for each kind of test, and what is learnt from the teacher over time.
// Prototype: the history is kept on this device. A server would pool it across teachers and schools.
import type { Choice, Context } from "./types";

export const STANDARD_TOTALS: Record<string, number> = {
  "Unit Test": 25, "Class Test": 25, "Periodic Test": 40, "Weekly Test": 20, "Mid Term": 100, "Final Exam": 100, Quiz: 10, Assignment: 20,
};
/** This many saved tests in a row with the same total make it the new usual. */
export const LEARN_AFTER = 3;

export const testType = (title?: string) => Object.keys(STANDARD_TOTALS).find((t) => title?.trim().toLowerCase().startsWith(t.toLowerCase()));

export function usualFor(choices: Choice[] | undefined, type: string): { value: number; learnt: boolean } {
  const totals = (choices ?? []).filter((c) => c.slot === "maxMarks" && c.testType === type).map((c) => Number(c.value));
  // the latest run of equal totals wins, so one odd test does not undo what was learnt
  for (let end = totals.length; end >= LEARN_AFTER; end--) {
    const run = totals.slice(end - LEARN_AFTER, end);
    if (run.every((v) => v === run[0])) return { value: run[0], learnt: run[0] !== STANDARD_TOTALS[type] };
  }
  return { value: STANDARD_TOTALS[type], learnt: false };
}

/** Uses the usual total when the teacher gave none. A total the teacher gave is never replaced. */
export function withUsualTotal(context: Context, choices: Choice[] | undefined): Context {
  const out = { ...context };
  if (out.maxFrom === "usual") { delete out.maxMarks; delete out.maxFrom; }
  if (out.maxMarks !== undefined) return { ...out, maxFrom: "said" };
  const type = testType(out.title);
  return type ? { ...out, maxMarks: usualFor(choices, type).value, maxFrom: "usual" } : out;
}

/** The usual total, when the teacher said something else and has not yet confirmed it. */
export function totalToConfirm(context: Context, choices: Choice[] | undefined): { type: string; usual: number; said: number } | null {
  const type = testType(context.title);
  if (!type || context.maxFrom !== "said" || context.maxChecked || !context.maxMarks) return null;
  const usual = usualFor(choices, type).value;
  return usual === context.maxMarks ? null : { type, usual, said: context.maxMarks };
}
