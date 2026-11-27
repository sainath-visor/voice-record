import { romanise } from "./hindi";

/** Turns dictated or pasted class lists into names. Pauses, commas, lines or "next" separate students. */
export function splitNames(text: string): string[] {
  const names = romanise(text)
    .split(/[\n,;.]+|\b(?:next|then|and|agla|phir)\b/i)
    .map((n) => n.replace(/^\s*(?:roll\s*(?:number|no\.?)?\s*)?\d+\s*[-):.]?\s*/i, "").replace(/[^A-Za-z' ]/g, "").replace(/\s+/g, " ").trim())
    .filter((n) => n.length > 1)
    .map((n) => n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()));
  return [...new Set(names)];
}
