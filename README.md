# Voca

Your class, in your words. A voice-first record book for Indian school teachers: talk, check three simple tabs, fill any gaps, and save.

## Start it

```bash
docker compose up --build
```

Open **http://localhost:3000**. **No API key is needed.** The app comes with a demo school (classes 7, 8 and 9 with past test records).

If port 3000 is busy: `APP_PORT=3001 docker compose up --build`.

Without Docker: `npm ci && npm run dev` (Node 20.19 or newer).

> **Voice input needs Chrome or Edge** (including Chrome on Android), microphone permission and usually an internet connection. Browsers allow the mic only on `localhost` or HTTPS. In other browsers you can type, or set the optional key.

## How a note works

**One mic for everything.** Tap it and talk. While you speak, **Picking up** shows the names, class, subject and marks forming, and whether this is a class update or a parent meeting (tap to change it). After **Done** you see it being understood, then a note screen with two tabs: **Transcript** (everything said; a meeting reads like a chat between Teacher and Parent) and **Summary** (organised cards).

1. Talk, then tap **Done · create summary**. The summary is made only now.
2. **Edit anything.** Tap **Edit card** to change a student, marks, absence, strengths, areas of improvement and notes. Meeting sections have **Edit**. Each editor shows **What was said**, with **Show in transcript** to highlight it.
3. **Voice first.** The top of the summary lists what is missing, with a mic. Say it all in one go, such as "Unit test 3, Ananya Das, remove Gurmeet, Kavya got 16". Items tick off, the cards update, and **Undo** is there. **Tap choices instead** and **Type instead** are the backups. **Add feedback** on a card opens a mic for that student.
4. **Delete anything** with its ×: a point, a class note, a meeting line or a card. **Undo** appears above Save.
5. **Continue transcript** to say more, then **Done · update summary**. New words are applied, a list shows what changed, and your edits are kept. If you rewrite the transcript text itself, use **Regenerate summary**.

The class is worked out from the students named when it is not said. **Every unfinished note is kept as a draft** on Home; starting a new one never deletes another (clear them in Settings if you like).

6. **Save at any time.** You never need every detail. Missing marks are left empty; without a test name it is saved as "Untitled test"; without total marks, marks are saved with no percentage. The only cards held back are ones that could put wrong data on a student (unclear or unknown name, same student twice, impossible mark). Voca tells you which, saves the rest, and keeps those in your draft.

## Share with parent (prototype)

On a student's page, **Share with parent** shows the update a parent would get: the latest mark, one strength and one thing to work on. The screen confirms the update as sent, but the endpoint is a stand-in and no message leaves. Parent, student and administrator screens are not built; only the teacher's screen is.

## Speech services

The server picks the service from `STT_PROVIDER`: `gemini`, `sarvam`, `elevenlabs`, `deepgram`, `whisper`, or `custom` for your own OpenAI-compatible server. See `.env.example`. If one fails, the next one that is set up is tried. The Sarvam and ElevenLabs connectors are tested with stand-in replies only, and Sarvam's direct call takes recordings under 30 seconds.

## Demo mode (off by default)

Voca listens to your own voice by default. Turn on demo mode in **Settings** to try it without a mic. Demo mode plays **sample voices instead of using your mic**. Only the voice (and the dropped connection) is simulated; organising, filling and saving are the real code. When you tap the mic, pick an example:

| Group | Class update | Parent meeting |
|---|---|---|
| Everything is said | Full class update · Hinglish update · A mark is corrected | Full parent meeting |
| Something is missing | No test details · Some marks missing · Unclear students | No next steps agreed · Student never named |
| Something goes wrong | Connection drops | |

In demo mode, **Continue transcript** plays up to two more stretches of sample lines (after that, your own mic takes over for that note), and the summary mic plays a sample answer or correction.

**To use your own voice:** tap **Use my voice** at the top of the example list. This turns demo mode off.

### With your voice
- **Class update:** "Class 8 section A, Mathematics, out of 25. Rahul scored 18. He is good at algebra but needs to improve geometry. Ananya got 21, very good work. Priya was absent."
- **Parent meeting:** say something like "I met Rahul's mother" and it is read as a meeting. The browser cannot tell two voices apart, so tap **Teacher** or **Parent** when the speaker changes. You can also switch a line's speaker afterwards.
- If the mic is blocked or unsupported, a typing box appears in the Transcript tab.

## What it does

