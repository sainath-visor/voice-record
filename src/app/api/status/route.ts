import { hasAnySttKey, sttProvider } from "@/lib/stt";
export const dynamic = "force-dynamic";
export const GET = () =>
  Response.json({ ai: hasAnySttKey(), sttProvider: hasAnySttKey() ? sttProvider() : "browser" });
