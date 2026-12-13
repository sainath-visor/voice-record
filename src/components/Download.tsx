"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { marksCsv } from "@/lib/export";
import { useStore } from "@/lib/store";
import { Icon } from "./Icon";

/** Every saved mark in one file that opens in Excel, then a plain confirmation. */
export function Download() {
  const { data } = useStore();
  const [done, setDone] = useState(false);
  function save() {
    const name = `voca-records-${new Date().toLocaleDateString("en-CA")}.csv`;
    // the leading mark tells Excel the file is UTF-8, so Hindi words read correctly
    const url = URL.createObjectURL(new Blob(["﻿" + marksCsv(data)], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDone(true);
  }
  return (
    <>
      <button type="button" className="btn btn-ink w-full" onClick={save}>Download as Excel</button>
      {/* drawn on the page itself: the frosted settings card would otherwise trap it */}
      {done && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-6" onClick={() => setDone(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="downloaded" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setDone(false)}
            className="arrive w-full max-w-xs space-y-3 rounded-3xl bg-cream p-6 text-center shadow-2xl">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-lime"><Icon name="check" className="h-7 w-7" /></span>
            <h2 className="h2" id="downloaded">Download complete</h2>
            <p className="text-sm">The data has been saved locally to your device.</p>
            <button type="button" className="btn btn-ink w-full" autoFocus onClick={() => setDone(false)}>Done</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
