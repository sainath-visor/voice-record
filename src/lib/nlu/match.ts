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

export function matchName(spoken: string, roster: Student[]): Match {
  const s = spoken.trim().toLowerCase();
  const roll = s.match(ROLL_NAME);
  if (roll) {
    const hit = roster.filter((r) => r.rollNo === Number(roll[1]));
    return hit.length === 1 ? { status: "confident", studentId: hit[0].id, candidates: [hit[0].id] } : { status: "unknown", studentId: null, candidates: [] };
  }
  const exact = roster.filter((r) => r.name.toLowerCase() === s || firstName(r.name).toLowerCase() === s);
  if (exact.length === 1) return { status: "confident", studentId: exact[0].id, candidates: [exact[0].id] };
  if (exact.length > 1) return { status: "check", studentId: null, candidates: exact.map((r) => r.id) };

  const full = s.includes(" ");
  const scored = roster
    .map((r) => ({ id: r.id, score: similarity(s, full ? r.name : firstName(r.name)) }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (!best || best.score < 0.82) return { status: "unknown", studentId: null, candidates: [] };
  const close = scored.filter((c) => c.score >= 0.8 && best.score - c.score < 0.06).slice(0, 4);
  if (best.score >= 0.93 && (!second || best.score - second.score >= 0.06))
    return { status: "confident", studentId: best.id, candidates: [best.id] };
  // A likely but inexact match is pre-selected for the teacher to verify. Near-ties are not.
  return { status: "check", studentId: close.length === 1 ? best.id : null, candidates: close.map((c) => c.id) };
}
