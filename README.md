# VoiceRecord

Voice-first student records for Indian school teachers. Speak about a whole test or a parent meeting, check the cards, and save to each student's profile.

## Start it

```bash
docker compose up --build
```

Open **http://localhost:3000**. **No API key is needed.** The app comes with a demo school (classes 7, 8 and 9 with past test records).

If port 3000 is busy: `APP_PORT=3001 docker compose up --build`.

Without Docker: `npm ci && npm run dev` (Node 20.19 or newer).

> **Voice input needs Chrome or Edge** (including Chrome on Android), microphone permission and usually an internet connection. Browsers allow the mic only on `localhost` or HTTPS. In other browsers you can type, or set the optional key.

## Try it in two minutes

1. Open **Voice**, tap the mic and say:
   > "Class 8 section A, Mathematics, Unit Test 3, out of 25. Rahul scored 18. He is good at algebra but needs to improve geometry. Ananya got 21, very good work. Priya was absent."

   (Or tap **Try sample: test**.)
2. Tap **Organise my notes**. There are two girls called Ananya in 8A, so the app asks which one.
3. Correct a card by voice or typing ("Priya got 23").
4. Confirm and save, then open Rahul's profile.
5. Tap **Try sample: meeting** for the parent-teacher meeting flow.
6. Leave out the class or test name to hear the follow-up questions.
7. Use the switcher at the top for Teacher, Administrator and Parent/Student views.

## What it does

- Setup of classes and subjects. Rosters from a **demo** ERP endpoint, read aloud, or pasted
- English (India), Hindi and Hinglish. Other Indian languages can be selected but are untested, and the built-in parser does not understand them
- Marks, strengths, areas of improvement and observations for many students in one recording
- Parent-teacher meeting summaries in six fields
- Follow-up questions only for missing details, spoken and on screen
- Close or unknown names are never auto-assigned. Nothing is saved without confirmation
- Unfinished sessions survive reloads
- Profiles, trends, recurring difficulties and class insights, all counted from saved records

## Optional AI key

Copy `.env.example` to `.env`, set `GEMINI_API_KEY`, and restart. With a key, audio is transcribed by Gemini and Gemini extracts the fields. If extraction fails, the built-in parser takes over. Student identity is still matched on the device by our own code, and the teacher still confirms. Without a key the app shows "AI key not set".

## How it works

```
mic -> speech to text -> understanding -> name matching -> follow-ups -> review -> save
       browser or Gemini  rules or Gemini   on device                    teacher
```

| Path | What is there |
|---|---|
| `src/lib/nlu/` | Parser: Hindi and number words, student splitting, field extraction, fuzzy and sound-alike matching, follow-ups, corrections |
| `src/lib/activities/` | Activity registry (assessment, meeting). Attendance would be a new entry |
| `src/hooks/useSpeech.ts` | Web Speech API and the recording path for AI transcription |
| `src/lib/insights.ts` | Trends and patterns |
| `src/app/api/` | Optional Gemini routes and the demo ERP |

## Tests

```bash
npm test
```

The tests cover the parser, name matching, follow-ups, corrections, saving and the AI routes (with Gemini stubbed).

## Prototype limits

- Data stays in this browser (`localStorage`). There are no accounts or sync, and the role switcher is a demo, not access control
- The ERP is simulated
- The built-in parser relies on phrase patterns, so unusual phrasing may need correction on the card
- Recognition accuracy has not been measured on real classroom audio
- Chrome's speech recognition may send audio to Google. With a key, audio, transcript and class names go to Gemini. Real student use needs consent and DPDP Act compliance

Docs: [PRD](docs/PRD.md) · [Plan](docs/PLAN.md)
