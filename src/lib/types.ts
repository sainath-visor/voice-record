export type Role = "teacher" | "admin" | "parent";
export type ActivityId = "assessment" | "ptm";

export interface Student { id: string; name: string; className: string; section: string; rollNo: number }
export interface Assessment { id: string; className: string; section: string; subject: string; title: string; maxMarks: number; date: string }
export interface AssessmentRecord {
  id: string; assessmentId: string; studentId: string; marks: number | null; absent: boolean;
  strengths: string[]; improvements: string[]; observations: string[];
}
export interface MeetingFields {
  progress: string[]; strengths: string[]; concerns: string[]; feedback: string[]; actions: string[]; followUps: string[];
}
export interface Meeting extends MeetingFields { id: string; studentId: string; date: string }

export interface Context { className?: string; section?: string; subject?: string; title?: string; maxMarks?: number }

/** What a parser (rules or AI) hears. It never decides which student record a name belongs to. */
export interface HeardStudent {
  spokenName: string; marks: number | null; maxMarks: number | null; absent: boolean;
  strengths: string[]; improvements: string[]; observations: string[]; notes: string[];
}

export type MatchStatus = "confident" | "check" | "unknown";
export interface Match { status: MatchStatus; studentId: string | null; candidates: string[] }

/** One editable review card. */
export interface Row extends HeardStudent { key: string; match: Match }

export interface Draft {
  transcript: string;
  activity: ActivityId | "auto";
  stage: "record" | "ask" | "review";
  context: Context;
  rows: Row[];
  meeting: MeetingFields;
  engine: "rules" | "ai";
  heard: HeardStudent[];
}

export interface Settings { teacher: string; classes: string[]; subjects: string[]; language: string; setupDone: boolean }

export interface Data {
  version: number; settings: Settings; students: Student[]; assessments: Assessment[];
  records: AssessmentRecord[]; meetings: Meeting[]; draft: Draft | null;
}
