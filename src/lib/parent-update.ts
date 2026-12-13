import { history } from "./insights";
import type { Data, Student } from "./types";

/**
 * What a parent would receive: the latest mark, what is going well and what to work on.
 * The teacher's other notes stay with the school.
 */
export function parentUpdate(data: Data, student: Student): string | null {
  const points = history(data, student.id).reverse();
  const last = points.find((p) => p.percent !== null);
  const newest = (key: "strengths" | "improvements") => points.find((p) => p.record[key].length)?.record[key][0];
  const good = newest("strengths"), work = newest("improvements");
  const next = points.find((p) => p.record.steps?.length)?.record.steps![0];
  if (!last && !good && !work) return null;
  return [
    `Update on ${student.name}, class ${student.className} ${student.section}.`,
    last && `${last.subject}, ${last.title}: ${last.marks} out of ${last.max}.`,
    good && `Doing well: ${good.replace(/\.+$/, "")}.`,
    work && `To work on: ${work.replace(/\.+$/, "")}.`,
    next && `How to improve: ${next.replace(/\.+$/, "")}.`,
  ].filter(Boolean).join("\n");
}
