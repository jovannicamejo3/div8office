import type { ToolIcon } from "@/lib/tools";

// Line icons from the prototype (docs/design/index.html). 24x24, stroke only.
const TOOL_PATHS: Record<ToolIcon, React.ReactNode> = {
  grid: (<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>),
  bell: (<><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  briefcase: (<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>),
  sign: (<><path d="M4 18c3-6 5-9 7-9s0 6 2 6 3-4 5-4" /><path d="M4 21h16" /></>),
  log: (<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>),
  cam: (<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>),
  list: (<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  calc: (<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2" /></>),
  cal: (<><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>),
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  file: (<><path d="M6 3h8l5 5v13H6z" /><path d="M14 3v5h5" /></>),
  pay: (<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>),
  gear: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>),
};

export function ToolGlyph({ icon }: { icon: ToolIcon }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {TOOL_PATHS[icon]}
    </svg>
  );
}

const UI = {
  menu: <path d="M4 7h16M4 12h16M4 17h10" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: (<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>),
  storm: (<><path d="M7 15a5 5 0 1 1 9.6-2H18a3 3 0 0 1 0 6H8" /><path d="M11 20l-1 2M15 20l-1 2" /></>),
  sound: (<><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16.5 9a4 4 0 0 1 0 6" /></>),
  theme: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
} as const;

export function UiIcon({ name, strokeWidth }: { name: keyof typeof UI; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth ?? 1.8} strokeLinecap="round" strokeLinejoin="round">
      {UI[name]}
    </svg>
  );
}
