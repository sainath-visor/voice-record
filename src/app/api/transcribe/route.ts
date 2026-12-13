import { askGemini } from "@/lib/gemini";
import { blocked, readLimited } from "@/lib/guard";
import { LANGUAGES } from "@/lib/languages";
import { hasAnySttKey, sttOrder, type SttProvider } from "@/lib/stt";

// ---------------------------------------------------------------------------
// Provider implementations
// ---------------------------------------------------------------------------

const PROMPT =
  "Write down this Indian school teacher's speech in English. The teacher may speak any language or mix them: translate everything that is not English into simple English, sentence by sentence. Do not summarise, add or drop anything. Keep every name as it was said, in Latin letters, and every number in digits. If the teacher corrects themselves, keep both what was first said and the correction. Output only the words. If there is no speech, output nothing.";

/** A spelling hint only. A service must never swap what was said for a listed name. */
const hint = (names: string[]) => (names.length ? ` Students in these classes, for spelling only: ${names.join(", ")}. Write the name that was actually said, even if it is not listed or is only close to a listed one.` : "");

async function transcribeGemini(audio: Blob, language: string, spoken: string[], names: string[]): Promise<string> {
  const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
  return askGemini([
    { inlineData: { mimeType: (audio.type || "audio/webm").split(";")[0], data } },
    { text: `${PROMPT} Preferred language: ${language}.${spoken.length ? ` The teacher may mix: ${spoken.join(", ")}.` : ""}${hint(names)}` },
  ]);
}

async function transcribeDeepgram(audio: Blob, language: string): Promise<string> {
  const key = process.env.DEEPGRAM_API_KEY!;
  // language tag: Deepgram uses BCP-47 (e.g. "hi", "en-IN")
  const url = `https://api.deepgram.com/v1/listen?model=nova-3&language=${encodeURIComponent(language)}&smart_format=true`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Token ${key}`, "Content-Type": audio.type || "audio/webm" },
    body: audio,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Deepgram ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return (json?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "").trim();
}

async function transcribeWhisper(audio: Blob, language: string, _spoken: string[], names: string[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY!;
  // Whisper uses ISO-639-1 two-letter codes; strip region suffix for safety
  const lang = language.split("-")[0];
  const form = new FormData();
  form.append("file", audio, `audio.${(audio.type || "audio/webm").split("/")[1]?.split(";")[0] ?? "webm"}`);
  form.append("model", process.env.OPENAI_WHISPER_MODEL || "whisper-1");
  form.append("language", lang);
  if (names.length) form.append("prompt", names.join(", "));
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Whisper ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return (json?.text ?? "").trim();
}

/** Posts a recording as a form and returns the parsed reply. */
async function upload(name: string, url: string, headers: Record<string, string>, audio: Blob, fields: Record<string, string>) {
  const type = (audio.type || "audio/webm").split(";")[0];
  const form = new FormData();
  form.append("file", new Blob([audio], { type }), `audio.${type.split("/")[1]}`);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await fetch(url, { method: "POST", headers, body: form, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${name} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Sarvam: built for Indian languages. "translit" writes them in Latin letters, which the parser reads.
// This direct call is meant for recordings under 30 seconds; a longer one passes to the next service.
async function transcribeSarvam(audio: Blob, language: string, spoken: string[]): Promise<string> {
  const json = await upload("Sarvam", "https://api.sarvam.ai/speech-to-text", { "api-subscription-key": process.env.SARVAM_API_KEY! }, audio,
    { model: process.env.SARVAM_MODEL || "saaras:v4", mode: "translit", language_code: spoken.length > 1 ? "unknown" : language });
  return (json?.transcript ?? "").trim();
}

async function transcribeElevenLabs(audio: Blob, language: string, spoken: string[]): Promise<string> {
  const json = await upload("ElevenLabs", "https://api.elevenlabs.io/v1/speech-to-text", { "xi-api-key": process.env.ELEVENLABS_API_KEY! }, audio,
    // with several languages picked, the service detects which one is being spoken
    { model_id: process.env.ELEVENLABS_MODEL || "scribe_v2", ...(spoken.length > 1 ? {} : { language_code: language.split("-")[0] }) });
  return (json?.text ?? "").trim();
}

// Any server that speaks the OpenAI transcription format, such as an open model the school hosts itself.
async function transcribeCustom(audio: Blob, language: string): Promise<string> {
  const headers: Record<string, string> = process.env.STT_API_KEY ? { Authorization: `Bearer ${process.env.STT_API_KEY}` } : {};
  const json = await upload("Custom", process.env.STT_URL!, headers, audio, { model: process.env.STT_MODEL || "whisper-1", language: language.split("-")[0] });
  return (json?.text ?? "").trim();
}

const RUN: Record<SttProvider, (audio: Blob, language: string, spoken: string[], names: string[]) => Promise<string>> = {
  gemini: transcribeGemini, sarvam: transcribeSarvam, elevenlabs: transcribeElevenLabs,
  deepgram: transcribeDeepgram, whisper: transcribeWhisper, custom: transcribeCustom,
};

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export async function POST(req: Request) {
  const no = blocked(req);
  if (no) return no;
  if (!hasAnySttKey()) return Response.json({ error: "No STT API key configured" }, { status: 501 });

  // the recording plus room for the form around it
  const raw = await readLimited(req, 15_100_000);
  if (!raw) return Response.json({ error: "A recording under 15 MB is required" }, { status: 413 });
  const form = await raw.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || !audio.size || audio.size > 15_000_000)
    return Response.json({ error: "A recording under 15 MB is required" }, { status: 400 });

  // only a language the app offers, because it becomes part of the prompt
  const asked = String(form!.get("language"));
  const offered = (code: string) => LANGUAGES.some((l) => l.code === code);
  const language = offered(asked) ? asked : "en-IN";
  const spoken = LANGUAGES.filter((l) => String(form!.get("languages")).split(",").includes(l.code)).map((l) => l.label);

  const names = String(form!.get("names") ?? "").split(",").map((n) => n.replace(/[^\p{L}\p{M}' ]/gu, "").trim().slice(0, 40)).filter(Boolean).slice(0, 200);

  // the chosen service first, then any other that is ready, so one outage does not stop the teacher
  for (const name of sttOrder()) {
    try {
      return Response.json({ text: await RUN[name](audio, language, spoken, names) });
    } catch (e) {
      console.error(name, e);
    }
  }
  return Response.json({ error: "STT transcription failed" }, { status: 502 });
}
