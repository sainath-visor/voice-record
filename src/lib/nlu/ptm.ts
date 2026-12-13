import type { MeetingFields } from "../types";

export const emptyMeeting = (): MeetingFields => ({ home: [], progress: [], strengths: [], concerns: [], feedback: [], actions: [], followUps: [] });

export const MEETING_LABELS: Record<keyof MeetingFields, string> = {
  progress: "Student progress", strengths: "Strengths", concerns: "Concerns raised", home: "What the parent shared",
  feedback: "Teacher feedback", actions: "Agreed actions", followUps: "Follow-ups",
};

// Order matters: the most specific intent is tested first.
const RULES: [keyof MeetingFields, RegExp][] = [
  ["followUps", /\b(follow[\s-]?up|meet again|next meeting|review (?:again|after|in)|check (?:again|back)|will call|after (?:\d+|two|a) (?:weeks?|months?)|next (?:week|month)|agle (?:hafte|mahine)|phir (?:milenge|baat karenge))\b/i],
  ["actions", /\b(agreed|we decided|decided to|will (?:ensure|make sure|practi[cs]e|spend|monitor|help|give|send|check|sit|share|limit|attend)|plan is|tay (?:kiya|hua)|karenge|karengi)\b/i],
  ["concerns", /\b(concern\w*|worried|worry|complain\w*|problem|issue|(?:mother|father|parents?|mummy|papa|they|she|he) (?:said|mentioned|feels?|told me|ne (?:kaha|bataya))|unhone (?:kaha|bataya)|dhyan nahi|padh\w* nahi|chinta|pareshan|shikayat|screen time|mobile|tension|weak\w*|struggl\w*|lacks?|forgets?|cannot|can't|unable|difficulty|did(?: not|n't) do|could(?: not|n't)|not (?:so |very |that )?(?:well|good|strong|confident)|kamzor|dikkat)\b/i],
  ["feedback", /\b(i (?:have )?(?:told|said|suggest(?:ed)?|advised?|explained|recommend(?:ed)?|shared|informed)|suggest\w*|advis\w*|recommend\w*|should|needs? to|maine (?:kaha|bataya)|salah)\b/i],
  ["strengths", /\b(good at|strong|excellent|great|talented|confident|creative|enjoys|did (?:very |really |quite )?well|done well|very well|able to|nicely|strength|accha|achha|acchi|badhiya)\b/i],
];

export function parseMeeting(text: string): MeetingFields {
  const out = emptyMeeting();
  const sentences = text.split(/(?<!\d)[.!?]+(?!\d)|\n|\b(?=(?:but|lekin|magar)\s)|\b(?=(?:i (?:told|suggested|advised|explained)|we (?:agreed|decided|will)|(?:his|her) (?:mother|father) (?:said|is|was|mentioned)|follow[\s-]?up)\b)/i);
  for (const raw of sentences) {
    const s = (raw ?? "").trim().replace(/^(and|also|but|lekin|magar)\s+/i, "").replace(/[,\s]+(and|but)?$/i, "");
    // the opening line only says that a meeting happened
    if (s.length < 8 || (/\b(met|meeting|ptm|spoke (?:with|to)|talked (?:with|to))\b/i.test(s) && s.split(/\s+/).length < 12)) continue;
    const key = RULES.find(([, re]) => re.test(s))?.[0] ?? "progress";
    out[key].push(s.charAt(0).toUpperCase() + s.slice(1));
  }
  return out;
}
