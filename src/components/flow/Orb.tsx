import { Icon } from "../Icon";

/** The one control that matters: a big round mic. */
export function Orb({ live, busy, onClick, size = "large" }: { live: boolean; busy?: boolean; onClick: () => void; size?: "hero" | "large" | "small" }) {
  const big = size !== "small";
  const box = size === "hero" ? "h-[min(40dvh,78vw)] w-[min(40dvh,78vw)]" : big ? "h-60 w-60" : "h-28 w-28";
  const face = size === "hero" ? "h-[74%] w-[74%]" : big ? "h-44 w-44" : "h-20 w-20";
  return (
    <div className={`relative mx-auto grid place-items-center ${box}`}>
      <span className={`absolute inset-0 rounded-full bg-white/35 ${live ? "animate-ping [animation-duration:1.8s]" : ""}`} aria-hidden />
      <span className="absolute inset-[7%] rounded-full bg-gradient-to-br from-lime via-peach to-lilac opacity-90 blur-md" aria-hidden />
      <button type="button" onClick={onClick} disabled={busy} aria-pressed={live} aria-label={live ? "Stop recording" : "Start talking"}
        className={`relative grid place-items-center rounded-full border-4 border-white/70 bg-ink text-white shadow-[0_24px_40px_-14px_rgba(0,0,0,0.6)] transition active:scale-95 disabled:opacity-60 ${face}`}>
        <Icon name={live ? "stop" : "mic"} className={big ? "h-16 w-16" : "h-8 w-8"} />
      </button>
    </div>
  );
}
