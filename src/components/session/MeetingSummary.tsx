import { MEETING_LABELS } from "@/lib/nlu/ptm";
import type { MeetingFields } from "@/lib/types";

const DOTS: Record<keyof MeetingFields, string> = { progress: "bg-lilac", strengths: "bg-lime", concerns: "bg-peach", home: "bg-peach", feedback: "bg-lilac", actions: "bg-lime", followUps: "bg-ink" };

/** The one way a meeting summary looks: while talking, at review, and on the student's page. */
export function MeetingSummary({ meeting, onEdit }: { meeting: MeetingFields; onEdit?: (key: keyof MeetingFields) => void }) {
  const keys = (Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).filter((k) => meeting[k]?.length);
  if (!keys.length) return null;
  return (
    <div className="divide-y divide-black/5">
      {keys.map((k) => {
        const body = (
          <>
            <span className="flex items-center gap-2 text-xs font-semibold text-black/55"><span className={`h-2 w-2 rounded-full ${DOTS[k]}`} />{MEETING_LABELS[k]}{onEdit && <span className="ml-auto font-medium underline">Edit</span>}</span>
            <ul className="mt-1 space-y-1 pl-4">{meeting[k].map((line, i) => <li key={`${line}-${i}`} className="list-disc text-sm leading-snug">{line}</li>)}</ul>
          </>
        );
        return onEdit
          ? <button type="button" key={k} onClick={() => onEdit(k)} className="block w-full py-2.5 text-left">{body}</button>
          : <div key={k} className="py-2.5">{body}</div>;
      })}
    </div>
  );
}
