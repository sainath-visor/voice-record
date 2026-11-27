# PRD: VoiceRecord

**Voice-first student records for Indian school teachers.** Version 1.0 (prototype), 27 Nov 2026.

## 1. Problem
What a teacher knows about a student sits in answer sheets, notebooks and memory. School ERPs ask for typed entry, one student at a time. Marks sometimes get recorded. Qualitative feedback usually gets lost. This is worst where one teacher handles several subjects and large classes.

## 2. Goal
Make speaking the easiest way to capture, organise and keep a student's learning record. A teacher talks about a whole test in one go, reviews the result and saves it.

### Non-goals (prototype)
- Real ERP integrations (a mock endpoint shows the contract)
- Server accounts, authentication, multi-device sync
- Building speech models
- Automatic grading of answer sheets
- Attendance and classroom-observation workflows (the architecture allows them)

## 3. Users
| Role | Need | Prototype access |
|---|---|---|
| Teacher (primary), mixed digital literacy | Record with almost no typing, on a phone | Full capture, review, save |
| Administrator | See coverage across classes | Read-only overview, ERP import, data reset |
| Parent / student | Understand progress | Simplified read-only view of one student |

## 4. Key user stories
1. As a teacher, I choose my classes, sections and subjects once.
2. I get my roster from the school ERP, by reading names aloud, or by pasting a list, and I confirm it before it is saved.
3. I tap the mic and talk about many students without any fixed format, in English, Hindi or a mix.
4. If class, subject, test or maximum marks are missing, I am asked only for the missing item, on screen and aloud.
5. I see one editable card per student, with doubtful values highlighted.
6. I fix a card by voice or by typing. Nothing is saved until I confirm.
7. I record a parent-teacher meeting and get a structured summary against the student.
8. I open a student and see history, trends and recurring difficulties.

## 5. Functional requirements
P0 = must have for the demo. P1 = should have.

### 5.1 Setup (P0)
- Select classes (7, 8, 9), sections and subjects. The selection becomes the default context.
- Roster sources: mock ERP API, voice, pasted list. Names are shown for confirmation and each gets a unique ID. Existing names are not duplicated.
- Choose a speech language (P0: `en-IN`, `hi-IN`; others selectable, untested).

### 5.2 Voice capture
- P0: One large mic button, live transcript, pause and resume by tapping again. New speech is appended.
- P0: Transcript is editable text and works with no mic.
- P0: The draft is saved on every change and restored after a reload.
- P0: Speech errors (permission, no speech, network, unsupported browser) show a plain-language message and keep the captured text.
- P1: With a Gemini key, record audio and transcribe it on the server ("AI transcription").

### 5.3 Understanding
- P0: Detect the activity: assessment or parent-teacher meeting. The teacher can override it.
- P0: Extract class, section, subject, assessment name and maximum marks.
- P0: Split continuous speech by student.
- P0: Per student: marks obtained, maximum, strengths, areas of improvement, personal observations. Absent is recorded as absent, not as zero.
- P0: Built-in parser works with no key. P1: Gemini extraction when a key is set, with automatic fallback to the built-in parser on any failure.

### 5.4 Name matching (P0)
- Match against the roster of the selected class only, using spelling and sound similarity.
- Each match is **confident**, **check** or **unknown**.
- Two close candidates (two students sharing the spoken name, or an inexact match near two names such as Priya and Riya) are never auto-resolved. The teacher picks.
- An unknown name is shown and never silently assigned or created.

### 5.5 Follow-ups (P0)
- Ask one question at a time, only for missing essentials: class and section, subject, assessment name, maximum marks.
- Spoken with the device's text-to-speech and shown as text, with tap-to-answer chips.

### 5.6 Review and confirm (P0)
- Editable cards. Amber means check. Red means blocking.
- Blocking: unresolved student, marks above maximum or below zero, the same student twice.
- Warnings: marks not mentioned.
- Re-record one card without touching the others.
- Save requires an explicit confirm tap and no blocking issues. A student with no marks is saved with marks empty, never invented.

