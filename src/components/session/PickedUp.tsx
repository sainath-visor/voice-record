import type { Picked } from "@/lib/nlu/understand";

export const KIND_LABEL = { class: "Class update", meeting: "Parent meeting" } as const;

/** The structure forming out of the words. */
export function PickedUpList({ picked }: { picked: Picked }) {
  return (
    <div className="space-y-2">
      {picked.details.length > 0 && <ul className="flex flex-wrap gap-1.5">{picked.details.map((d) => <li key={d} className="arrive tag bg-lilac/55">{d}</li>)}</ul>}
      {picked.students.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {picked.students.map((s, i) => <li key={`${s.name}-${i}`} className="arrive tag bg-lime/70"><b>{s.name}</b>{s.detail && ` · ${s.detail}`}</li>)}
        </ul>
      )}
    </div>
  );
}
