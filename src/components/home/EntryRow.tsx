import type { Category } from "@/lib/activity";
import { Icon } from "../Icon";

export const CATEGORY = { test: { label: "Test results", icon: "check", tone: "bg-lime" }, meeting: { label: "Parent meeting", icon: "people", tone: "bg-lilac" } } as const;

/** One line in either list: category, what it is, and a short fact on the right. */
export function EntryRow({ category, title, meta, right, onClick }: { category: Category; title: string; meta: string; right?: React.ReactNode; onClick: () => void }) {
  const c = CATEGORY[category];
  return (
    <button type="button" onClick={onClick} className="flex min-h-19 min-w-0 flex-1 items-center gap-3 px-3.5 py-3 text-left active:bg-black/5">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${c.tone}`}><Icon name={c.icon} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold tracking-wider text-black/45 uppercase">{c.label}</span>
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-xs text-black/55">{meta}</span>
      </span>
      {right}
    </button>
  );
}
