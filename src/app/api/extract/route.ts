import { askGemini, hasKey } from "@/lib/gemini";
import { tooMany } from "@/lib/limit";
import { clean, prompt, SCHEMA } from "@/lib/ai-extract";

export async function POST(req: Request) {
  if (tooMany(req)) return Response.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  if (!hasKey()) return Response.json({ error: "AI key not set" }, { status: 501 });
  const body = await req.json().catch(() => null);
  if (typeof body?.transcript !== "string" || !body.transcript.trim() || body.transcript.length > 20000)
    return Response.json({ error: "A transcript of up to 20,000 characters is required" }, { status: 400 });
  const names = Array.isArray(body.names) ? body.names.slice(0, 80).map(String) : [];
  const subjects = Array.isArray(body.subjects) ? body.subjects.slice(0, 30).map((s: unknown) => String(s).slice(0, 40)) : [];
  try {
    const text = await askGemini([{ text: prompt(body.activity, names, body.transcript, subjects) }], SCHEMA);
    return Response.json(clean(JSON.parse(text)));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "AI extraction failed" }, { status: 502 });
  }
}
