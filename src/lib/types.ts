
export type ActivityId = "assessment" | "ptm";

export interface Student { id: string; name: string; className: string; section: string; rollNo: number;
  /** other ways the mic has written this name, learnt from the teacher's own taps */
  aliases?: string[] }
export interface Assessment { id: string; className: string; section: string; subject: string; title: string; maxMarks: number; date: string }
export interface AssessmentRecord {
  id: string; assessmentId: string; studentId: string; marks: number | null; absent: boolean;
  strengths: string[]; improvements: string[]; observations: string[];
  /** what the teacher said should be done next. Absent on older records. */
  steps?: string[];
}
export interface MeetingFields {
  home: string[]; progress: string[]; strengths: string[]; concerns: string[]; feedback: string[]; actions: string[]; followUps: string[];
}
export interface Meeting extends MeetingFields { id: string; studentId: string; date: string }

export interface Context { className?: string; section?: string; subject?: string; title?: string; maxMarks?: number;
  /** when the test was held, if not today */
  date?: string;
  /** the class was not said; it was worked out from who was named */
  classFromNames?: boolean;
  /** where the total came from: the usual total for this kind of test, or the teacher */
  maxFrom?: "usual" | "said";
  /** the teacher has answered "your number or the usual one?" */
  maxChecked?: boolean }

/** What the teacher ended up saving, kept so that later suggestions are better. */
export interface Choice { slot: "class" | "subject" | "maxMarks"; value: string; date: string; subject?: string; testType?: string; suggested?: string }

/** What a parser (rules or AI) hears. It never decides which student record a name belongs to. */
export interface HeardStudent {
  spokenName: string; marks: number | null; maxMarks: number | null; absent: boolean;
  strengths: string[]; improvements: string[]; observations: string[]; notes: string[];
  /** how to improve, when the teacher said it */
  steps?: string[];
  /** why the teacher must look at this before it can be saved */
  check?: string;
  /** said as a correction, so a different mark replaces the earlier one without asking */
  corrected?: boolean;
  /** a number heard but not clearly a mark; "Yes" uses it */
  suggest?: number;
  /** an earlier, different mark said for the same child with no "sorry" between */
  earlier?: number;
}

/** A record as the AI hands it back after cleaning up. */
export interface Cleaned extends HeardStudent {
  /** the card it is about. Absent when the AI found a student the built-in reader missed */
  id?: string;
  notAStudent?: boolean;
  /** the student on the class list the AI believes was meant */
  listName?: string;
}

export type MatchStatus = "confident" | "check" | "unknown";
export interface Match { status: MatchStatus; studentId: string | null; candidates: string[] }

/** One editable review card. */
export interface Row extends HeardStudent {
  key: string; match: Match;
  /** the AI and the built-in reader heard different marks; the teacher picks */
  conflict?: { rules: number | null; ai: number | null };
  /** the teacher chose the student by tap or voice */
  picked?: boolean;
  /** what was asked before the teacher answered, so the answer can be taken back */
  was?: { check?: string; conflict?: { rules: number | null; ai: number | null }; marks: number | null };
}

export type Speaker = "Teacher" | "Parent";
export interface Turn { speaker: Speaker; text: string }

/** One capture session: what was said, what the teacher typed, and the organised result. */
export interface Draft {
  id: string;
  updatedAt: string;
  /** demo mode only: which example this note uses and how many stretches of it have played */
  demoFlow?: string;
  demoRound: number;
  /** things said on the summary screen. Kept apart so instructions never mix into the transcript. */
  answers: string[];
  /** students already saved from this note; the rest are still waiting */
  savedIds: string[];
  kind: "class" | "meeting";
  /** the teacher said which kind this is, so it is not worked out from the words */
  kindSet?: boolean;
  /** the kind was worked out from the words, so it can still change */
  autoKind?: boolean;
  activity: ActivityId;
  stage: "record" | "review";
  /** class updates: everything said */
  transcript: string;
  /** parent meetings: everything said, by speaker */
  turns: Turn[];
  context: Context;
  rows: Row[];
  meeting: MeetingFields;
  /** remarks that belong to no single student, so nothing said is lost */
  general: string[];
  engine: "rules" | "ai";
  /** the words the summary was built from */
  organised: string;
  /** cards whose missing marks the teacher chose to leave empty */
  skipped: string[];
  /** names the teacher has put right, so more talking does not bring the wrong card back */
  fixes?: Record<string, string>;
  /** test details the teacher tapped while recording. These win over what was heard. */
  chosen?: Context;
}

/** The saved source behind records, so the original words are never lost. */
export interface Session { id: string; date: string; kind: Draft["kind"]; title: string; transcript: string; general: string[]; studentIds: string[] }

export interface Settings { teacher: string; gender: "female" | "male" | ""; classes: string[]; subjects: string[]; /** the one the mic listens in */
  language: string;
  /** everything the teacher speaks */
  languages?: string[];
  demo: boolean;
  /** classes and subjects the teacher added, so they stay listed when unticked */
  ownClasses?: string[]; ownSubjects?: string[];
  /** choices the teacher deleted from the list */
  hiddenClasses?: string[]; hiddenSubjects?: string[];
  /** demo mode was picked in Settings */
  demoChosen?: boolean }

export interface Data {
  version: number; settings: Settings; students: Student[]; assessments: Assessment[];
  records: AssessmentRecord[]; meetings: Meeting[]; sessions: Session[];
  /** unfinished notes. Starting a new one never removes another. */
  drafts: Draft[];
  choices?: Choice[];
}
