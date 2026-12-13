// A parent meeting is a two-way conversation. Who said a line changes where it belongs.
import type { MeetingFields, Turn } from "../types";
import { normalise } from "./index";
import { emptyMeeting } from "./ptm";

const SMALL_TALK = /^(?:(?:good (?:morning|afternoon|evening)|namaste|hello|hi|thank(?:s| you)|welcome|please sit|yes|sure|ok(?:ay)?|ji|haan|of course|that's good|that is good|that's nice|no problem|bye)[\s,.!]*(?:ma'?am|sir|so much|very much|for coming(?: in)?)?[\s,.!]*)+$/i;
export const FOLLOW_UP = /\b(follow[\s-]?up|meet again|next meeting|review (?:again|this|after|in)|check (?:again|back)|(?:let's|we will|we'll) (?:meet|talk|review|speak)|after (?:\d+|two|a) (?:weeks?|months?)|next (?:week|month)|agle (?:hafte|mahine)|phir (?:milenge|baat karenge))\b/i;
export const ACTION = /\b(we will|we'll|i will|i'll|let's|let us|we agree|agreed|we can do that|from today|karenge|karungi|karunga)\b/i;
const CONCERN = /\b(dhyan nahi|padh\w* nahi|worr\w*|concern\w*|problem|issue|difficult\w*|struggl\w*|not (?:studying|sleeping|eating|doing|interested)|too much|screen|mobile|phone|tv|stress\w*|scared|afraid|complain\w*|chinta|pareshan|dikkat)\b/i;
const ADVICE = /\b(i (?:have )?(?:suggest(?:ed)?|would suggest|recommend(?:ed)?|advised?|told|explained)|maine (?:kaha|bataya)|salah|chahiye|please|should|needs? to|try to|it (?:will|would) help|practi[cs]e)\b/i;
// what the teacher says is not going well
const WEAK = /\b(weak\w*|lacks?|forgets?|cannot|can't|unable|did(?: not|n't) do|could(?: not|n't)|not (?:so |very |that )?(?:well|good|strong|confident)|kamzor)\b/i;
const PRAISE = /\b(good at|very good|strong|excellent|great|confident|creative|helpful|enjoys|well[\s-]behaved|participates|did (?:very |really |quite )?well|done well|very well|able to|nicely|strength)\b/i;

const REPORTED = /\b(?:(?:mother|father|mummy|papa|parents?|she|he|they) (?:said|says|told|feels?|mentioned|is worried)|(?:mother|father|mummy|papa|unhone|unhonne)(?: ne)? (?:kaha|bataya))\b/i;

export function parseConversation(turns: Turn[]): MeetingFields {
  const out = emptyMeeting();
  let asked = "";
  for (const turn of turns) {
    // "did well in fractions but not so well in subtraction" is two points
    const sentences = normalise(turn.text).split(/(?<=[.!?])\s+|,?\s+(?=(?:but|lekin|magar)\s)/).filter((x) => !/^\S+(?:\s+\S+){0,6}\s+(?:se|ke saath) (?:baat|meeting) (?:hui|ki)[.!]?$/i.test(x.trim()) && !/^(?:i )?(?:met|spoke (?:with|to)|talked (?:with|to))\b.{0,40}(?:mother|father|parents?)(?: today)?[.!]?$/i.test(x.trim()));
    for (const [index, raw] of sentences.entries()) {
      let line = raw.trim().replace(/^(?:but|lekin|magar)\s+/i, "").replace(/^(?:yes|sure|ok(?:ay)?|ji|haan)[,.]\s+/i, "").replace(/[.!]+$/, "");
      // a short reply such as "About half an hour" only makes sense beside its question
      if (index === 0 && asked && !line.endsWith("?") && !SMALL_TALK.test(line) && line.split(/\s+/).length <= 5) line = `${asked} ${line}`;
      asked = line.endsWith("?") && !/^(?:how are you|shall we)/i.test(line) ? line : "";
      // questions and greetings stay in the transcript only
      if (line.length < 8 || line.endsWith("?") || SMALL_TALK.test(line) || /\b(thank(?:s| you) for (?:coming|your time)|let's talk about)\b/i.test(line)) continue;
      const key: keyof MeetingFields = FOLLOW_UP.test(line) ? "followUps" : ACTION.test(line) ? "actions"
        : turn.speaker === "Parent" || REPORTED.test(line) ? (CONCERN.test(line) ? "concerns" : "home")
        : WEAK.test(line) ? "concerns" : ADVICE.test(line) ? "feedback" : PRAISE.test(line) ? "strengths" : "progress";
      out[key].push(line.charAt(0).toUpperCase() + line.slice(1));
    }
  }
  return out;
}

export const formatTurns = (turns: Turn[]) => turns.map((t) => `${t.speaker}: ${t.text}`).join("\n");
