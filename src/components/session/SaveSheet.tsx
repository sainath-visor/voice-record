import type { SavePlan } from "@/lib/activities";
import type { Student } from "@/lib/types";
import { Icon } from "../Icon";

interface Props { plan: SavePlan; students: Student[]; onSave: () => void; onClose: () => void }

/** Says plainly what will be saved, what stays in the draft, and what is simply empty. */
export function SaveSheet({ plan, students, onSave, onClose }: Props) {
  const name = (id: string | null, spoken: string) => students.find((s) => s.id === id)?.name ?? spoken;
  const count = plan.ready.length;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="save-title" onClick={(e) => e.stopPropagation()}
        className="arrive mx-auto max-h-[88vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-cream p-4 pb-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="h2" id="save-title">Save {count} student{count === 1 ? "" : "s"} now?</h2>
          <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70" onClick={onClose} aria-label="Close"><Icon name="close" className="h-4 w-4" /></button>
        </div>
        <p className="item bg-lime/40 px-3 py-2 text-sm"><b>Saving:</b> {plan.ready.map((r) => name(r.match.studentId, r.spokenName)).join(", ")}</p>
        {plan.held.length > 0 && (
          <section className="item px-3 py-2 text-sm">
            <h3 className="font-semibold">Staying in your draft ({plan.held.length})</h3>
            <ul className="mt-1 space-y-1">{plan.held.map((h) => <li key={h.row.key}><b>{name(h.row.match.studentId, h.row.spokenName)}</b>: <span className="text-black/65">{h.reason}</span></li>)}</ul>
          </section>
        )}
        {plan.gaps.length > 0 && <ul className="space-y-1 pl-4 text-xs text-black/65">{plan.gaps.map((g) => <li key={g} className="list-disc">{g}</li>)}</ul>}
        <div className="flex gap-2">
          <button type="button" className="btn btn-glass" onClick={onClose}>Go back</button>
          <button type="button" className="btn btn-ink flex-1" onClick={onSave}>Save now</button>
        </div>
      </div>
    </div>
  );
}
