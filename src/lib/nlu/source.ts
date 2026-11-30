// Links a summary card back to the words it came from.
import type { Student, Turn } from "../types";
import { normalise } from "./index";
import { findSegments } from "./segment";

/** The transcript sentence by sentence, marking those that are about one student. */
export function sentencesAbout(transcript: string, name: string, roster: Student[]): { text: string; hit: boolean }[] {
  let about = "";
  const wanted = name.split(" ")[0].toLowerCase();
  return transcript.split(/(?<=[.!?।])\s+/).filter(Boolean).map((text) => {
    const found = findSegments(normalise(text), roster).segments;
    if (found.length) about = found[found.length - 1].spokenName.split(" ")[0].toLowerCase();
    return { text, hit: about === wanted || found.some((s) => s.spokenName.split(" ")[0].toLowerCase() === wanted) };
  });
}

const plain = (s: string) => normalise(s).toLowerCase().replace(/[^a-z0-9 ]/g, "");

/** Which turns of a meeting these summary lines came from. */
export function turnsBehind(turns: Turn[], lines: string[]): number[] {
  return turns.flatMap((t, i) => (lines.some((l) => plain(l).length > 5 && plain(t.text).includes(plain(l).slice(-24))) ? [i] : []));
}
