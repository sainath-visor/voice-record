import { askGemini, hasKey } from "@/lib/gemini";

export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: "AI key not set" }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || !audio.size || audio.size > 15_000_000)
    return Response.json({ error: "A recording under 15 MB is required" }, { status: 400 });
  try {
    const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
    const text = await askGemini([
      { inlineData: { mimeType: (audio.type || "audio/webm").split(";")[0], data } },
      { text: `Transcribe this Indian school teacher's speech exactly, in Latin script (write Hindi as Hinglish). Preferred language: ${String(form!.get("language"))}. Output only the words spoken. If there is no speech, output nothing.` },
    ]);
    return Response.json({ text });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "AI transcription failed" }, { status: 502 });
  }
}
