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
  course: "M12 3 1 9l11 6 9-4.900V17h2V9zM5 13.200v4L12 21l7-3.800v-4L12 17z",
  home: "M12 3 3 10.500V21h6v-6h6v6h6V10.500z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z",
  eye: "M12 5C6.500 5 2.700 9.400 1.500 12c1.200 2.600 5 7 10.500 7s9.300-4.400 10.500-7C21.300 9.400 17.500 5 12 5zm0 12c-4 0-7-3-8.200-5C5 10 8 7 12 7s7 3 8.200 5c-1.200 2-4.200 5-8.200 5zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff:
    "M12 5C6.500 5 2.700 9.400 1.500 12c1.200 2.600 5 7 10.500 7s9.300-4.400 10.500-7C21.300 9.400 17.500 5 12 5zm0 12c-4 0-7-3-8.200-5C5 10 8 7 12 7s7 3 8.200 5c-1.200 2-4.200 5-8.200 5zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4.700 2.300 3.300 3.700l17 18 1.400-1.400z",
  lock: "M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2 0h6V7a3 3 0 0 0-6 0z",
  check: "m9 16.200-3.500-3.500L4 14.100l5 5 11-11-1.400-1.400z",
  cross:
    "M18.300 7.100 16.900 5.700 12 10.600 7.100 5.700 5.700 7.100l4.900 4.900-4.900 4.900 1.400 1.400 4.900-4.900 4.900 4.900 1.400-1.400-4.900-4.900z",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0 fill-current" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
