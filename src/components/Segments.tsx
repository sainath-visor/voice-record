export function Segments<T extends string>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="no-bar flex gap-2 overflow-x-auto pb-1" role="group" aria-label={label}>
      {options.map(([id, text]) => <button key={id} className={`chip shrink-0 ${id === value ? "chip-on" : ""}`} aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}
    </div>
  );
}
