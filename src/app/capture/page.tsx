"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AskStep } from "@/components/capture/AskStep";
import { ReviewStep } from "@/components/capture/ReviewStep";
import { BigMic } from "@/components/Mic";
import { useSpeech } from "@/hooks/useSpeech";
import { ACTIVITIES } from "@/lib/activities";
import { LANGUAGES } from "@/lib/languages";
import { detectActivity, fillFullMarks, normalise, parseTranscript, rosterFor, toRow, type Parsed } from "@/lib/nlu";
import { parseContext } from "@/lib/nlu/context";
import { applyAnswer, fillKnown, nextQuestion } from "@/lib/nlu/followups";
import { emptyMeeting } from "@/lib/nlu/ptm";
import { useStore } from "@/lib/store";
import type { ActivityId, Data, Draft } from "@/lib/types";

const emptyDraft = (): Draft => ({ transcript: "", activity: "auto", stage: "record", context: {}, rows: [], meeting: emptyMeeting(), engine: "rules", heard: [] });

/** Moves a parsed draft to the next question, or to review once nothing essential is missing. */
function advance(d: Draft, data: Data): Draft {
  if (d.activity !== "ptm" && nextQuestion(d.context, d.heard, data.settings)) return { ...d, stage: "ask", rows: [] };
  const scoped = rosterFor(data.students, d.context);
  const roster = scoped.length ? scoped : data.students.filter((s) => d.activity !== "ptm" || data.settings.classes.includes(`${s.className}-${s.section}`));
  const rows = d.heard.map((h) => {
    const copy = { ...h, observations: [...h.observations], notes: [...h.notes] };
    fillFullMarks(copy, d.context.maxMarks);
    return toRow(copy, roster);
  });
  return { ...d, stage: "review", rows };
}

