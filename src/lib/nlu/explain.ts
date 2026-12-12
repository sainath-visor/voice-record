// Shows the working: how the words became cards. Everything here is recomputed by the same code the app uses.
import type { Data, Draft, Row } from "../types";
import { draftRoster, sourceText } from "./dialog";
import { normalise } from "./index";
import { similarity } from "./match";
import { prepare } from "./prepare";
import { rowIssues } from "./review";
import { findSegments } from "./segment";

export interface Step { heard: string; part: string; match: string; decision: string }

export function explain(draft: Draft, data: Data) {
  const roster = draftRoster(draft, data);
  const said = sourceText(draft);
  const read = prepare(normalise(said), roster);
  const { segments } = findSegments(read.text, roster, data.settings.subjects);
  const parts = (row: Row) => segments.filter((s) => s.spokenName.toLowerCase() === row.spokenName.toLowerCase()).map((s) => s.text).join(" … ");
  const steps: Step[] = draft.rows.map((row) => {
    const student = data.students.find((s) => s.id === row.match.studentId);
    const exact = student && [student.name, student.name.split(" ")[0]].some((n) => n.toLowerCase() === row.spokenName.toLowerCase());
    const score = student ? Math.round(similarity(row.spokenName, row.spokenName.includes(" ") ? student.name : student.name.split(" ")[0]) * 100) : 0;
    const match = row.match.status === "unknown" ? "No one on the class list sounds close enough"
      : !student ? `${row.match.candidates.length} students fit, so none is picked`
      : `${student.name} (${exact ? "exact name" : `${score}% alike`})`;
    const block = rowIssues(row, draft.rows, draft.context).find((i) => i.level === "block");
    return { heard: row.spokenName, part: parts(row) || "(from an earlier or added sentence)", match, decision: block || !row.match.studentId ? `Held: ${block?.text ?? "student not chosen"}` : "Ready to save" };
  });
  return { said, cleaned: read.text, setAside: read.unapplied, steps };
}
