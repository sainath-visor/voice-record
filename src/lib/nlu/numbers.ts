const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// Romanised and Devanagari Hindi numbers. Words that are also common English or
// Hinglish words (do, so, no, sat, das, che, saath) are deliberately left out in Latin script.
const HINDI: Record<string, number> = {
  teen: 3, chaar: 4, paanch: 5, panch: 5, saat: 7, aath: 8, nau: 9, gyarah: 11, barah: 12, terah: 13, chaudah: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18, athara: 18, attharah: 18, attharaah: 18, atthaara: 18, atharaah: 18, pandra: 15, pandrahh: 15, baees: 22, bayees: 22, unees: 19, solaah: 16, satara: 17, sattrah: 17, pandraa: 15, ikkees: 21, chaubees: 24, unnis: 19, bees: 20, ikkis: 21, bais: 22, baais: 22,
  teis: 23, chaubis: 24, pachis: 25, pachees: 25, pacchis: 25, chabbis: 26, sattais: 27, athais: 28, untis: 29, tees: 30,
  chalis: 40, pachas: 50,
};
const SHORT: Record<string, number> = { ek: 1, do: 2, char: 4, che: 6, chhe: 6, sat: 7, das: 10, saath: 60, so: 100 };
const DEVANAGARI = "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस".split(" ");

export function wordsToDigits(text: string): string {
  // the Hindi full stop sits inside the Devanagari block, so it must go before words are matched
  let t = text.replace(/[।॥]/g, ".");
  // "hata do" and "kar do" are not the number two
  t = t.replace(/हटा\s*दो/g, "hata do").replace(/कर\s*दो/g, "kar do").replace(/माफ़?\s*(?:कीजिए|कीजिये|करना|करो)/g, "sorry");
  DEVANAGARI.forEach((w, i) => {
    t = t.replace(new RegExp(`(?<![\\u0900-\\u097F])${w}(?![\\u0900-\\u097F])`, "g"), String(i + 1));
  });
  const tens = Object.keys(TENS).join("|");
  t = t.replace(new RegExp(`\\b(${tens})(?:[\\s-]+(${UNITS.slice(1, 10).join("|")}))?\\b`, "gi"),
    (_m, a: string, b?: string) => String(TENS[a.toLowerCase()] + (b ? UNITS.indexOf(b.toLowerCase()) : 0)));
  // "one of the best" must stay words
  t = t.replace(new RegExp(`\\b(${UNITS.join("|")})\\b(?!\\s+of\\s+(?:the|his|her|my|our)\\b)`, "gi"),
    (m) => String(UNITS.indexOf(m.toLowerCase())));
  t = t.replace(/\b(a |one )?hundred\b/gi, "100");
  t = t.replace(new RegExp(`\\b(${Object.keys(HINDI).join("|")})\\b`, "gi"), (m) => String(HINDI[m.toLowerCase()]));
  // these are also everyday words or a surname (Das), so they count only between "ko" and "mile"
  t = t.replace(/\b(ko|ne|ke)(\s+)(do|das|sat|che|chhe|so|saath|ek|char)(?=\s+(?:mile|mila|aaye|aaya|number|marks?)\b)/gi,
    (_m, before: string, gap: string, word: string) => `${before}${gap}${SHORT[word.toLowerCase()]}`);
  return t.replace(/(\d+)\s+and\s+a\s+half\b/gi, "$1.5").replace(/(\d+)\s+point\s+(\d)\b/gi, "$1.$2");
}
