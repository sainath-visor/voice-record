import { hasKey } from "@/lib/gemini";
import { hasAnySttKey, sttProvider } from "@/lib/stt";
export const dynamic = "force-dynamic";
// "ai" is server transcription, "extract" is Gemini reading the fields. They need different keys.
export const GET = () =>
  Response.json({ ai: hasAnySttKey(), extract: hasKey(), sttProvider: hasAnySttKey() ? sttProvider() : "browser" });
