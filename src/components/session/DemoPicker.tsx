"use client";
import { DEMO_FLOWS, DEMO_GROUPS, type DemoGroup } from "@/lib/demo";
import { Icon } from "../Icon";
import { KIND_LABEL } from "./PickedUp";

const TONE: Record<DemoGroup, string> = { complete: "bg-lime", gaps: "bg-peach", trouble: "bg-lilac" };

/** Shown when demo mode is on: every example, in plain words, grouped by what happens. */
export function DemoPicker({ onPick, onOwnVoice, onClose }: { onPick: (id: string) => void; onOwnVoice: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="demo-title" onClick={(e) => e.stopPropagation()}
        className="arrive mx-auto flex max-h-[88vh] w-full max-w-md flex-col rounded-t-3xl bg-cream shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div><h2 className="h2" id="demo-title">Your voice, or a sample?</h2><p className="text-xs text-black/55">Samples play recorded lines and do not use your mic.</p></div>
          <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70" onClick={onClose} aria-label="Close"><Icon name="close" className="h-4 w-4" /></button>
        </div>
        <div className="no-bar space-y-3 overflow-y-auto px-4 pt-3 pb-6">
          <button type="button" onClick={onOwnVoice} className="btn btn-ink w-full"><Icon name="mic" className="h-4 w-4" />Use my voice</button>
          <p className="text-center text-xs text-black/55">or hear a sample</p>
          {(["class", "meeting"] as const).map((kind) => (Object.keys(DEMO_GROUPS) as DemoGroup[]).map((group) => {
            const flows = DEMO_FLOWS.filter((f) => f.kind === kind && f.group === group);
            return flows.length > 0 && (
              <section key={`${kind}-${group}`} className="space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-black/55"><span className={`h-2.5 w-2.5 rounded-full ${TONE[group]}`} />{KIND_LABEL[kind]}: {DEMO_GROUPS[group].toLowerCase()}</h3>
                {flows.map((f) => (
                  <button key={f.id} type="button" onClick={() => onPick(f.id)} className="item flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="flex-1"><span className="block text-sm font-semibold">{f.name}</span><span className="block text-xs leading-snug text-black/55">{f.about}</span></span>
                    <Icon name="arrow" className="h-4 w-4 shrink-0 text-black/40" />
                  </button>
                ))}
              </section>
            );
          }))}
        </div>
      </div>
    </div>
  );
}
