"use client";

/** A short editable list. Used for feedback on cards and for meeting summaries. */
export function Lines({ title, tone, items, onChange }: { title: string; tone: string; items: string[]; onChange: (next: string[]) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className={`text-sm font-bold ${tone}`}>{title}</h3>
        <button className="min-h-10 px-2 text-sm font-semibold text-indigo-700" onClick={() => onChange([...items, ""])} aria-label={`Add to ${title}`}>+ Add</button>
      </div>
      {!items.length && <p className="text-sm text-slate-400">Nothing mentioned</p>}
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex gap-1">
            <textarea className="field min-h-11 resize-none py-2 [field-sizing:content]" rows={1} value={item} aria-label={`${title} ${i + 1}`}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            <button className="min-w-11 text-slate-400" aria-label={`Delete ${title} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
