"use client";
import type { useSpeech } from "@/hooks/useSpeech";

type Speech = ReturnType<typeof useSpeech>;

export function BigMic({ speech, label }: { speech: Speech; label?: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={speech.toggle} disabled={speech.busy} aria-pressed={speech.listening}
        aria-label={speech.listening ? "Stop recording" : "Start recording"}
        className={`flex h-28 w-28 items-center justify-center rounded-full text-5xl text-white shadow-lg transition disabled:opacity-50 ${speech.listening ? "animate-pulse bg-red-600" : "bg-indigo-600"}`}>
        {speech.listening ? "■" : "🎙️"}
      </button>
      <p className="text-center font-semibold" aria-live="polite">
        {speech.busy ? "Writing down your words…" : speech.listening ? "Listening. Tap to stop." : label ?? "Tap and speak"}
      </p>
      {speech.interim && <p className="text-center text-sm italic text-slate-500">{speech.interim}</p>}
      {speech.error && <p className="note-warn text-center" role="alert">{speech.error}</p>}
    </div>
  );
}
