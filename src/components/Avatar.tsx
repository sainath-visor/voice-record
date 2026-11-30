const TONES = ["bg-lime", "bg-lilac", "bg-peach", "bg-white"];

export function Avatar({ name, size = "h-12 w-12 text-sm" }: { name: string; size?: string }) {
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  const tone = TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
  return <span className={`flex shrink-0 items-center justify-center rounded-full border border-ink/10 font-semibold shadow-md ${tone} ${size}`} aria-hidden>{initials}</span>;
}
