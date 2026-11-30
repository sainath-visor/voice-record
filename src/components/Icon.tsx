const PATHS = {
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7",
  stop: "M8 8h8v8H8z",
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  students: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c.5-3.500 3-5.5 6-5.5s5.5 2 6 5.5M16 4.5a3.3 3.3 0 0 1 0 6.200M18 14.800c1.700.800 2.700 2.600 3 5.200",
  settings: "M4 7h10M18 7h2M4 17h4M12 17h8M16 4.500v5M10 14.500v5",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M15 5l-7 7 7 7",
  down: "M6 9l6 6 6-6",
  check: "M5 12.500l4.500 4.500L19 7.500",
  sound: "M5 9v6h3l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6",
  close: "M6 6l12 12M18 6 6 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4",
  people: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6M2.500 19c.5-3 2.7-4.800 5.500-4.800s5 1.800 5.500 4.800M16 14.300c2.600.2 4.600 2 5 4.700",
};

export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill={name === "stop" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
