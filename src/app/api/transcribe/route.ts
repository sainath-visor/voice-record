import { askGemini } from "@/lib/gemini";
import { hasAnySttKey, sttProvider } from "@/lib/stt";

// ---------------------------------------------------------------------------
// Provider implementations
// ---------------------------------------------------------------------------

const PROMPT =
  "Transcribe this Indian school teacher's speech exactly, in Latin script (write Hindi as Hinglish). Output only the words spoken. If there is no speech, output nothing.";

async function transcribeGemini(audio: Blob, language: string): Promise<string> {
  const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
  return askGemini([
    { inlineData: { mimeType: (audio.type || "audio/webm").split(";")[0], data } },
    { text: `${PROMPT} Preferred language: ${language}.` },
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

async function transcribeWhisper(audio: Blob, language: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY!;
  // Whisper uses ISO-639-1 two-letter codes; strip region suffix for safety
  const lang = language.split("-")[0];
  const form = new FormData();
  form.append("file", audio, `audio.${(audio.type || "audio/webm").split("/")[1]?.split(";")[0] ?? "webm"}`);
  form.append("model", process.env.OPENAI_WHISPER_MODEL || "whisper-1");
  form.append("language", lang);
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

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export async function POST(req: Request) {
  if (!hasAnySttKey()) return Response.json({ error: "No STT API key configured" }, { status: 501 });

  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || !audio.size || audio.size > 15_000_000)
    return Response.json({ error: "A recording under 15 MB is required" }, { status: 400 });

  const language = String(form!.get("language") || "en-IN");

  try {
    const p = sttProvider();
    const text =
      p === "deepgram" ? await transcribeDeepgram(audio, language) :
      p === "whisper"  ? await transcribeWhisper(audio, language)  :
                         await transcribeGemini(audio, language);
    return Response.json({ text });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "STT transcription failed" }, { status: 502 });
  }
}
