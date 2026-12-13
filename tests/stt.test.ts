import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/transcribe/route";

const send = (languages = "en-IN") => {
  const form = new FormData();
  form.append("audio", new Blob(["x"], { type: "audio/webm;codecs=opus" }));
  form.append("language", "en-IN");
  form.append("languages", languages);
  return POST(new Request("http://localhost/api/transcribe", { method: "POST", body: form }));
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("speech services", () => {
  it.each([
    ["sarvam", "SARVAM_API_KEY", "api.sarvam.ai", { transcript: "Rahul got 18" }, "model", "saaras:v4"],
    ["elevenlabs", "ELEVENLABS_API_KEY", "api.elevenlabs.io", { text: "Rahul got 18" }, "model_id", "scribe_v2"],
    ["custom", "STT_URL", "school.test", { text: "Rahul got 18" }, "model", "whisper-1"],
  ])("sends a recording to %s", async (provider, env, host, body, field, value) => {
    vi.stubEnv("STT_PROVIDER", provider);
    vi.stubEnv(env, provider === "custom" ? "http://school.test/v1/audio/transcriptions" : "test-key");
    const calls = vi.fn(async (_url: string, _init: RequestInit) => reply(body));
    vi.stubGlobal("fetch", calls);
    expect(await (await send()).json()).toEqual({ text: "Rahul got 18" });
    const [url, init] = calls.mock.calls[0];
    expect(new URL(url).host).toBe(host);
    expect((init.body as FormData).get(field)).toBe(value);
  });

  it("moves to the next service when one fails", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("sarvam") ? reply({}, 400) : reply({ text: "ok" }))));
    expect(await (await send()).json()).toEqual({ text: "ok" });
  });
});
