// What opens when the teacher taps something that is missing: the answers, ready to tap or say.
import { answerItem, draftRoster, type Question } from "@/lib/nlu/dialog";
import type { Data, Draft } from "@/lib/types";
import type { Ask } from "./Sheet";

const NEXT = {
  actions: ["We will practise together daily", "Parents will limit screen time", "I will share extra practice sheets"],
  followUps: ["Follow up after two weeks", "Meet again after the next test", "Review again next month"],
};

export function questionAsk(q: Question, draft: Draft, data: Data, apply: (next: Draft) => void, demo: boolean): Ask {
  const who = q.kind === "who";
  return {
    title: q.question,
    options: q.kind === "step" ? [...NEXT[q.step!].map((x) => ({ label: x, value: x })), ...q.options] : q.options,
    pickFrom: who ? draftRoster(draft, data) : undefined,
    numeric: q.kind === "marks" || q.slot === "maxMarks",
    suggested: q.kind === "slot" ? q.options[0]?.value : undefined,
    sample: demo ? (who ? "Priya Nair" : q.kind === "marks" ? "18" : q.kind === "step" ? NEXT[q.step!][0] : q.options[0]?.value) : undefined,
    onSubmit: (value) => {
      const next = answerItem(draft, data, q, value);
      if (next) apply(next);
      return Boolean(next);
    },
  };
}
