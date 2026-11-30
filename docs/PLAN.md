# Plan: "VoiceRecord" — voice-first student assessment capture (Wispr challenge, round 2)

## Context
Round 2 needs three deliverables by **30 Nov, 11:59 pm**:
1. A public GitHub repo that starts with `docker compose up` and shows its main screen with **no keys**, containing 300+ lines of original code.
2. A demo video of 3 minutes or less.
3. A text-heavy PDF pitch deck.
4. Optional: a live link.

The goal is to turn the round-1 idea into a working prototype: teachers speak marks and observations, and the app structures, confirms and saves them against student profiles.

## Key decisions
- **Speech-to-text (STT):** browser Web Speech API by default (free, no key, en-IN / hi-IN plus a language picker). Optional Gemini audio transcription when `GEMINI_API_KEY` is set (fallback for Safari/Firefox). Typed-transcript fallback is always available.
- **Understanding:** hybrid.
  - Always-on rule-based parser: number words in English and Hindi, "X out of Y", "ke 18 aaye", class/section/subject/test detection, strength/improvement cue phrases, fuzzy roster matching with Jaro-Winkler + phonetic matching.
  - Gemini Flash JSON extraction when a key is set. Without a key, the UI shows "AI key not set — using built-in parser".
- **Storage:** browser storage (localStorage via a small typed store), seeded with demo data and a reset button.
- **Roster:** mock ERP API route, voice roster creation, and CSV paste.
- **Languages for focus:** English (India), Hindi/Hinglish.
- **Deployment:** public GitHub repo. Vercel for the live link.

## Stack
Next.js 15 (App Router) + TypeScript + Tailwind, Recharts for trends, Vitest for unit tests, Playwright smoke test. The Dockerfile is a multi-stage build with `output: "standalone"`; `docker-compose.yml` serves on port 3000.

## Structure (key files)
- `src/lib/types.ts`: Student, Roster, Assessment, StudentRecord (marks, strengths, improvements, observations), PTMSummary, Session.
- `src/lib/store.ts`: localStorage store, seeding, and draft persistence. Interrupted sessions resume.
- `src/lib/seed.ts`: Classes 7/8/9, sections A/B, 12 students each, Maths/Science/English/Hindi, 3–4 past tests.
- `src/lib/nlu/`
  - `numbers.ts`: English/Hindi number words.
  - `context.ts`: class, section, subject, test.
  - `segment.ts`: splits the transcript per student.
  - `extract.ts`: marks and cue phrases.
  - `match.ts`: fuzzy and phonetic name matching that returns confidence plus candidates.
  - `followups.ts`: missing-field questions.
  - `index.ts`: picks Gemini or rules.
- `src/lib/activities/`: registry with `assessment` and `ptm` handlers (extensible to attendance and observations).
- `src/hooks/useSpeech.ts`: Web Speech wrapper (continuous mode, interim results, auto-restart, errors) plus a MediaRecorder path for Gemini.
- `src/lib/tts.ts`: speechSynthesis for spoken follow-up questions.
- `src/app/api/extract/route.ts`, `api/transcribe/route.ts`: Gemini calls. Return 501 "key not set" when no key is configured.
- `src/app/api/erp/roster/route.ts`: mock ERP.
- Pages:
  - `/` dashboard
  - `/setup` onboarding: classes, subjects, roster
  - `/capture` big mic, live transcript, follow-ups, review cards
  - `/students`, `/students/[id]` profile, trends, recurring themes
  - `/assessments`
  - `/insights`
  - `/parent/[id]` simplified view
- Role switcher in the header: Teacher / Admin / Parent.

## Core flow (capture)
1. Tap the mic and speak.
2. A live transcript appears.
3. Stop, then parse.
4. Detect the activity: assessment or PTM.
5. If class, subject, test or max marks are missing, the app asks a spoken and on-screen follow-up. The answer is merged into the context.
6. Editable student cards appear:
   - Uncertain names and marks are highlighted in amber, with candidate chips.
   - Marks greater than the maximum are flagged.
   - Corrections can be made by typing or by re-recording a single card.
7. Nothing is saved without the teacher's confirmation.
8. Confirm saves the records to the student profiles, and the insights update.

## Docs and deliverables
- `docs/PLAN.md` and `docs/PRD.md`, written first.
- `README.md`: one-command start and the optional key.
- `.env.example`.
- `docs/pitch-deck.pdf`: generated from HTML. Covers the problem/solution, users and market size, dependencies and fallbacks, and the launch plan.
- `docs/demo-script.md`: a script for the user to record the video.

## Execution order
1. Scaffold the app and write PLAN.md and PRD.md.
2. Types, seed data and store.
3. NLU and tests.
4. Capture UI with speech.
5. Review and confirm.
6. Profiles and insights.
7. PTM.
8. Parent view.
9. Gemini routes.
10. Docker.
11. Tests: Vitest, a build check, and a `docker compose up` check.
12. Manual browser QA at mobile width with the built-in browser, using the typed transcript, since the mic can't be driven automatically.
13. Fix issues.
14. Create the git repo, push to a public GitHub repo, then deploy to Vercel.
15. Pitch deck PDF and demo script.

## Verification
- `npm test`: parser cases, including Hinglish, number words, near-name matches, missing context and out-of-range marks.
- `npm run build`, then `docker compose up --build` and curl `localhost:3000` returns 200 with no env set.
- In-browser walkthrough: setup → roster → capture (typed and real mic) → follow-up → corrections → confirm → profile updated → parent view → PTM flow → reload resumes the draft.
- The user does a final real-mic test in Chrome on their phone and records the video.

## Changes made while building
- Trend charts are a small SVG component, so Recharts was not added.
- No Playwright suite. The browser journey was checked by hand at phone width. Vitest covers the parser, saving and the AI routes.
- Real microphone recognition and live Gemini calls still need checking on a real device with a real key.

## Revision 2: Voca (27 Nov 2026)
Feedback on version 1: not mobile-first enough, and starting by voice was unclear.
- Renamed to Voca. Teacher only. Three screens: Home, Students, Settings.
- Home is the voice journey: one tap, talk, hands-free spoken questions, summary, "save".
- New visual style from the supplied references.
This replaces the screens and role switcher described above.
- Later the same day: all spoken output and automatic mic opening were removed. Missing details are on-screen inputs; voice is optional. This replaces the spoken questions described above.

## Revision 3: UI feedback (27 Nov 2026)
Logo instead of tagline; plainer Home copy; no examples link or technical notices; one card style on every page; every tappable card and number shows its data. Typing appears only if the mic fails.

## Revision 4: one note screen (27 Nov 2026)
The Organise step, the one-question-at-a-time screens and the separate listening and summary screens are replaced by one note screen with Transcript, My notes and Summary tabs. Gaps are filled on the cards or by one recording. Parent meetings are captured as a two-speaker conversation. All sizes reduced.

## Revision 5 (27 Nov 2026)
Demo example picker (ten examples), one meeting-summary layout, and one voice screen for filling all gaps in a single recording. Per-field voice removed.

## Revision 6 (27 Nov 2026)
My notes removed (two tabs: Transcript, Summary). Summary created on Done only. Every card editable with a link to its words. Continue transcript updates the summary and keeps edits.

## Revision 7 (27 Nov 2026)
Multiple automatic drafts; class inferred from named students; voice-first missing-details panel on top of the summary and voice-first editors; recording-screen typing box removed except when the mic fails.

## Revision 8 (27 Nov 2026)
New logo and tab icon. Partial save: ready students are saved at any time; unsafe cards stay in the draft; optional details never block.
