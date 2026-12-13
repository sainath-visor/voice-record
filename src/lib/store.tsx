"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { seedData } from "./seed";
import { LANGUAGES } from "./languages";
import { upgradeSettings } from "./teacher";
import type { Data, Draft } from "./types";

const KEY = "voca:v1";

interface Store {
  data: Data;
  update: (change: (d: Data) => Data) => void;
  reset: () => void;
  saveFailed: boolean;
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  // storage only exists in the browser, so load after the first render
  useEffect(() => {
    let loaded: Data | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch { /* private window or corrupt data: start from the demo school */ }
    if (loaded?.version === 1) {
      const settings = upgradeSettings(loaded.settings);
      if (!LANGUAGES.some((l) => l.ready && l.code === settings.language)) settings.language = "en-IN";
      // demo used to be on without being asked for, so only a choice made in Settings keeps it on
      settings.demo = Boolean(settings.demoChosen && settings.demo);
      // unfinished notes from earlier versions are kept; ones with an older shape cannot be reopened
      const { draft: single, ...rest } = loaded as Data & { draft?: Draft | null };
      const drafts = [...(rest.drafts ?? []), ...(single && "turns" in single ? [single] : [])]
        .map((d, i) => ({ ...d, id: d.id ?? `draft-old-${i}`, updatedAt: d.updatedAt ?? new Date().toISOString(), demoRound: d.demoRound ?? 1, answers: d.answers ?? [], savedIds: d.savedIds ?? [] }));
      setData({ ...rest, settings, drafts, sessions: rest.sessions ?? [], meetings: rest.meetings.map((m) => ({ ...m, home: m.home ?? [] })) });
    } else setData(seedData());
  }, []);

  useEffect(() => {
    if (!data) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); setSaveFailed(false); } catch { setSaveFailed(true); }
  }, [data]);

  const update = useCallback((change: (d: Data) => Data) => setData((d) => (d ? change(d) : d)), []);
  const reset = useCallback(() => setData(seedData()), []);

  if (!data) return <p className="p-8 text-center text-black/50">Opening Voca…</p>;
  return <Ctx.Provider value={{ data, update, reset, saveFailed }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
