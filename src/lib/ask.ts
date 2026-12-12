// Answers a spoken question from the records on this device. It only reads.
import { average, bySubject, history, needsAttention } from "./insights";
import { matchName } from "./nlu/match";
import { normalise } from "./nlu/index";
import type { Data, Student } from "./types";

export interface Answer { text: string; studentId?: string }

const NOT_NAMES = new Set("how is was are doing what about tell me show marks of in the who needs need help class average for and his her kaisa kaisi kya hai did does my please".split(" "));

export function ask(question: string, data: Data): Answer {
  const q = normalise(question).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const mine = data.students.filter((s) => data.settings.classes.includes(`${s.className}-${s.section}`));
  const cls = q.match(/\bclass (\d{1,2}) ?([a-f])\b/);
  const scope = cls ? data.students.filter((s) => s.className === cls[1] && s.section.toLowerCase() === cls[2]) : mine;
  const where = cls ? `class ${cls[1]} ${cls[2].toUpperCase()}` : "your classes";

  if (/\b(needs? help|struggling|weak students|who is weak)\b/.test(q)) {
    const help = needsAttention(data, scope);
    if (!help.length) return { text: `No one in ${where} needs help right now.` };
    return { text: `${help.length} student${help.length > 1 ? "s need" : " needs"} help in ${where}: ${help.slice(0, 5).map((h) => h.student.name).join(", ")}${help.length > 5 ? " and others" : ""}.` };
  }

  const words = q.split(" ").filter((w) => w.length > 2 && !NOT_NAMES.has(w));
  const pairs = words.slice(1).map((w, i) => `${words[i]} ${w}`);
  let found: Student[] = [];
  for (const said of [...pairs, ...words]) {
    const m = matchName(said, scope);
    const ids = m.studentId ? [m.studentId] : m.status === "unknown" ? [] : m.candidates;
    found = scope.filter((s) => ids.includes(s.id));
    if (found.length) break;
  }
  if (found.length > 1) return { text: `There is more than one: ${found.map((s) => s.name).join(" and ")}. Ask with the full name.` };
  if (found.length === 1) {
    const s = found[0], points = history(data, s.id);
    const overall = average(points.flatMap((p) => p.percent ?? []));
    if (overall === null) return { text: `${s.name} has no marks saved yet.`, studentId: s.id };
    const subjects = bySubject(points).filter((g) => g.average !== null).sort((a, b) => b.average! - a.average!);
    const last = [...points].reverse().find((p) => p.percent !== null)!;
    const spread = subjects.length > 1 ? ` Best in ${subjects[0].subject}, weakest in ${subjects.at(-1)!.subject}.` : "";
    return { text: `${s.name} averages ${overall} percent. The last mark was ${last.marks} out of ${last.max} in ${last.subject}.${spread}`, studentId: s.id };
  }

  if (/\baverage\b/.test(q)) {
    const avg = average(scope.flatMap((s) => history(data, s.id)).flatMap((p) => p.percent ?? []));
    return { text: avg === null ? `No marks are saved for ${where}.` : `The average for ${where} is ${avg} percent.` };
  }
  return { text: "Try asking: how is Rahul doing, who needs help, or class 8 A average." };
}
