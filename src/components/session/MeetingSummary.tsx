import { MEETING_LABELS } from "@/lib/nlu/ptm";
import type { MeetingFields } from "@/lib/types";
import { Icon } from "../Icon";

const DOTS: Record<keyof MeetingFields, string> = { progress: "bg-lilac", strengths: "bg-lime", concerns: "bg-peach", home: "bg-peach", feedback: "bg-lilac", actions: "bg-lime", followUps: "bg-ink" };

/** The one way a meeting summary looks: while talking, at review, and on the student's page. */
export function MeetingSummary({ meeting, onEdit, onDelete }: { meeting: MeetingFields; onEdit?: (key: keyof MeetingFields) => void; onDelete?: (key: keyof MeetingFields, index: number) => void }) {
  const keys = (Object.keys(MEETING_LABELS) as (keyof MeetingFields)[]).filter((k) => meeting[k]?.length);
  if (!keys.length) return null;
  return (
    <div className="divide-y divide-black/5">
      {keys.map((k) => {
        const head = <><span className={`h-2 w-2 rounded-full ${DOTS[k]}`} />{MEETING_LABELS[k]}{onEdit && <span className="ml-auto font-medium underline">Edit</span>}</>;
        const headClass = "flex w-full items-center gap-2 text-left text-xs font-semibold text-black/55";
        return (
          <div key={k} className="py-2.5">
            {onEdit ? <button type="button" onClick={() => onEdit(k)} className={`min-h-8 ${headClass}`}>{head}</button> : <span className={headClass}>{head}</span>}
            <ul className="mt-1 space-y-1 pl-4">{meeting[k].map((line, i) => (
              <li key={`${line}-${i}`} className="list-disc text-sm leading-snug">
                <span className="flex items-start gap-1">
                  <span className="min-w-0 flex-1">{line}</span>
                  {onDelete && <button type="button" aria-label={`Delete ${line}`} onClick={() => onDelete(k, i)} className="grid h-8 w-8 shrink-0 place-items-center"><Icon name="close" className="h-3 w-3 text-black/45" /></button>}
                </span>
              </li>
            ))}</ul>
          </div>
        );
      })}
    </div>
  );
}
