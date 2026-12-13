// Stops the AI routes being used to run up the bill. Counts are held in memory, so they are
// per server and reset on restart. Set a spending limit with the AI provider as well.
const calls = new Map<string, number[]>();

export function tooMany(req: Request, max = 30, windowMs = 60_000, now = Date.now()): boolean {
  // the last entry is the one added by the nearest proxy; earlier ones are whatever the caller sent
  const who = req.headers.get("x-forwarded-for")?.split(",").at(-1)!.trim() || "local";
  const recent = (calls.get(who) ?? []).filter((t) => now - t < windowMs);
  if (calls.size > 5000) calls.clear();
  calls.set(who, [...recent, now].slice(-max - 1));
  return recent.length >= max;
}

// Without a proxy the address above can be faked, so everyone together is capped too.
let minute: number[] = [];
let day = { start: 0, used: 0 };

export function overTotal(perMinute = 120, perDay = Number(process.env.AI_DAILY_LIMIT) || 2000, now = Date.now()): boolean {
  minute = minute.filter((t) => now - t < 60_000);
  if (now - day.start >= 86_400_000) day = { start: now, used: 0 };
  if (minute.length >= perMinute || day.used >= perDay) return true;
  minute.push(now);
  day.used++;
  return false;
}
