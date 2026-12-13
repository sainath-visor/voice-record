/** Tick-and-untick chips. Any unticked choice gets a ✕ to delete it. */
export function Choices({ choices, chosen, label = (c) => c, onToggle, onRemove }: {
  choices: string[]; chosen: string[]; label?: (c: string) => string;
  onToggle: (c: string) => void; onRemove: (c: string) => void;
}) {
  return (
    <>
      <p className="mb-2 text-xs text-black/55">Tap to tick or untick. ✕ deletes an unticked one.</p>
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => {
          const on = chosen.includes(c);
          return (
            <span key={c} className="inline-flex items-center">
              <button type="button" className={`chip ${on ? "chip-on" : ""}`} aria-pressed={on} onClick={() => onToggle(c)}>{on && <span aria-hidden="true">✓&nbsp;</span>}{label(c)}</button>
              {!on && <button type="button" className="min-h-11 min-w-9 text-stone-400" aria-label={`Delete ${label(c)}`} onClick={() => onRemove(c)}>✕</button>}
            </span>
          );
        })}
      </div>
    </>
  );
}
