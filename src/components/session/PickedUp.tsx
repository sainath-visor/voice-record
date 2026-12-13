import type { Picked, PickedStudent } from "@/lib/nlu/understand";

export const KIND_LABEL = { class: "Class update", meeting: "Parent meeting" } as const;

/** The structure forming out of the words. */
export function PickedUpList({ picked, onChange, onFix }: { picked: Picked; /** pick the right child for a card */ onChange?: (spoken: string) => void; onFix?: (from: string, to: string) => void }) {
  const known = picked.students.filter((s) => !s.unknown);
  return (
    <div className="space-y-2">
      {picked.kind === "meeting" && picked.details.length > 0 && <ul className="flex flex-wrap gap-1.5">{picked.details.map((d) => <li key={d} className="arrive tag bg-lilac/55">{d}</li>)}</ul>}
      {picked.students.length > 0 && <ul className="space-y-2">{picked.students.map((x, i) => <li key={`${x.name}-${i}`} className="arrive"><StudentFields student={x}>
        {onChange && x.spoken && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-black/10 pt-2">
            {x.unknown && known.map((k) => <button type="button" key={k.spoken} className="chip chip-on !min-h-9 !text-xs" onClick={() => onFix?.(x.spoken, k.spoken)}>Same as {k.name}</button>)}
            <button type="button" className="chip !min-h-9 !text-xs" onClick={() => onChange(x.spoken)}>Change name</button>
            <button type="button" className="chip !min-h-9 !text-xs text-red-800" onClick={() => onFix?.(x.spoken, "")}>Remove</button>
          </div>
        )}
      </StudentFields></li>)}</ul>}
    </div>
  );
}

const FIELDS = [["done", "Done well", "bg-lime/55"], ["notDone", "Not done well", "bg-lilac/55"], ["how", "How to improve", "bg-peach/55"]] as const;

/** One child as a small table. Empty fields stay on show, so the teacher knows what is left to say. */
export function StudentFields({ student, children }: { student?: PickedStudent; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white/70 p-3">
      <dl className="grid grid-cols-[1fr_auto] gap-3 border-b border-black/10 pb-2">
        <div><dt className="text-[11px] text-black/50">Student name</dt><dd className="font-semibold">{student ? student.name.replace(/\?$/, "") : "–"}{student?.unknown && <span className="ml-1.5 text-[11px] font-medium text-amber-800">Not on your list</span>}</dd></div>
        <div className="text-right"><dt className="text-[11px] text-black/50">Score</dt><dd className="font-bold">{student?.score || "–"}</dd></div>
      </dl>
      <dl className="mt-2 space-y-1.5">
        {FIELDS.map(([key, label, tone]) => (
          <div key={key} className="flex items-start gap-2"><dt className="w-20 shrink-0 pt-0.5 text-[11px] leading-tight text-black/50">{label}</dt>
            <dd className="flex flex-1 flex-wrap gap-1">{student?.[key].length ? student[key].map((t, i) => <span key={`${t}-${i}`} className={`rounded-xl px-2.5 py-1 text-xs font-medium ${tone}`}>{t}</span>) : <span className="text-xs text-black/35">–</span>}</dd></div>
        ))}
      </dl>
      {children}
    </div>
  );
}
