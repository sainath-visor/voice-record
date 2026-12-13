// Gemini is stubbed: these tests cover our request handling, not the live model.
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/extract/route";
import { POST as transcribe } from "@/app/api/transcribe/route";

const reply = (text: string, status = 200) => vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status }));
const call = (body: unknown) => extract(new Request("http://x/api/extract", { method: "POST", body: JSON.stringify(body) }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("AI routes", () => {
  it("say 'key not set' without a key and make no outside call", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const spy = reply("{}");
    vi.stubGlobal("fetch", spy);
    expect((await call({ transcript: "hi" })).status).toBe(501);
    expect(spy).not.toHaveBeenCalled();
  });
  it("keep only well-formed fields from the model", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    const spy = reply(JSON.stringify({ context: { className: "8", section: "", maxMarks: 25 }, students: [{ spokenName: "Rahul", marks: "18", strengths: ["algebra", 4] }, { marks: 3 }] }));
    vi.stubGlobal("fetch", spy);
    const out = await (await call({ transcript: "Rahul 18", activity: "assessment", names: ["Rahul Sharma"] })).json();
    expect(out.context).toEqual({ className: "8", maxMarks: 25 });
    expect(out.heard).toHaveLength(1);
    expect(out.heard[0]).toMatchObject({ spokenName: "Rahul", marks: null, strengths: ["algebra"], improvements: [] });
    expect(spy.mock.calls[0][0]).not.toContain("test-key");
  });
  it("report failure so the client can fall back to the built-in parser", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    vi.stubGlobal("fetch", reply("", 429));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await call({ transcript: "Rahul 18" })).status).toBe(502);
  });
  it("transcribe uploaded audio", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    vi.stubGlobal("fetch", reply("Rahul got 18"));
    const body = new FormData();
    body.append("audio", new Blob(["abc"], { type: "audio/webm;codecs=opus" }));
    body.append("language", "en-IN");
    const res = await transcribe(new Request("http://x/api/transcribe", { method: "POST", body }));
    expect(await res.json()).toEqual({ text: "Rahul got 18" });
  });
});

describe("cost settings", () => {
  it("writes down speech on the pinned model with minimal thinking", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    const spy = reply("Rahul got 18");
    vi.stubGlobal("fetch", spy);
    const { askGemini } = await import("@/lib/gemini");
    await askGemini([{ text: "hi" }]);
    expect(spy.mock.calls[0][0]).toContain("/models/gemini-3.5-flash-lite:generateContent");
    expect(JSON.parse(spy.mock.calls[0][1].body as string).generationConfig.thinkingConfig).toEqual({ thinkingLevel: "minimal" });
  });
  it("reads fields on the cheaper text model with low thinking", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    const spy = reply("{}");
    vi.stubGlobal("fetch", spy);
    await call({ transcript: "Rahul 18" });
    expect(spy.mock.calls[0][0]).toContain("/models/gemini-3.1-flash-lite:generateContent");
    expect(JSON.parse(spy.mock.calls[0][1].body as string).generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
  });
});

describe("request checks", () => {
  const post = (headers: Record<string, string>, body = "{}") => extract(new Request("http://x/api/extract", { method: "POST", headers, body }));
  it("refuse another website", async () => {
    expect((await post({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post({ origin: "https://evil.example", host: "x" })).status).toBe(403);
  });
  it("refuse a body that is too large", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "true");
    expect((await post({}, "a".repeat(200_001))).status).toBe(413);
  });
});

describe("Gemini lock", () => {
  it("makes no call with a key unless switched on", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_LIVE", "");
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const { askGemini, hasKey } = await import("@/lib/gemini");
    expect(hasKey()).toBe(false);
    await expect(askGemini([{ text: "hi" }])).rejects.toThrow("switched off");
    expect(spy).not.toHaveBeenCalled();
  });
});
