const PATHS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  previous: "M6 5h2v14H6zM20 5v14L9 12z",
  next: "M16 5h2v14h-2zM4 5v14l11-7z",
  book: "M5 4h6a2 2 0 0 1 1 .3A2 2 0 0 1 13 4h6v15h-6l-1 1-1-1H5zm2 2v11h4V6zm6 0v11h4V6z",
  letters:
    "M4 8v3a5 5 0 0 0 5 5h6a5 5 0 0 0 5-5V8h-2v3a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V8zM11 18h2v2h-2z",
  sound: "M4 9v6h4l5 4V5L8 9zM16 8.500a5 5 0 0 1 0 7z",
  settings: "M4 6h9V4h2v2h5v2h-5v2h-2V8H4zM4 16h3v-2h2v2h11v2H9v2H7v-2H4z",
  bookmark: "M6 3h12v18l-6-4-6 4zm2 2v12.300l4-2.700 4 2.700V5z",
  bookmarked: "M6 3h12v18l-6-4-6 4z",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0 fill-current" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
