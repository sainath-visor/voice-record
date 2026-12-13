"use client";
import { useEffect, useState } from "react";

export interface ServerStatus { ai: boolean; extract: boolean; sttProvider: string }

/** What the server has switched on. Whoever runs the server decides this; there is no choice in the app. */
export function useServerAI() {
  const [server, setServer] = useState<ServerStatus | null>(null);
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then(setServer).catch(() => {}); }, []);
  return { ai: Boolean(server?.ai), extract: Boolean(server?.extract) };
}
