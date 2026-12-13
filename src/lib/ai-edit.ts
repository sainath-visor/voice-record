// Sends a spoken or typed correction to the AI. Returns null if it cannot, so the built-in result is used.
import { draftRoster } from "./nlu/dialog";
import { applyEdit, records } from "./nlu/reconcile";
import type { Data, Draft } from "./types";

export async function aiEdit(before: Draft, base: Draft, said: string, data: Data): Promise<Draft | null> {
  const roster = draftRoster(base, data);
  try {
    const res = await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(65000),
      body: JSON.stringify({ mode: "edit", transcript: said, records: records(before), names: roster.map((s) => s.name), subjects: data.settings.subjects }) });
    return res.ok ? applyEdit(before, base, await res.json(), roster) : null;
  } catch {
    return null;
  }
}