export default function CapturePage() {
  const { data, update } = useStore();
  const draft = data.draft ?? emptyDraft();
  const edit = (change: (d: Draft) => Draft) => update((all) => ({ ...all, draft: change(all.draft ?? emptyDraft()) }));
  const [ai, setAi] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState<{ message: string; ids: string[] } | null>(null);
  const [resumed] = useState(() => Boolean(data.draft?.transcript));

  useEffect(() => { fetch("/api/status").then((r) => r.json()).then((s) => setAi(s.ai)).catch(() => setAi(false)); }, []);

  const speech = useSpeech(data.settings.language, (text) => edit((d) => ({ ...d, transcript: d.transcript ? `${d.transcript.trimEnd()}${/[.!?।]$/.test(d.transcript.trim()) ? "" : "."} ${text}` : text })), Boolean(ai));

  const parseWithRules = (transcript: string, activity: ActivityId, known: Draft["context"]): Parsed => {
    const ctx = fillKnown({ ...parseContext(normalise(transcript)), ...known }, data.settings, data.students);
    const roster = rosterFor(data.students, ctx);
    return parseTranscript(transcript, roster.length ? roster : data.students, activity);
  };

  async function understand() {
    if (draft.rows.length && !confirm("Read the transcript again? Changes made on the cards will be replaced.")) return;
    speech.stop();
    setNotice("");
    setWorking(true);
    const transcript = draft.transcript.trim();
    const activity: ActivityId = draft.activity === "auto" ? detectActivity(transcript) : draft.activity;
    let parsed: Parsed | null = null;
    let engine: Draft["engine"] = "rules";
    if (ai) {
      try {
        const hint = rosterFor(data.students, fillKnown(parseContext(normalise(transcript)), data.settings, data.students));
        const res = await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(35000),
          body: JSON.stringify({ transcript, activity, names: (hint.length ? hint : []).map((s) => s.name) }) });
        if (!res.ok) throw new Error();
        parsed = await res.json();
        engine = "ai";
      } catch { setNotice("The AI service did not respond, so the built-in parser read your words."); }
    }
    parsed ??= parseWithRules(transcript, activity, {});
    if (!parsed.heard.length && activity === "assessment") {
      setNotice("I could not find a student name. Say it like “Rahul scored 18”, or edit the text and try again.");
      setWorking(false);
      return;
    }
    const context = fillKnown(parsed.context, data.settings, data.students);
    edit((d) => advance({ ...d, activity, context, heard: parsed.heard, meeting: parsed.meeting, engine }, data));
    setWorking(false);
  }

  const question = draft.stage === "ask" ? nextQuestion(draft.context, draft.heard, data.settings) : null;

  // each step of the flow starts at the top of the screen
  useEffect(() => { window.scrollTo(0, 0); }, [draft.stage, question?.slot]);

  function answer(text: string): boolean {
    if (!question) return false;
    let context = applyAnswer(draft.context, question.slot, text);
    if (JSON.stringify(context) === JSON.stringify(draft.context)) return false;
    context = fillKnown(context, data.settings, data.students);
    // now that we know the class, the built-in parser can listen again with the right name list
    const heard = question.slot === "class" && draft.engine === "rules"
      ? parseWithRules(draft.transcript, draft.activity as ActivityId, context).heard : draft.heard;
    edit((d) => advance({ ...d, context, heard }, data));
    return true;
  }

  function save() {
    const activity = ACTIVITIES[draft.activity as ActivityId];
    if (activity.blockers(draft).length) return;
    const clean = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);
    const tidy: Draft = { ...draft, context: { ...draft.context, title: draft.context.title?.trim() },
      rows: draft.rows.map((r) => ({ ...r, strengths: clean(r.strengths), improvements: clean(r.improvements), observations: clean(r.observations) })),
      meeting: Object.fromEntries(Object.entries(draft.meeting).map(([k, v]) => [k, clean(v)])) as unknown as Draft["meeting"] };
    const result = activity.save(data, tidy, new Date().toLocaleDateString("en-CA"));
    update(() => ({ ...result.data, draft: null }));
    setSaved({ message: result.message, ids: result.studentIds });
    window.scrollTo(0, 0);
  }

  if (saved) return (
    <section className="card space-y-3 text-center">
      <p className="text-5xl" aria-hidden>✅</p>
      <h1 className="h1">{saved.message}</h1>
      {saved.ids.map((id) => <Link key={id} className="btn btn-soft w-full" href={`/students/${id}`}>Open {data.students.find((s) => s.id === id)?.name}’s profile</Link>)}
      <button className="btn btn-primary w-full" onClick={() => setSaved(null)}>🎙️ Record another</button>
    </section>
  );

  if (draft.stage === "review") return <ReviewStep draft={draft} ai={Boolean(ai)} edit={edit} onSave={save} onBack={() => edit((d) => ({ ...d, stage: "record" }))} />;
  if (question) return (
    <div className="space-y-3">
      <AskStep key={question.slot} followUp={question} language={data.settings.language} ai={Boolean(ai)} onAnswer={answer} />
      <button className="btn w-full text-slate-600" onClick={() => edit((d) => ({ ...d, stage: "record" }))}>← Back to transcript</button>
    </div>
  );

  const chosen = draft.activity === "auto" ? null : ACTIVITIES[draft.activity];
  return (
    <div className="space-y-4">
      <h1 className="h1">Voice capture</h1>
      {ai === false && <p className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-600">🔑 AI key not set. Using your browser’s speech recognition and the built-in parser.</p>}
      {resumed && draft.transcript && <p className="note-warn">Your unfinished session is restored. Tap the mic to continue.</p>}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Activity">
        {([["auto", "Auto detect"], ["assessment", "Assessment"], ["ptm", "Parent meeting"]] as const).map(([id, label]) => (
          <button key={id} className={`chip ${draft.activity === id ? "chip-on" : ""}`} aria-pressed={draft.activity === id} onClick={() => edit((d) => ({ ...d, activity: id }))}>{label}</button>
        ))}
      </div>

      <section className="card space-y-3">
        <p className="text-center text-sm text-slate-500">{chosen?.hint ?? "Speak naturally. Talk about as many students as you like."}</p>
        <BigMic speech={speech} label={draft.transcript ? "Tap to add more" : undefined} />
        <label className="block"><span className="label">Speech language</span>
          <select className="field" value={data.settings.language} disabled={speech.listening} onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, language: e.target.value } }))}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select></label>
      </section>

      <section className="card space-y-2">
        <label><span className="label">What I heard (you can edit)</span>
          <textarea className="field min-h-40 py-3" value={draft.transcript} placeholder="Your words appear here. No mic? Type here."
            onChange={(e) => edit((d) => ({ ...d, transcript: e.target.value }))} /></label>
        <div className="flex flex-wrap gap-2">
          <button className="chip" onClick={() => edit((d) => ({ ...d, transcript: ACTIVITIES.assessment.example }))}>Try sample: test</button>
          <button className="chip" onClick={() => edit((d) => ({ ...d, transcript: "Class 8 A maths. Rahul ke 25 mein se 18 aaye, algebra accha hai lekin geometry mein practice karni chahiye. Ananya ko 21 mile, bahut badhiya." }))}>Try sample: Hinglish</button>
          <button className="chip" onClick={() => edit((d) => ({ ...d, transcript: ACTIVITIES.ptm.example }))}>Try sample: meeting</button>
          {draft.transcript && <button className="chip text-red-700" onClick={() => { if (confirm("Delete this recording and start again?")) { speech.stop(); update((d) => ({ ...d, draft: null })); } }}>Clear</button>}
        </div>
      </section>

      {notice && <p className="note-warn" role="alert">{notice}</p>}
      <button className="btn btn-primary w-full text-lg" disabled={!draft.transcript.trim() || working || speech.busy} onClick={understand}>
        {working ? "Understanding…" : "Organise my notes →"}
      </button>
      <p className="text-center text-xs text-slate-500">Your browser’s speech service may process audio online. {ai ? "With the AI key set, audio and text are also sent to Google Gemini." : ""}</p>
    </div>
  );
}
