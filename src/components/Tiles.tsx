export interface Tile { id: string; value: string | number; label: string; tint: string }

/** Three number cards. Tapping one shows the data behind it. */
export function Tiles({ tiles, active, onPick }: { tiles: Tile[]; active: string | null; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((t) => (
        <button key={t.id} type="button" aria-pressed={active === t.id} onClick={() => onPick(t.id)}
          className={`item min-h-20 p-3 text-left ${t.tint} ${active === t.id ? "!border-ink ring-1 ring-ink" : ""}`}>
          <span className="block text-2xl font-bold">{t.value}</span>
          <span className="block text-xs leading-tight text-black/60">{t.label}</span>
        </button>
      ))}
    </div>
  );
}
