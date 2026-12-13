"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

export interface ServerStatus { ai: boolean; extract: boolean; sttProvider: string }

/**
 * What the server can do, narrowed by the teacher's choice in Settings.
 * With the built-in voice chosen, no audio or words are sent to the server.
 */
export function useServerAI() {
  const chosen = useStore().data.settings.voice !== "builtin";
  const [server, setServer] = useState<ServerStatus | null>(null);
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then(setServer).catch(() => {}); }, []);
  return { server, ai: chosen && Boolean(server?.ai), extract: chosen && Boolean(server?.extract) };
}
