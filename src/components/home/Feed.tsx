"use client";
import { useEffect, useState } from "react";
import { describeDraft, recentActivity } from "@/lib/activity";
import { useStore } from "@/lib/store";
import type { Draft } from "@/lib/types";
import { Icon } from "../Icon";
import { EntryRow } from "./EntryRow";
import { RecordView } from "./RecordView";

const PAGE = 6;
const day = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Below the mic: what has been done, and what is waiting. */
export function Feed({ drafts, onOpenDraft }: { drafts: Draft[]; onOpenDraft: (id: string) => void }) {
  const { data, update } = useStore();
  const [tab, setTab] = useState<"recent" | "drafts">("recent");
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const activity = recentActivity(data);
  const entry = activity.find((a) => a.id === openId);
  const total = tab === "recent" ? activity.length : drafts.length;

  // the phone's back button closes an open record
  useEffect(() => {
    if (!openId) return;
    if (!window.history.state?.vocaRecord) window.history.pushState({ ...window.history.state, vocaRecord: true }, "");
    const back = () => setOpenId(null);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, [openId]);
  const close = () => { setOpenId(null); if (window.history.state?.vocaRecord) window.history.back(); };

  return (
    <section className="space-y-3">
      <div className="item flex !rounded-full p-1" role="tablist">
        {([["recent", "Recent activity"], ["drafts", "Drafts"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setAll(false); }}
            className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${tab === id ? "bg-ink text-white" : "text-black/55"}`}>
            {label}{id === "drafts" && drafts.length > 0 && <span className="ml-1.5 rounded-full bg-amber-300 px-1.5 text-[11px] text-ink">{drafts.length}</span>}
          </button>
        ))}
      </div>

      {total === 0
        ? <p className="item p-6 text-center text-sm text-black/55">{tab === "recent" ? "Nothing saved yet. Tap the mic to add your first record." : "No drafts. Everything is saved."}</p>
        : (
          <ul className="item divide-y divide-black/5" role="tabpanel">
            {tab === "recent" && activity.slice(0, all ? undefined : PAGE).map((a) => (
              <li key={a.id} className="flex">
                <EntryRow category={a.category} title={a.title} meta={`${a.sub} · ${day(a.date)}`} onClick={() => setOpenId(a.id)}
                  right={a.score === null ? <Icon name="down" className="h-4 w-4 shrink-0 -rotate-90 text-black/35" /> : <span className="shrink-0 text-right"><b className="block">{a.score}%</b><span className="block text-[10px] text-black/45">average</span></span>} />
              </li>
            ))}
            {tab === "drafts" && drafts.slice(0, all ? undefined : PAGE).map((d) => {
              const info = describeDraft(d, data);
              return (
                <li key={d.id} className="flex">
                  <EntryRow category={info.category} title={info.title} meta={[info.sub, day(d.updatedAt)].filter(Boolean).join(" · ")} onClick={() => onOpenDraft(d.id)}
                    right={<span className={`tag shrink-0 ${d.stage === "review" ? "bg-amber-200" : "bg-white/80"}`}>{d.stage === "review" ? "Check" : "Continue"}</span>} />
                  <button type="button" className="grid w-10 shrink-0 place-items-center" aria-label={`Delete draft ${info.title}`}
                    onClick={() => { if (confirm("Delete this draft? Saved records stay.")) update((x) => ({ ...x, drafts: x.drafts.filter((o) => o.id !== d.id) })); }}><Icon name="close" className="h-4 w-4 text-black/40" /></button>
                </li>
              );
            })}
          </ul>
        )}
      {total > PAGE && <button type="button" className="min-h-10 w-full text-sm font-medium underline" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${total}`}</button>}

      {entry && <RecordView entry={entry} onClose={close} />}
    </section>
  );
}
