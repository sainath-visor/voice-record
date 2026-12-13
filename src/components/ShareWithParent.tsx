"use client";
import { useState } from "react";
import { parentUpdate } from "@/lib/parent-update";
import { useStore } from "@/lib/store";
import type { Student } from "@/lib/types";
import { Icon } from "./Icon";

/** Prototype: shows what the school would send to the parent's mobile. No message leaves. */
export function ShareWithParent({ student }: { student: Student }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"ready" | "sending" | "done" | "failed">("ready");
  const message = parentUpdate(data, student);

  async function send() {
    setState("sending");
    try {
      const res = await fetch("/api/parent-update", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId: student.id, message }) });
      setState(res.ok ? "done" : "failed");
    } catch { setState("failed"); }
  }

  return (
    <>
      <button type="button" className="btn btn-ink w-full" onClick={() => { setState("ready"); setOpen(true); }}>Share with parent <Icon name="arrow" className="h-4 w-4" /></button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}
            className="arrive mx-auto max-h-[88vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-cream p-4 pb-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="h2" id="share-title">Share with parent</h2>
              <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70" onClick={() => setOpen(false)} aria-label="Close"><Icon name="close" className="h-4 w-4" /></button>
            </div>
            <p className="rounded-2xl border border-dashed border-black/25 px-3 py-2 text-xs text-black/65">Prototype. No message is sent. In the product, the school sends it to the number on its records.</p>
            {message ? (
              <>
                <p className="text-sm"><span className="text-black/55">To </span><b>Parent of {student.name}</b><span className="block text-xs text-black/55">Mobile on school records: +91 ••••• •••{String(student.rollNo).padStart(2, "0")} (sample)</span></p>
                <p className="item whitespace-pre-line p-3 text-sm">{message}</p>
                {state === "done"
                  ? <p className="rounded-2xl bg-lime/50 px-3 py-2 text-sm" role="status">This is where the school would send the update. Nothing was sent.</p>
                  : <button type="button" className="btn btn-ink w-full" disabled={state === "sending"} onClick={send}>{state === "sending" ? "Sending…" : "Send update"}</button>}
                {state === "failed" && <p className="note-warn" role="alert">Could not reach the school system. Please try again.</p>}
              </>
            ) : <p className="text-sm">There are no marks or feedback to share yet.</p>}
          </div>
        </div>
      )}
    </>
  );
}
