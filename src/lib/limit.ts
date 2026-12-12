// Stops one caller running up the bill. Held in memory, so it is per server and resets on restart.
const calls = new Map<string, number[]>();

export function tooMany(req: Request, max = 30, windowMs = 60_000, now = Date.now()): boolean {
  const who = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const recent = (calls.get(who) ?? []).filter((t) => now - t < windowMs);
  if (calls.size > 5000) calls.clear();
  calls.set(who, [...recent, now].slice(-max - 1));
  return recent.length >= max;
}
