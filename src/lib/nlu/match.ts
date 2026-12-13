import type { Match, Student } from "../types";

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = new Array<boolean>(a.length).fill(false);
  const bm = new Array<boolean>(b.length).fill(false);
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - range); j < Math.min(b.length, i + range + 1); j++) {
      if (!bm[j] && a[i] === b[j]) { am[i] = bm[j] = true; m++; break; }
    }
  }
  if (!m) return 0;
  let k = 0, t = 0;
  for (let i = 0; i < a.length; i++) {
    if (!am[i]) continue;
    while (!bm[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3;
  let p = 0;
  while (p < 4 && a[p] === b[p] && p < a.length) p++;
  return jaro + p * 0.1 * (1 - jaro);
}

/** Collapses spellings that sound alike in Indian names: Pooja/Puja, Vivek/Wiwek, Siddharth/Sidhart. */
export function soundKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z]/g, "")
    .replace(/ph/g, "f").replace(/w/g, "v").replace(/ee|ea/g, "i").replace(/oo|ou/g, "u")
    .replace(/sh/g, "s").replace(/([tdbgkj])h/g, "$1").replace(/q|ck/g, "k").replace(/z/g, "j")
    .replace(/y$/, "i").replace(/(.)\1+/g, "$1").replace(/(?<=..)h$/, "");
}

export function similarity(a: string, b: string): number {
  const x = a.toLowerCase(), y = b.toLowerCase();
  return Math.max(jaroWinkler(x, y), jaroWinkler(soundKey(x), soundKey(y)) * 0.97);
}

const firstName = (n: string) => n.split(" ")[0];

/** A child referred to by number. Kept as the name until the class is known. */
export const ROLL_NAME = /^roll (?:number |no )?(\d{1,3})$/i;

/** Two names a recogniser could easily write for each other: Aman and Amaan, Ananya and Anaya. */
const alike = (a: string, b: string) => soundKey(a) === soundKey(b) || similarity(a, b) >= 0.95;

/**
 * A student is chosen without asking only when what was said is their name, sounds exactly like it,
 * or is something the teacher has already confirmed for them. Anything merely close is asked.
 */
export function matchName(spoken: string, roster: Student[]): Match {
  const s = spoken.trim().toLowerCase();
  const sure = (id: string): Match => ({ status: "confident", studentId: id, candidates: [id] });
  const ask = (ids: string[]): Match => ({ status: "check", studentId: null, candidates: ids.slice(0, 4) });
  const none = (ids: string[] = []): Match => ({ status: "unknown", studentId: null, candidates: ids });
  const roll = s.match(ROLL_NAME);
  if (roll) {
    const hit = roster.filter((r) => r.rollNo === Number(roll[1]));
    return hit.length === 1 ? sure(hit[0].id) : none();
  }
  if (!s) return none();
  const full = s.includes(" ");
  const called = (r: Student) => (full ? r.name : firstName(r.name)).toLowerCase();

  const exact = roster.filter((r) => r.name.toLowerCase() === s || firstName(r.name).toLowerCase() === s);
  if (exact.length > 1) return ask(exact.map((r) => r.id));
  if (exact.length === 1) {
    if (full) return sure(exact[0].id);
    const twins = roster.filter((r) => r.id !== exact[0].id && alike(firstName(r.name), s));
    return twins.length ? ask([exact[0].id, ...twins.map((r) => r.id)]) : sure(exact[0].id);
  }
  const learnt = roster.filter((r) => r.aliases?.includes(s));
  if (learnt.length === 1) return sure(learnt[0].id);
  const sounds = roster.filter((r) => soundKey(called(r)) === soundKey(s));
  if (sounds.length) return sounds.length === 1 ? sure(sounds[0].id) : ask(sounds.map((r) => r.id));

  const scored = roster.map((r) => ({ id: r.id, score: similarity(s, called(r)) })).sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  if (best >= 0.82) return ask(scored.filter((c) => c.score >= 0.8 && best - c.score < 0.1).map((c) => c.id));
  // not on this list, but the teacher may still recognise one of these
  return none(scored.filter((c) => c.score >= 0.7).slice(0, 3).map((c) => c.id));
}
