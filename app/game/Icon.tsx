const marks = {
  begin: "M8 5l11 7-11 7z",
  menu: "M3 6h18M3 12h12M3 18h18",
  story: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  sound: "M3 9h4l5-5v16l-5-5H3zM15.5 8.5q3 3.5 0 7M18.5 5q6 7 0 14",
  muted: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  settings: "M12 2l2 .4.7 2.1 2 .9 2-.9 2.2 3.4-1.4 1.7.2 2.4 1.8 1.3-1.2 3.8h-2.4l-1.7 1.5-.1 2.4-4.1 1-1.4-1.8-2.2-.4-1.9 1.1-3-3 1-2.1-.6-2-2.1-.9.2-4.2L4 8l1.1-2-.6-2 3.7-1.7 1.5 1.3zM15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0",
  close: "M5 5l14 14M5 19L19 5",
  save: "M5 3h14v18l-7-4-7 4z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  check: "M3 12l6 6L21 5",
  clue: "M19 10A8 8 0 1 1 3 10a8 8 0 0 1 16 0M16.5 16l5 5M8 10l3-3 3 3-3 3z",
  eye: "M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  users: "M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2q0-5 8-5t8 5v2M18 4q5 4 0 7m1 3q4 1 4 6",
  hand: "M3 6l4 15 13-4-4-15zM8 11l3-4 4 3-2 5zM18 4l3 1 1 13-12 4",
  quill: "M3 22 16 8M7 18C5 9 16 2 22 2l-2 8-5 2 3 1q-4 6-11 5M3 22h18",
  note: "M4 7V3h16v18H4v-2M2 8h4m-4 4h4m-4 4h4M10 8h6m-6 4h6m-6 4h3",
  rules: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3v.3",
  coin: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 8l3 4-3 4-3-4z",
  clock: "M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6l4 2M10 1h4",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  pause: "M8 5v14M16 5v14",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 17l3-7 7-3-3 7zM10 10l4 4",
  warning: "M12 3 1 21h22zM12 9v5m0 3v.5",
  home: "M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9",
  voice: "M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4",
  rewind: "M5 5v5h5M5 10a8 8 0 1 1 1 7",
  reset: "M4 8a9 9 0 1 1 0 8M4 3v5h5M12 7v5l4 2",
  dice: "M3 3h18v18H3zM8 8v.4m4 3v.4m4 3.6v.4",
  mask: "M2 4l10 3 10-3-2 10-8 6-8-6zM6 10l4 2m8-2-4 2",
  star: "M12 1l2 9 9 2-9 2-2 9-2-9-9-2 9-2z",
  key: "M14 11a5 5 0 1 0-1-1L2 20l2 2 3-3 2 1 2-2-1-2z",
  link: "M9 8l2-2a5 5 0 1 1 7 7l-2 2M15 16l-2 2a5 5 0 1 1-7-7l2-2M8 16l8-8",
};
export type SymbolName = keyof typeof marks;

export function Icon({ name, size = 21 }: { name: SymbolName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <path d={marks[name]} />
  </svg>;
}
