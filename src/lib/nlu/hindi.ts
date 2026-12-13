// Chrome's hi-IN recogniser returns Devanagari. We map classroom vocabulary to the
// Hinglish forms the parser knows, then transliterate what is left (mostly names).
const VOCAB: [string, string][] = [
  ["सामाजिक विज्ञान", "social science"], ["यूनिट टेस्ट", "unit test"], ["क्लास टेस्ट", "class test"],
  ["में से", "mein se"], ["गैरहाज़िर", "absent"], ["गैरहाजिर", "absent"], ["अनुपस्थित", "absent"],
  ["गणित", "maths"], ["मैथ्स", "maths"], ["विज्ञान", "science"], ["साइंस", "science"], ["अंग्रेज़ी", "english"],
  ["अंग्रेजी", "english"], ["इंग्लिश", "english"], ["हिंदी", "hindi"], ["हिन्दी", "hindi"],
  ["कक्षा", "class"], ["क्लास", "class"], ["सेक्शन", "section"], ["वर्ग", "section"], ["टेस्ट", "test"], ["यूनिट", "unit"],
  ["परीक्षा", "exam"], ["अभिभावक", "parent"], ["पेरेंट्स", "parents"], ["माता", "mother"], ["पिता", "father"],
  ["मम्मी", "mother"], ["पापा", "father"], ["मीटिंग", "meeting"], ["बात", "baat"],
  ["बीजगणित", "algebra"], ["ज्यामिति", "geometry"], ["रेखागणित", "geometry"], ["भिन्न", "fractions"], ["व्याकरण", "grammar"],
  ["अच्छा", "accha"], ["अच्छी", "acchi"], ["अच्छे", "acche"], ["बढ़िया", "badhiya"], ["शानदार", "shandaar"], ["मज़बूत", "mazboot"], ["मजबूत", "mazboot"],
  ["कमज़ोर", "kamzor"], ["कमजोर", "kamzor"], ["सुधार", "sudhar"], ["अभ्यास", "practice"], ["ध्यान", "dhyan"], ["मेहनत", "mehnat"],
  ["लेकिन", "lekin"], ["मगर", "magar"], ["और", "aur"], ["नंबर", "marks"], ["अंक", "marks"],
  ["आए", "aaye"], ["आये", "aaye"], ["मिले", "mile"], ["है", "hai"], ["हैं", "hain"], ["में", "mein"],
  ["आज", "aaj"], ["नहीं", "nahin"], ["आई", "aayi"], ["आया", "aaya"], ["सब", "sab"], ["उपस्थित", "present"], ["सिर्फ़", "sirf"], ["सिर्फ", "sirf"],
  ["के", "ke"], ["को", "ko"], ["ने", "ne"], ["की", "ki"], ["का", "ka"],
];

const VOWELS: Record<string, string> = { "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऋ": "ri", "ऑ": "o" };
const MATRAS: Record<string, string> = { "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॉ": "o" };
const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
};

export function transliterate(word: string): string {
  const chars = [...word.normalize("NFD").replace(/़/g, "")];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const next = chars[i + 1];
      // inherent "a", dropped before a vowel sign, a virama, or at the end of a word
      if (next && !MATRAS[next] && next !== "्" && /[ऀ-ॿ]/.test(next)) out += "a";
    } else out += VOWELS[c] ?? MATRAS[c] ?? (c === "ं" || c === "ँ" ? "n" : c === "्" || c === "ः" ? "" : c);
  }
  return out;
}

export function romanise(text: string): string {
  if (!/[ऀ-ॿ]/.test(text)) return text;
  let t = text.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))).replace(/।/g, ".");
  for (const [hi, en] of VOCAB) {
    t = t.replace(new RegExp(`(?<![\\u0900-\\u097F])${hi}(?![\\u0900-\\u097F])`, "g"), en);
  }
  // section letters are read as letters: "class 8 ए" is section A, not E
  const letters: Record<string, string> = { "ए": "A", "बी": "B", "सी": "C", "डी": "D" };
  t = t.replace(/((?:class\s*\d{1,2}|section)[\s-]*)(ए|बी|सी|डी)(?![\u0900-\u097F])/g, (_m, before: string, l: string) => before + letters[l]);
  return t.replace(/[ऀ-ॿ]+/g, (w) => {
    const r = transliterate(w);
    return r.charAt(0).toUpperCase() + r.slice(1);
  });
}
