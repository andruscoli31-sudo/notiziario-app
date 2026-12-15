const PATHS = {
  feed: 'M4 5h16v4H4zM4 11h16v2H4zM4 15h10v2H4z',
  sections: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  map: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
  saved: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z',
  bulletins: 'M5 4h14v16H5zM8 8h8v2H8zM8 12h8v2H8zM8 16h5v2H8z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 5v-2l-2.1-.6a7 7 0 0 0-.7-1.7l1.1-1.9-1.4-1.4-1.9 1.1a7 7 0 0 0-1.7-.7L13 3h-2l-.6 2.1a7 7 0 0 0-1.7.7L6.8 4.7 5.4 6.1l1.1 1.9a7 7 0 0 0-.7 1.7L3.7 10.3v2l2.1.6c.2.6.4 1.2.7 1.7l-1.1 1.9 1.4 1.4 1.9-1.1c.5.3 1.1.5 1.7.7L11 21h2l.6-2.1c.6-.2 1.2-.4 1.7-.7l1.9 1.1 1.4-1.4-1.1-1.9c.3-.5.5-1.1.7-1.7z',
  share: 'M18 16a3 3 0 0 0-2.4 1.2l-6.3-3.6a3 3 0 0 0 0-3.2l6.3-3.6A3 3 0 1 0 15 5.4L8.7 9a3 3 0 1 0 0 6l6.3 3.6A3 3 0 1 0 18 16z',
  back: 'M15 5l-7 7 7 7',
  close: 'M5 5l14 14M19 5L5 19',
  plus: 'M12 5v14M5 12h14',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  filter: 'M3 5h18l-7 8v6l-4-2v-4z',
} as const;

export type IconName = keyof typeof PATHS;
const STROKE: IconName[] = ['back', 'close', 'plus', 'external'];

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const stroke = STROKE.includes(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill={stroke ? 'none' : 'currentColor'} stroke={stroke ? 'currentColor' : 'none'}
      strokeWidth={stroke ? 2 : 0} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
