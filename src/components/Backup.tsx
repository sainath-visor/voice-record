"use client";
import { useState } from "react";
import { marksCsv, readBackup, toBackup } from "@/lib/backup";
import { useStore } from "@/lib/store";

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Backup() {
  const { data, update } = useStore();
  const [status, setStatus] = useState("");
  const today = new Date().toLocaleDateString("en-CA");
  async function restore(file: File | undefined) {
    if (!file) return;
    const read = readBackup(await file.text());
    if (typeof read === "string") return setStatus(read);
    if (!confirm(`Replace everything on this device with this backup (${read.students.length} students, ${read.records.length} marks)?`)) return;
    update(() => read);
    setStatus("Backup restored.");
  }
  return (
    <div className="space-y-2">
      <p>Records live only on this device. Save a copy now and then, so a lost or cleared phone does not lose them.</p>
      <button type="button" className="btn btn-ink w-full" onClick={() => { download(`voca-backup-${today}.json`, "application/json", toBackup(data)); setStatus("Backup saved to your downloads."); }}>Save a backup</button>
      <button type="button" className="btn btn-glass w-full" onClick={() => download(`voca-marks-${today}.csv`, "text/csv;charset=utf-8", "\ufeff" + marksCsv(data))}>Download marks for Excel</button>
      <label className="btn btn-glass w-full cursor-pointer">Restore from a backup
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {status && <p className="note-warn" role="status">{status}</p>}
    </div>
  );
}