| Screen | What is there |
|---|---|
| **Home** | A large mic, then two tabs: **Recent activity** (saved tests and parent meetings; tap for the full record) and **Drafts** |
| **Students** | Student list, who needs help, profiles with saved transcripts, class report, tests |
| **Settings** | Name and gender (for Ma'am or Sir), languages (one or more), classes and subjects (including your own), student lists (demo ERP, read aloud, or paste), demo mode, reset |

- Close or unknown names are never auto-assigned: the card offers the likely students to tap. A name the teacher confirmed once is remembered and can be forgotten on the student's page. Nothing is saved until you save
- A take-back the reader cannot follow, two different marks, or a number it is unsure of waits for a tap. Every tap can be undone, and a saved result can be moved to another student
- Teachers can pick from English and nine Indian languages. The built-in reader is built for English, Hindi and Hinglish class updates; parent-meeting sorting is built mainly for English. The browser mic listens in one language: English if picked, otherwise the first one picked
- All insights are counted from saved records

## Voice commands and checking the work

On the summary mic, say **save** or **undo**. Under a class summary, **How Voca understood this** shows what was heard, how it was split by student and why each name was accepted or held. With a Gemini key, a mark the AI and the built-in reader disagree on is held until you pick one.

## Optional AI key

Copy `.env.example` to `.env.local`, set `GEMINI_API_KEY` and `GEMINI_LIVE=true`, and restart. Never commit that file. There is no switch in the app: the server decides. With a key, the AI is the main reader. `gemini-3.8-flash` writes down the audio, reads every note (with `gemini-3.5-flash` as its stand-in) and applies spoken corrections on the summary. The built-in reader is the backup and the second opinion: if the two disagree on a mark, or the AI's answer cannot be traced to the words, the teacher picks. A name the mic got wrong is offered for one tap, never assigned. Without a key, everything runs on the browser and the built-in parser.

## How it works

```
mic -> speech to text -> understanding -> name matching -> follow-ups -> review -> save
       browser or Gemini  rules or Gemini   on device                    teacher
```

| Path | What is there |
|---|---|
| `src/lib/nlu/` | Parser: Hindi and number words, student splitting, field extraction, fuzzy and sound-alike matching, follow-ups, corrections |
| `src/lib/nlu/dialog.ts` | Organising into cards, listing what is missing, filling it by tap or voice |
| `src/lib/nlu/conversation.ts` | Sorting a teacher and parent conversation into a meeting summary |
| `src/components/session/` | The note screen: transcript, summary, editing and voice filling |
| `src/lib/activities/` | Activity registry (assessment, meeting). Attendance would be a new entry |
| `src/hooks/useSpeech.ts` | Web Speech API and the recording path for AI transcription |
| `src/lib/insights.ts` | Trends and patterns |
| `src/app/api/` | Optional speech and AI routes, the demo ERP and the parent update prototype |

## Tests

```bash
npm test
```

`npm run eval` scores the built-in reader on 40 awkward sentences and on 8,400 generated notes (team-written patterns, not recorded speech), and fails if any note would save a wrong mark or drop a named student.

The tests cover the parser, name matching, missing-detail inputs, corrections, saving and the AI routes (with Gemini stubbed).

## Prototype limits

- Data stays in this browser (`localStorage`). There are no accounts or sync. The app is for one teacher
- The ERP is simulated
- The built-in parser relies on phrase patterns, so unusual phrasing may need correction on the card
- Recognition accuracy has not been measured on real classroom audio
- Chrome's speech recognition may send audio to Google. With a key, audio, transcript and class names go to Gemini. Real student use needs consent and DPDP Act compliance

## Usual totals and suggestions (prototype)

- A test with no total said gets the usual one: Unit Test 25, Class Test 25, Periodic Test 40, Weekly Test 20, Mid Term 100, Final Exam 100, Quiz 10, Assignment 20.
- If the teacher says a different total, both are shown and the teacher picks.
- Three saved tests of one kind in a row with the same total make it the new usual.
- Missing class, subject and test name are offered as choices with the likeliest first, based on the students named and what was saved before.
- All of this is learnt and kept on the device. Pooling it on a server across teachers is not built.

## Download, offline and asking

- Settings, Download: save all marks and feedback as a CSV file that opens in Excel. Parent meetings are not included.
- The app opens without a network after one visit and can be added to the home screen. Browser speech recognition still needs the internet, so type when offline.
- On the Students page, ask "how is Rahul doing?", "who needs help?" or "class 8 A average" and Voca reads the answer aloud.
- If one speech service fails and another has a key, the server tries it. The AI routes refuse other websites and allow 30 calls a minute from one address, 120 a minute in total and 2,000 a day (`AI_DAILY_LIMIT`), counted per server. This is not a login, so also set a spending limit with the AI provider.

