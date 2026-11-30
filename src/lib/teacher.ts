import type { Settings } from "./types";

export const GENDERS = [["female", "Female", "Ma'am"], ["male", "Male", "Sir"], ["", "Rather not say", ""]] as const;

const TITLE = /[\s,]+(ma['’]?am|madam|mam|sir)\.?$/i;

/** The greeting name. The title comes from the gender the teacher chose, never guessed from the name. */
export function displayName(s: Pick<Settings, "teacher" | "gender">): string {
  const name = s.teacher.trim().replace(TITLE, "");
  const title = GENDERS.find(([id]) => id === s.gender)?.[2] ?? "";
  return [name, title].filter(Boolean).join(" ") || "Teacher";
}

/** Settings saved by an earlier version: move a typed "Ma'am" or "Sir" into the gender choice. */
export function upgradeSettings(s: Settings): Settings {
  if (s.gender !== undefined) return s;
  const typed = s.teacher.trim().match(TITLE)?.[1].toLowerCase();
  return { ...s, teacher: s.teacher.trim().replace(TITLE, ""), gender: !typed ? "" : typed === "sir" ? "male" : "female" };
}
