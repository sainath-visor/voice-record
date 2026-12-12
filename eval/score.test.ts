import { it } from "vitest";
import { savePlan } from "../src/lib/activities";
import { newDraft, organise } from "../src/lib/nlu/dialog";
import { seedData } from "../src/lib/seed";
import { CASES, HEAD } from "./cases";

const data = seedData();

/** correct: exactly right. wrong: a value that would be saved is wrong. missed: anything else (empty, held or absent from the cards). */
it("scores the built-in reader", () => {
  const tally = { correct: 0, missed: 0, wrong: 0 };
  const wrong: string[] = [];
  for (const [said, want] of CASES) {
    const d = organise({ ...newDraft("class"), transcript: HEAD + said }, data);
    const name = (id: string | null) => data.students.find((s) => s.id === id)!.name.split(" ")[0];
    const all = Object.fromEntries(d.rows.map((r) => [r.match.studentId ? name(r.match.studentId) : r.spokenName, r.absent ? "A" : r.marks]));
    const exact = d.context.maxMarks === 25 && Object.keys(all).length === Object.keys(want).length && Object.entries(want).every(([k, v]) => all[k] === v);
    // cards that Save would actually write, with a value on them
    const bad = savePlan(d).ready.some((r) => {
      const value = r.absent ? "A" : r.marks;
      return value !== null && (want[name(r.match.studentId)] !== value || d.context.maxMarks !== 25);
    });
    const kind = exact ? "correct" : bad ? "wrong" : "missed";
    tally[kind]++;
    if (kind !== "correct") wrong.push(`  ${kind.padEnd(6)} ${said}  ->  ${JSON.stringify(all)}`);
  }
  process.stdout.write(`\n${CASES.length} sentences: ${tally.correct} correct, ${tally.missed} missed but nothing wrong saved, ${tally.wrong} would save something wrong\n${wrong.join("\n")}\n`);
});
