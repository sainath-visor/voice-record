// Server only — never import this from client components.
import { hasKey } from "@/lib/gemini";

const PROVIDERS = ["gemini", "sarvam", "elevenlabs", "deepgram", "whisper", "custom"] as const;
export type SttProvider = (typeof PROVIDERS)[number];

export function sttProvider(): SttProvider {
  const p = (process.env.STT_PROVIDER ?? "").toLowerCase();
  return PROVIDERS.find((x) => x === p) ?? "gemini";
}

/** A service is ready once its key (or, for your own server, its address) is set. */
export const sttReady = (p: SttProvider): boolean => ({
  gemini: hasKey(),
  sarvam: Boolean(process.env.SARVAM_API_KEY),
  elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
  deepgram: Boolean(process.env.DEEPGRAM_API_KEY),
  whisper: Boolean(process.env.OPENAI_API_KEY),
  custom: Boolean(process.env.STT_URL),
})[p];

/** The chosen service first, then any other that is ready. */
export const sttOrder = (): SttProvider[] =>
  PROVIDERS.filter(sttReady).sort((x, y) => Number(y === sttProvider()) - Number(x === sttProvider()));

/** True when the chosen service can be used. */
export const hasAnySttKey = () => sttReady(sttProvider());
