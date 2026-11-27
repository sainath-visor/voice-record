"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { seedData } from "./seed";
import type { Data, Role } from "./types";

const KEY = "voicerecord:v1";

interface Store {
  data: Data;
  update: (change: (d: Data) => Data) => void;
  reset: () => void;
  role: Role;
  setRole: (r: Role) => void;
  saveFailed: boolean;
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [role, setRoleState] = useState<Role>("teacher");
  const [saveFailed, setSaveFailed] = useState(false);

  // storage only exists in the browser, so load after the first render
  useEffect(() => {
    let loaded: Data | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) loaded = JSON.parse(raw);
      const r = localStorage.getItem(`${KEY}:role`) as Role | null;
      if (r) setRoleState(r);
    } catch { /* private window or corrupt data: start from the demo school */ }
    setData(loaded?.version === 1 ? loaded : seedData());
  }, []);

  useEffect(() => {
    if (!data) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); setSaveFailed(false); } catch { setSaveFailed(true); }
  }, [data]);

  const update = useCallback((change: (d: Data) => Data) => setData((d) => (d ? change(d) : d)), []);
  const reset = useCallback(() => setData(seedData()), []);
  const setRole = useCallback((r: Role) => {
    setRoleState(r);
    try { localStorage.setItem(`${KEY}:role`, r); } catch { /* optional */ }
  }, []);

  if (!data) return <p className="p-8 text-center text-slate-500">Loading your school…</p>;
  return <Ctx.Provider value={{ data, update, reset, role, setRole, saveFailed }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
