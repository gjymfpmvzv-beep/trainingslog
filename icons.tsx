/** Eigene schlichte Linien-Icons (24×24, Strich). */
const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.8V20h5v-5.5h3V20h5V9.8',
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  food: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 2-2 6 0 8v10',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c1.3-4 4.4-6 8-6s6.7 2 8 6',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  play: 'M8 5v14l11-7L8 5Z',
  check: 'M5 12.5 10 17 19 7',
  steps: 'M8 3c1.7 0 2.5 2 2.3 4.5-.2 2.3-1 3.5-2.3 3.5S5.9 9.8 5.7 7.5C5.5 5 6.3 3 8 3ZM6 14h4.5l-.4 3a2.2 2.2 0 0 1-4.3-.2L6 14ZM16 8c1.7 0 2.5 2 2.3 4.5-.2 2.3-1 3.5-2.3 3.5s-2.1-1.2-2.3-3.5C13.5 10 14.3 8 16 8ZM14 19h4.5l-.4 2a2.2 2.2 0 0 1-4.3-.2L14 19Z',
  scale: 'M5 4h14l1 16H4L5 4ZM9 10a3 3 0 0 1 6 0M12 10l1.5-2',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  shield: 'M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6l-7-3ZM9 12l2 2 4-4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6',
  plus: 'M12 5v14M5 12h14',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
  chevron: 'M9 6l6 6-6 6',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2ZM10 20a2 2 0 0 0 4 0',
} as const;

export type IconName = keyof typeof P;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}