### 5.7 Parent-teacher meeting (P0)
Fields: student progress, strengths, concerns raised, teacher feedback, agreed actions, follow-ups. Same review and confirm rule.

### 5.8 Profiles and insights (P0)
- Profile: assessment history, per-subject average and trend, strengths, areas of improvement, observations, meetings.
- Recurring difficulty: the same topic appears as an area of improvement 2 or more times. Improved: a past difficulty topic later appears as a strength.
- Class view: averages per subject, students needing attention (latest score below 50% or a drop of 15 points or more), common difficulties.
- Every insight is computed from saved records. No generated claims.

### 5.9 Parent / student view (P0)
Progress, history and teacher feedback in simple language. Internal flags and other students are hidden.

## 6. Experience principles
Phone first (360 px up), tablet and desktop supported. Touch targets of at least 48 px. Voice first, typing optional. Plain words. Sections: Home, Voice Capture, Students, Assessments, Insights.

## 7. Data model
`Student{id, name, className, section, rollNo}` · `Assessment{id, className, section, subject, title, maxMarks, date}` · `AssessmentRecord{id, assessmentId, studentId, marks|null, absent, strengths[], improvements[], observations[]}` · `Meeting{id, studentId, date, progress[], strengths[], concerns[], feedback[], actions[], followUps[]}` · `Draft{transcript, activity, context, rows}` · `Settings{teacher, classes, subjects, language}`

## 8. Architecture
- Next.js (App Router), TypeScript, Tailwind. Data in browser `localStorage` behind one store module, so a server database can replace it later.
- Speech: Web Speech API for recognition, SpeechSynthesis for spoken questions. Optional Gemini transcription.
- Understanding: rule-based parser in the browser, optional Gemini through a server route. The key never reaches the browser.
- **Activity registry:** each activity defines how to detect, parse, review and save. Attendance or observations become new entries.

## 9. Error handling
| Situation | Behaviour |
|---|---|
| Noise or misheard name | Match marked "check" or "unknown"; re-record only that card |
| Similar names | Candidates shown, teacher picks |
| Unclear or impossible mark | Left empty or blocked, only that value asked |
| Interruption or reload | Draft restored |
| Network failure | Built-in parser takes over; typed input always works |
| Unsupported browser | Message plus typed input (or AI transcription if a key is set) |
| No API key | "AI key not set" notice; everything else works |

## 10. Privacy
- Records stay in the device's browser storage.
- Browser speech recognition may send audio to the browser vendor (Google in Chrome).
- With a Gemini key, audio or transcript and roster first names are sent to Google. A production version needs school consent, a data-processing agreement and DPDP Act 2023 compliance, including verifiable parental consent for children's data.

## 11. Success metrics (8-week pilot: 10–15 schools, ~100 teachers, ~5,000 students)
| Metric | Target |
|---|---|
| Time to record and digitise an assessment | at least 60% lower than the teacher's current process |
| Student ID and marks accuracy before correction | at least 95% |
| Records confirmed by a teacher before saving | 100% |
| Assessed students with all four dimensions captured, where the teacher gave them | at least 80% |
| Teachers using it unaided weekly by week 8 | at least 70% |

## 12. Acceptance test (end to end)
Say: "Class 8 section A Mathematics, Unit Test 2. Rahul scored 18 out of 25. He is good at algebra but needs to improve geometry. Priya scored 22. Excellent performance and good problem solving skills."
Expected: assessment detected; context filled; two cards with 18/25 and 22/25; algebra under strengths, geometry under improvements; ambiguous names asked about; after confirm, both profiles show the new test.

## 13. Risks and later work
| Risk | Mitigation / next step |
|---|---|
| Accents, noise, code-mixing | Confirmation gate, roster matching; evaluate Indic speech models on real classroom audio |
| Wrong attribution | Never auto-resolve close names |
| Rule-based parser limits | Gemini path; grow test cases from pilot transcripts |
| Browser speech needs network on many devices | Offline recognition for rural schools |
| Device-only data | Server sync, auth, role permissions, real ERP connectors |
