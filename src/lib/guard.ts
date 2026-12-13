// Server only. Checks every AI request passes before any work is done.
import { overTotal, tooMany } from "./limit";

const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** True when a browser says the request came from another website. Scripts send neither header. */
function otherSite(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(origin).host !== host; } catch { return true; }
}

export function blocked(req: Request): Response | null {
  if (otherSite(req)) return refuse("Requests from other websites are not allowed.", 403);
  if (tooMany(req) || overTotal()) return refuse("Too many requests. Wait a minute.", 429);
  return null;
}

/** The body, read only up to `max` bytes. null means it was larger. */
export async function readLimited(req: Request, max: number): Promise<Response | null> {
  if (Number(req.headers.get("content-length")) > max) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (const reader = req.body?.getReader(); reader; ) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), { headers: { "content-type": req.headers.get("content-type") ?? "" } });
}
