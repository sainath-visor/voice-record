// The mic gets names wrong. The teacher says or taps what it should have been, and the
// card is renamed, merged into the right child's card, or dropped.
import type { Student } from "../types";

/** What was heard (lower case) to who was meant. An empty name means "drop this card". */
export type Fixes = Record<string, string>;

const NAME = "([A-Za-z']+(?: [A-Za-z']+)?)";
const LEAD = "^(?:(?:no|sorry|please|actually|correction)[,\\s]+)*";
const PATTERNS = [
  `(?:merge|move|change|rename|correct|replace)\\s+${NAME}\\s+(?:with|into|to|as)\\s+${NAME}`,
  `${NAME}\\s+(?:is actually|means|is the same as|is wrong,? (?:it is|it's))\\s+${NAME}`,
  `(?:remove|delete)\\s+(?:student\\s+)?${NAME}`,
].map((p) => new RegExp(`${LEAD}${p}[.!?]*$`, "i"));

/** Takes spoken fixes out of the words, so they are not read as feedback about anyone. */
export function readFixes(text: string, students: Student[], removals = true): { text: string; fixes: Fixes } {
  const fixes: Fixes = {};
  const known = (name: string) => students.some((s) => [s.name, s.name.split(" ")[0]].some((n) => n.toLowerCase() === name.toLowerCase()));
  const kept = text.split(/(?<=[.!?;])\s+/).filter((sentence) => {
    for (const [i, re] of PATTERNS.entries()) {
      const m = sentence.trim().match(re);
      // only a real student can be the answer, so "change Rahul to 19" stays a mark correction
      if (!m || (i < 2 && !known(m[2])) || (i === 2 && !removals)) continue;
      fixes[m[1].toLowerCase()] = i < 2 ? m[2] : "";
      return false;
    }
    return true;
  });
  return { text: kept.join(" "), fixes };
}
