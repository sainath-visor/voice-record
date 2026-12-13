// Server only. The key is read from the environment and never sent to the browser.
// Pinned, so the price cannot change under us the way a "latest" alias can.
// Chosen for accuracy on messy classroom notes. The second model is used only if the first cannot answer.
const JOBS = {
  speech: { models: [process.env.GEMINI_MODEL || "gemini-3.8-flash", "gemini-3.5-transcribe"], thinkingLevel: "low" },
  fields: { models: [process.env.GEMINI_EXTRACT_MODEL || "gemini-3.8-flash", "gemini-3.5-flash"], thinkingLevel: "medium" },
};

/** Off unless GEMINI_LIVE is exactly "true", so a key on its own never makes a call. */
export const hasKey = () => process.env.GEMINI_LIVE === "true" && Boolean(process.env.GEMINI_API_KEY);

export async function askGemini(parts: unknown[], schema?: unknown, job: keyof typeof JOBS = "speech"): Promise<string> {
  const { models, thinkingLevel } = JOBS[job];
  if (!hasKey()) throw new Error("Gemini is switched off");
  let failure: unknown;
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          // the transcription model takes no thinking setting
          generationConfig: { temperature: 0, ...(!model.includes("transcribe") && { thinkingConfig: { thinkingLevel } }), ...(schema ? { responseMimeType: "application/json", responseSchema: schema } : {}) },
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const json = await res.json();
      return (json.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
    } catch (e) {
      failure = e;
    }
  }
  throw failure;
}
