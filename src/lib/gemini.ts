// Server only. The key is read from the environment and never sent to the browser.
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

/** Off unless GEMINI_LIVE is exactly "true", so a key on its own never makes a call. */
export const hasKey = () => process.env.GEMINI_LIVE === "true" && Boolean(process.env.GEMINI_API_KEY);

export async function askGemini(parts: unknown[], schema?: unknown): Promise<string> {
  if (!hasKey()) throw new Error("Gemini is switched off");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0, ...(schema ? { responseMimeType: "application/json", responseSchema: schema } : {}) },
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  return (json.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
}
