import type { Student } from "./types";

/** Roll numbers follow the alphabetical order of names inside each class. */
export function numberByName(students: Student[]): Student[] {
  const next = new Map<string, number>();
  const rolls = new Map([...students]
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
    .map((s) => {
      const key = `${s.className}-${s.section}`, roll = (next.get(key) ?? 0) + 1;
      next.set(key, roll);
      return [s.id, roll];
    }));
  return students.map((s) => ({ ...s, rollNo: rolls.get(s.id)! }));
}
