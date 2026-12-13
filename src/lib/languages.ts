/** The languages a teacher can pick. `code` is what the speech engines expect. */
export const LANGUAGES = [
  { code: "en-IN", label: "English" }, { code: "hi-IN", label: "Hindi" }, { code: "bn-IN", label: "Bengali" },
  { code: "mr-IN", label: "Marathi" }, { code: "te-IN", label: "Telugu" }, { code: "ta-IN", label: "Tamil" },
  { code: "gu-IN", label: "Gujarati" }, { code: "kn-IN", label: "Kannada" }, { code: "ml-IN", label: "Malayalam" },
  { code: "pa-IN", label: "Punjabi" },
];

/**
 * The chosen languages that still exist, and the one the mic listens in when it can take only one:
 * English when picked (it also hears Hinglish), otherwise the first picked.
 */
export function chooseLanguages(picked: string[]): { languages: string[]; language: string } {
  const known = picked.filter((c) => LANGUAGES.some((l) => l.code === c));
  const languages = known.length ? known : ["en-IN"];
  return { languages, language: languages.includes("en-IN") ? "en-IN" : languages[0] };
}
