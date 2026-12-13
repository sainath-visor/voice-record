import { askGemini, hasKey } from "@/lib/gemini";
import { blocked, readLimited } from "@/lib/guard";
import { clean, editPrompt, prompt, SCHEMA } from "@/lib/ai-extract";

export async function POST(req: Request) {
  const no = blocked(req);
  if (no) return no;
  if (!hasKey()) return Response.json({ error: "AI key not set" }, { status: 501 });
  const raw = await readLimited(req, 200_000);
  if (!raw) return Response.json({ error: "That request is too large" }, { status: 413 });
  const body = await raw.json().catch(() => null);
  if (typeof body?.transcript !== "string" || !body.transcript.trim() || body.transcript.length > 20000)
    return Response.json({ error: "A transcript of up to 20,000 characters is required" }, { status: 400 });
  const names = Array.isArray(body.names) ? body.names.slice(0, 80).map((n: unknown) => String(n).replace(/\s+/g, " ").slice(0, 60)) : [];
  const subjects = Array.isArray(body.subjects) ? body.subjects.slice(0, 30).map((s: unknown) => String(s).slice(0, 40)) : [];
  try {
    const asked = body.mode === "edit" ? editPrompt(names, body.transcript, body.records) : prompt(body.activity === "ptm" ? "ptm" : "assessment", names, body.transcript, subjects, body.records);
    const text = await askGemini([{ text: asked }], SCHEMA, "fields");
    return Response.json(clean(JSON.parse(text)));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "AI extraction failed" }, { status: 502 });
  }
}
