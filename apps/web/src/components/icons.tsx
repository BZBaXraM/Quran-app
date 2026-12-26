const PATHS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  previous: "M6 5h2v14H6zM20 5v14L9 12z",
  next: "M16 5h2v14h-2zM4 5v14l11-7z",
  book: "M5 4h6a2 2 0 0 1 1 .3A2 2 0 0 1 13 4h6v15h-6l-1 1-1-1H5zm2 2v11h4V6zm6 0v11h4V6z",
  letters:
    "M4 18 9 5h2l5 13h-2.200l-1.200-3.300H7.400L6.200 18zm4.100-5.200h3.800L10 7.600zM17 9h4v2h-4z",
  sound: "M4 9v6h4l5 4V5L8 9zM16 8.500a5 5 0 0 1 0 7z",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0 fill-current" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
