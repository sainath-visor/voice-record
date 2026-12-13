/** Class keys look like "8-A". Sorted by number, so 10 comes after 9. */
export const sortClasses = (keys: string[]) =>
  [...new Set(keys)].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));

export const addClass = (mine: string[], number: string, section: string) => sortClasses([...mine, `${number}-${section}`]);

/** Ticks or unticks a choice. One the teacher added stays in `own`, so unticking never hides it. */
export function toggleChoice(mine: string[], own: string[], value: string, builtIn: string[]) {
  return {
    mine: mine.includes(value) ? mine.filter((x) => x !== value) : [...mine, value].sort(),
    own: builtIn.includes(value) || own.includes(value) ? own : [...own, value],
  };
}

/** Tidies a typed subject and reuses an existing spelling, so "maths " or "SCIENCE" never duplicate. */
export function addSubject(mine: string[], typed: string, builtIn: string[]): string[] {
  const clean = typed.replace(/\s+/g, " ").trim().slice(0, 40);
  if (!clean) return mine;
  const alias = /^maths?$/i.test(clean) ? "Mathematics" : clean;
  const name = [...builtIn, ...mine].find((x) => x.toLowerCase() === alias.toLowerCase())
    ?? alias.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());
  return mine.includes(name) ? mine : [...mine, name].sort();
}
