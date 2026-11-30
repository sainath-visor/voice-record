# PRD: Voca

**Voice-first student records for Indian school teachers.** Version 2.0 (prototype), 27 Nov 2026. Teacher only, three screens.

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

## 3. User
One user: the **teacher**, with mixed digital literacy, on a phone. Parent, student and administrator views are out of scope for now. Students and parents benefit through better records.

## 4. Core journey: one note screen
1. Home: tap the mic (class update) or **Start a parent meeting**.
2. The note screen has two tabs, **Transcript** and **Summary**. Pause, resume and close never lose what was captured.
3. The summary is created only when the teacher taps **Done**. While recording, the Summary tab says so.
4. Every student card and meeting section is editable. Each editor shows the words behind it and can highlight them in the transcript.
5. **Voice first.** The top of the summary lists missing items with a mic: one recording fills them, items tick off, changes apply with Undo. Tapping choices and typing are secondary. Card, field and meeting-section editors also lead with a mic.
6. **Continue transcript**, then Done updates the summary from the new words only, lists what changed and keeps manual edits. There is no separate correction text box. Rewriting the transcript requires **Regenerate summary**, which rebuilds and re-applies summary-screen answers; hand edits to cards may be replaced.
7. A student mentioned more than once has one card. Differing marks use the latest and are flagged.
8. Save. Records, transcript and summary-screen answers are stored together.

### Drafts
Every unfinished note is saved automatically as a draft. Any number can exist. Starting a new note never asks to delete one. A draft leaves the list when saved, or when the user clears drafts in Settings.

### Working out the class
If the class (or section) is not said, it is taken from the one list the named students belong to, marked "From the student names" and editable. Exact names decide; near spellings count only if nothing is exact. A tie is asked. A class that was said is never overridden. Subject, test name and total marks are never guessed (a teacher with one subject has it filled in).

### Screens
**Home**, **Students** and **Settings**. Nothing else. Teacher only.

### Rules
- Voca never speaks, and the mic starts only on the teacher's action.
- Nothing said is dropped: whatever fits no student goes to General notes, and the transcript is saved.
- A one-recording fill applies a part only when it clearly matches a gap (a name for marks, a test name for the test).
- Close, unclear or unknown names are never assigned automatically.

### Parent meeting
A live conversation, not the teacher's recap. Each line has a speaker (Teacher or Parent). The summary sorts lines by content and speaker into: what the parent shared, student progress, strengths, concerns, teacher feedback, agreed actions and follow-ups. Greetings and unanswered questions stay in the transcript only; a short reply is kept with its question. With a real mic the teacher marks who is speaking (the browser cannot separate voices) and can correct any line afterwards.

## 5. Functional requirements
P0 = must have for the demo. P1 = should have.

### 5.1 Setup (P0)
- In Settings, select classes (7, 8, 9), sections and subjects. The selection becomes the default context.
- Roster sources: mock ERP API, voice, pasted list. Names are shown for confirmation and each gets a unique ID. Existing names are not duplicated.
- Choose a speech language: `en-IN` and `hi-IN`. Other Indian languages show as "to be released soon" and cannot be selected.
- The teacher enters only their name and picks a gender; the greeting adds Ma'am or Sir (or nothing). It is never guessed from the name.
- The teacher can add their own classes (1 to 12, sections A to F) and subjects. Spoken notes recognise them. Unticking an added one with no students removes it.

### 5.2 Voice capture
- P0: One large mic button, a full-screen listening view with live words, and pause. New speech is appended.
- P0: Transcript is editable text. A typing box appears if the mic cannot be used.
- P0: Every draft is saved on every change and restored after a reload.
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

### 5.5 Missing details (P0)
- Show one input at a time, only for missing essentials, with tap choices, a text field and an optional mic. Nothing is read aloud.

### 5.6 Review and save (P0)
- Editable cards. Amber means worth checking.
- **Saving never waits for every detail.** Optional gaps: marks, strengths, notes, test name (saved as a uniquely named "Untitled test"), subject (saved as "General") and total marks (marks saved without a percentage). Nothing is invented.
- Held back only where saving could attach wrong data: unresolved or unknown student, the same student twice, or an impossible mark. The other students are saved and held cards stay in the draft; they join the same test when saved later.
- When something is incomplete, one confirmation lists who is saved, who stays and what stays empty. When complete, Save is immediate.
- Save is blocked only if no card can safely be saved.

### 5.7 Parent-teacher meeting (P0)
Fields: student progress, strengths, concerns raised, teacher feedback, agreed actions, follow-ups. Same review and confirm rule.

### 5.8 Profiles and insights (P0)
- Profile: assessment history, per-subject average and trend, strengths, areas of improvement, observations, meetings.
- Recurring difficulty: the same topic appears as an area of improvement 2 or more times. Improved: a past difficulty topic later appears as a strength.
- Class view: averages per subject, students needing attention (latest score below 50% or a drop of 15 points or more), common difficulties.
- Every insight is computed from saved records. No generated claims.

## 6. Experience principles
Every list uses the same soft card. A card or number shows an arrow or is a button only when tapping it shows data. The Home mic and listening screen are fixed design elements. No technical notices on Home.
Phone first (360 px up), also usable on tablet and desktop. Voice first, typing optional. Plain words. Visual style: soft blurred colour wash, frosted cards, black pill buttons; number-heavy areas use bold colour blocks, a black chart card and outlined rows.

## 7. Data model
`Student{id, name, className, section, rollNo}` · `Assessment{id, className, section, subject, title, maxMarks, date}` · `AssessmentRecord{id, assessmentId, studentId, marks|null, absent, strengths[], improvements[], observations[]}` · `Meeting{id, studentId, date, progress[], strengths[], concerns[], feedback[], actions[], followUps[]}` · `Draft{transcript, activity, context, rows}` · `Settings{teacher, classes, subjects, language}`

## 8. Architecture
- Next.js (App Router), TypeScript, Tailwind. Data in browser `localStorage` behind one store module, so a server database can replace it later.
- Speech: Web Speech API for recognition only (no speech output). Optional Gemini transcription.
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
| Unsupported browser or blocked mic | Message, and a typing box appears after the mic fails (or AI transcription if a key is set) |
| No API key | App runs normally on the browser and built-in parser; the AI routes answer "AI key not set" |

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

## 14. Live capture and demo mode
- While the teacher talks, the listening screen shows class, subject, test and total marks (missing ones as dashed labels), and a card for each student as sentences arrive. Doubtful cards are amber. A parent meeting shows its sections filling in. Nothing is saved at this stage.
- A step bar shows Talk, Details, Review, Saved.
- **Demo mode** (Settings, on by default for now) plays scripted words instead of using the mic and is labelled on screen. Two smooth flows (all clear, parent meeting) and two problem flows (missing details; dropped connection with an impossible mark). The dropped connection is simulated. Everything after the words is the real pipeline.

## 15. Voice design and gap filling
- **One mic design** everywhere the teacher talks: the Home orb, recording, the voice screen, roster dictation.
- **No field-by-field voice.** Tapping a single field offers choices or typing only.
- **One voice screen** after review: a checklist of what is missing with an example phrase for each, a progress bar, one recording that fills many fields live, a "What will change" preview, and "Update cards". Closing changes nothing. It also handles corrections and added meeting lines.
- A meeting with no agreed action or follow-up asks for them as optional items.
- A meeting summary has one layout at review and on the student page.
- Demo mode: choosing an example happens when recording starts; ten examples grouped as complete, missing and trouble.
