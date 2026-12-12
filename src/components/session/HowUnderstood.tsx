"use client";
import { useState } from "react";
import { explain } from "@/lib/nlu/explain";
import { useStore } from "@/lib/store";
import type { Draft } from "@/lib/types";

/** Closed by default: the steps from spoken words to cards, for anyone who wants to check them. */
export function HowUnderstood({ draft }: { draft: Draft }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const info = open ? explain(draft, data) : null;
  return (
    <section className="item p-3 text-sm">
      <button type="button" className="min-h-8 w-full text-left text-xs font-semibold underline" aria-expanded={open} onClick={() => setOpen(!open)}>How Voca understood this</button>
      {info && (
        <div className="mt-2 space-y-3">
          <div><p className="label">1. What was heard</p><p>{info.said}</p></div>
          <div><p className="label">2. After tidying numbers, Hindi and corrections</p><p>{info.cleaned}</p></div>
          <div className="space-y-2"><p className="label">3. Split by student, then matched to the class list on this device</p>
            {info.steps.map((s, i) => (
              <div key={i} className="rounded-xl bg-white/70 p-2">
                <p className="font-semibold">“{s.heard}” → {s.match}</p>
                <p className="text-xs text-black/55">Words used: {s.part}</p>
                <p className="text-xs font-medium">{s.decision}</p>
              </div>
            ))}
          </div>
          {info.setAside.length > 0 && <div><p className="label">Set aside, not given to anyone</p>{info.setAside.map((s) => <p key={s}>{s}</p>)}</div>}
        </div>
      )}
    </section>
  );
}
