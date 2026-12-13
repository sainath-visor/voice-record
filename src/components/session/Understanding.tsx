import type { Picked } from "@/lib/nlu/understand";
import { KIND_LABEL, PickedUpList } from "./PickedUp";

/** Shown between Done and the summary, so the teacher sees their talk being turned into records. */
export function Understanding({ words, picked }: { words: string; picked: Picked }) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-cream" role="status" aria-label="Understanding what you said">
      <div className="wash" aria-hidden />
      <div className="mx-auto max-w-md space-y-3 px-4 py-10">
        <h2 className="h1 text-center">Making sense of it</h2>
        <section className="item arrive p-4"><p className="label">1. What you said</p><p className="line-clamp-4 text-sm text-black/60">{words}</p></section>
        <section className="item arrive p-4 [animation-delay:350ms] [animation-fill-mode:backwards]"><p className="label">2. What it is</p><p className="font-semibold">{KIND_LABEL[picked.kind]}</p></section>
        <section className="item arrive p-4 [animation-delay:700ms] [animation-fill-mode:backwards]">
          <p className="label">3. Who and what</p>
          {picked.details.length || picked.students.length ? <PickedUpList picked={picked} /> : <p className="text-sm text-black/55">No names or details found yet.</p>}
        </section>
      </div>
    </div>
  );
}
