// Puts the likeliest answer first wherever the teacher has to choose.
import type { Context, Data } from "./types";
import { sortClasses } from "./classes";

const firstName = (name: string) => name.split(" ")[0].toLowerCase();

/** Order: the students just named, then what this teacher saved for the subject, then saved at all. */
export function rankClasses(data: Data, context: Context = {}, names: string[] = []): string[] {
  const all = sortClasses([...data.settings.classes, ...data.students.map((s) => `${s.className}-${s.section}`)]);
  const saved = (data.choices ?? []).filter((c) => c.slot === "class");
  const said = names.map((n) => n.toLowerCase()).filter(Boolean);
  const score = (key: string) => {
    const roster = data.students.filter((s) => `${s.className}-${s.section}` === key);
    const here = said.filter((n) => roster.some((s) => s.name.toLowerCase() === n || firstName(s.name) === n)).length;
    const picks = saved.filter((c) => c.value === key);
    return (context.className && key.startsWith(`${context.className}-`) ? 1e6 : 0) + here * 1e4
      + picks.filter((c) => c.subject === context.subject).length * 100 + picks.length * 10
      + (saved.at(-1)?.value === key ? 5 : 0) // all else equal, the order the teacher listed their classes: the first is their main one
      + (data.settings.classes.includes(key) ? 1 - data.settings.classes.indexOf(key) / 100 : 0);
  };
  return [...all].sort((a, b) => score(b) - score(a));
}

export function rankSubjects(data: Data): string[] {
  const used = (s: string) => (data.choices ?? []).filter((c) => c.slot === "subject" && c.value === s).length;
  return [...data.settings.subjects].sort((a, b) => used(b) - used(a));
}

/** The next number in the series this class and subject are on, then the other common names. */
export function suggestTitles(data: Data, c: Context): string[] {
  const done = data.assessments.filter((a) => (!c.className || a.className === c.className) && (!c.section || a.section === c.section) && (!c.subject || a.subject === c.subject));
  const next = (type: string) => `${type} ${Math.max(0, ...done.filter((a) => a.title.startsWith(type)).map((a) => Number(a.title.match(/\d+$/)?.[0] ?? 0))) + 1}`;
  return [next("Unit Test"), next("Class Test"), "Mid Term", next("Assignment")];
}
