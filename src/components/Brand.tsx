/**
 * The Voca mark: a speech bubble holding a "V", in the colours of the mic's glow.
 * The same drawing is used for the browser tab icon (src/app/icon.svg).
 */
export function Mark({ className = "h-12 w-12", plain = false }: { className?: string; plain?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="voca-v" x1="18" y1="18" x2="47" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a2e96e" />
          <stop offset="0.55" stopColor="#ffd3a8" />
          <stop offset="1" stopColor="#a8a8f6" />
        </linearGradient>
      </defs>
      {/* round bubble with its tail at the lower left */}
      <path d="M32 3C15.8 3 3 15.300 3 31c0 6.400 2.100 12.200 5.800 16.900L5.500 58.200c-.6 1.800 1.100 3.400 2.900 2.800l11.800-4.300c3.600 1.500 7.600 2.300 11.800 2.300 16.2 0 29-12.300 29-28S48.2 3 32 3Z" fill="#0d0d0b" />
      <path d="M20.500 21.500 32 42l11.500-20.500" fill="none" stroke={plain ? "#fff" : "url(#voca-v)"} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Brand() {
  return (
    <div className="flex items-center justify-center gap-2.5" role="img" aria-label="Voca">
      <Mark className="h-13 w-13 drop-shadow-[0_8px_12px_rgba(13,13,11,0.22)]" />
      <span className="text-[40px] leading-none font-semibold tracking-[-0.055em]" aria-hidden>voca</span>
    </div>
  );
}
