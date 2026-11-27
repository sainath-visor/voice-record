import { askGemini, hasKey } from "@/lib/gemini";
import { clean, prompt, SCHEMA } from "@/lib/ai-extract";

export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: "AI key not set" }, { status: 501 });
  const body = await req.json().catch(() => null);
  if (typeof body?.transcript !== "string" || !body.transcript.trim() || body.transcript.length > 20000)
    return Response.json({ error: "A transcript of up to 20,000 characters is required" }, { status: 400 });
  const names = Array.isArray(body.names) ? body.names.slice(0, 80).map(String) : [];
  try {
    const text = await askGemini([{ text: prompt(body.activity, names, body.transcript) }], SCHEMA);
    return Response.json(clean(JSON.parse(text)));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "AI extraction failed" }, { status: 502 });
  }
}
