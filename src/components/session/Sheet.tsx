"use client";
import { useEffect, useState } from "react";
import { useTalk } from "@/hooks/useTalk";
import type { Option } from "@/lib/nlu/dialog";
import { useStore } from "@/lib/store";
import type { Student } from "@/lib/types";
import { Icon } from "../Icon";
import { Orb } from "../flow/Orb";

export interface Ask {
  title: string;
  value?: string;
  options?: Option[];
  /** the likeliest of the options, shown filled in */
  suggested?: string;
  pickFrom?: Student[];
  numeric?: boolean;
  /** a list, one point per line; speaking adds a line */
  long?: boolean;
  /** return false when the answer cannot be used */
  onSubmit: (value: string) => boolean;
  onDelete?: () => void;
  deleteLabel?: string;
  /** demo mode: what the sample voice will say */
  sample?: string;
  /** the words this came from, with a way to see them in the transcript */
  quotes?: string[];
  onShow?: () => void;
}

/** Changing one thing: say it (first), tap a choice, or type it (last). */
export function Sheet({ ask, ai, onClose }: { ask: Ask; ai: boolean; onClose: () => void }) {
  const { data } = useStore();
  const [value, setValue] = useState(ask.value ?? "");
  const [typing, setTyping] = useState(false);
  const [missed, setMissed] = useState("");
  const send = (v: string) => { if (!v.trim()) return; if (ask.onSubmit(v.trim())) onClose(); else setMissed(v); };
  const talk = useTalk(data.settings.language, ai, ask.sample, (said) => { setMissed(""); setValue((v) => (ask.long && v.trim() ? `${v.trimEnd()}\n${said}` : said)); });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-labelledby="sheet-title" className="arrive mx-auto max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-cream p-4 pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); send(value); }}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="h2" id="sheet-title">{ask.title}</h2>
          <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70" onClick={onClose} aria-label="Close"><Icon name="close" className="h-4 w-4" /></button>
        </div>
        {ask.long && value && !typing && <ul className="item space-y-1 px-4 py-3 pl-8">{value.split("\n").filter(Boolean).map((l, i) => <li key={i} className="list-disc text-sm">{l}</li>)}</ul>}
        {ask.options && <div className="flex flex-wrap justify-center gap-2">{ask.options.map((o) => <button type="button" key={o.value} className={`chip ${o.value === ask.suggested ? "chip-on" : ""}`} onClick={() => send(o.value)}>{o.label}{o.value === ask.suggested && <span className="ml-1 text-[10px] opacity-70">· likely</span>}</button>)}</div>}
        {ask.pickFrom && (
          <div className="max-h-[38vh] space-y-2 overflow-y-auto" role="group" aria-label="Class list">
            {[...new Set(ask.pickFrom.map((s) => `${s.className} ${s.section}`))].map((room) => (
              <div key={room}>
                <p className="text-[11px] font-semibold text-black/50">Class {room}</p>
                <div className="mt-1 grid grid-cols-2 gap-1.5">{ask.pickFrom!.filter((s) => `${s.className} ${s.section}` === room).map((s) => <button type="button" key={s.id} className="rounded-xl bg-white/80 px-2.5 py-2 text-left text-sm font-medium" onClick={() => send(s.name)}>{s.name}<span className="block text-[10px] text-black/45">Roll {s.rollNo}</span></button>)}</div>
              </div>
            ))}
          </div>
        )}
        <div className="text-center">
          <Orb size="small" live={talk.live} busy={talk.busy} onClick={talk.toggle} />
          <p className="text-sm font-semibold" aria-live="polite">{talk.live ? "Listening…" : ask.long ? "Tap and say a point to add" : "Tap and say it"}</p>
          <p className="text-xs text-black/55">{talk.said || talk.interim ? `${talk.said} ${talk.interim}` : ask.sample ? `Sample voice: “${ask.sample}”` : ""}</p>
          {!ask.long && value && !talk.live && <p className="mt-1 text-lg font-bold">{value}</p>}
        </div>
        {talk.error && <p className="note-warn">{talk.error}</p>}
        {typing ? (ask.long
          ? <textarea className="field min-h-24 py-2" autoFocus aria-labelledby="sheet-title" value={value} onChange={(e) => setValue(e.target.value)} placeholder="One point per line" />
          : <input className="field" autoFocus aria-labelledby="sheet-title" inputMode={ask.numeric ? "decimal" : "text"} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Type here" />)
          : <button type="button" className="mx-auto block min-h-8 text-xs text-black/50 underline" onClick={() => setTyping(true)}>Type instead</button>}
        {ask.quotes && ask.quotes.length > 0 && (
          <section className="rounded-2xl border border-black/10 bg-white/60 p-3">
            <h3 className="text-xs font-semibold text-black/55">What was said</h3>
            {ask.quotes.map((q, i) => <p key={i} className="mt-1 text-sm italic">“{q}”</p>)}
            <button type="button" className="mt-1 min-h-8 text-xs font-semibold underline" onClick={() => { ask.onShow?.(); onClose(); }}>Show in transcript</button>
          </section>
        )}
        {missed && <p className="note-warn">“{missed}” could not be used here. Please try again.</p>}
        <div className="flex gap-2">
          {ask.onDelete && <button type="button" className="btn btn-glass text-red-800" onClick={() => { ask.onDelete!(); onClose(); }}>{ask.deleteLabel ?? "Delete"}</button>}
          {talk.live || talk.busy
            ? <button key="finish" type="button" className="btn btn-ink flex-1" disabled={talk.busy || ask.sample !== undefined} onClick={talk.toggle}>{talk.busy ? "Writing it down…" : "Finish recording"}</button>
            : <button key="save" className="btn btn-ink flex-1" disabled={!value.trim()}>Save</button>}
        </div>
      </form>
    </div>
  );
}
