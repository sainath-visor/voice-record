import { sourceText } from "@/lib/nlu/dialog";
import { useStore } from "@/lib/store";
import type { Draft } from "@/lib/types";

/** The words as spoken, under the cards they filled. Names and numbers that were used are marked. */
export function SaidAndFilled({ draft }: { draft: Draft }) {
  const { data } = useStore();
  const used = draft.rows.flatMap((r) => [r.spokenName, data.students.find((s) => s.id === r.match.studentId)?.name.split(" ")[0], r.marks === null ? "" : String(r.marks)]);
  const c = draft.context;
  const words = [...new Set([...used, c.subject, c.title, c.maxFrom === "said" ? String(c.maxMarks) : ""].filter((x): x is string => Boolean(x)))];
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = escaped.length ? sourceText(draft).split(new RegExp(`\\b(${escaped.join("|")})\\b`, "gi")) : [sourceText(draft)];
  return (
    <section className="item p-3">
      <h3 className="text-xs font-semibold text-black/55">What you said</h3>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-lime/60 px-0.5">{p}</mark> : p))}</p>
    </section>
  );
}
