// Server only — never import this from client components.
import { hasKey } from "@/lib/gemini";

/** Which STT provider is active. Resolved from env at runtime. */
export type SttProvider = "gemini" | "deepgram" | "whisper";

export function sttProvider(): SttProvider {
  const p = (process.env.STT_PROVIDER ?? "").toLowerCase();
  if (p === "deepgram") return "deepgram";
  if (p === "whisper") return "whisper";
  return "gemini";
}

/** True when at least one API key is configured for the active provider. */
export function hasAnySttKey(): boolean {
  const p = sttProvider();
  if (p === "deepgram") return Boolean(process.env.DEEPGRAM_API_KEY);
  if (p === "whisper") return Boolean(process.env.OPENAI_API_KEY);
  return hasKey(); // gemini
}
