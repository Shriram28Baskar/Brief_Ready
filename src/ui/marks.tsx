/**
 * Authored pen marks (the answer-sheet world's signature) and the few UI icons the app needs.
 * One stroke weight, round caps; marks use pathLength=1 so they can be "drawn" on load.
 */
import type { Status } from '@/core/types';

interface MarkProps {
  className?: string;
  draw?: boolean;
  delayMs?: number;
  title?: string;
}

function Svg({ className = '', draw, delayMs, title, children, viewBox = '0 0 24 24' }: MarkProps & { children: React.ReactNode; viewBox?: string }) {
  return (
    <svg
      viewBox={viewBox}
      className={`pen ${draw ? 'pen-draw' : ''} ${className}`}
      style={delayMs ? ({ '--pen-delay': `${delayMs}ms` } as React.CSSProperties) : undefined}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** A teacher's tick: short down-stroke, long up-stroke with a slight curve. */
export function TickMark(p: MarkProps) {
  return (
    <Svg {...p}>
      <path pathLength={1} d="M3.6 12.9c1.6 1.2 3.1 2.9 4.5 5.2.3.5.9.5 1.2 0C12.1 12.6 15.6 8 20.6 4.3" />
    </Svg>
  );
}

/** A hand-drawn question mark. */
export function QueryMark(p: MarkProps) {
  return (
    <Svg {...p}>
      <path pathLength={1} d="M7.6 8.1c.2-2.6 2.3-4.4 4.8-4.3 2.6.1 4.4 1.9 4.2 4.2-.2 2.4-2.4 3.2-3.6 4.4-.8.8-1.1 1.7-1.1 3.1" />
      <path pathLength={1} d="M11.9 19.6v.4" />
    </Svg>
  );
}

/** A circled blank: an open, slightly overlapping pen circle. */
export function BlankMark(p: MarkProps) {
  return (
    <Svg {...p}>
      <path pathLength={1} d="M13.6 4.2c4.3.6 7.1 4.2 6.3 8.4-.8 4.1-4.6 6.9-8.7 6.3-4.1-.6-6.8-4.3-6.1-8.4.6-3.4 3.3-5.9 6.7-6.3" />
    </Svg>
  );
}

export function StatusMark({ status, ...p }: MarkProps & { status: Status }) {
  if (status === 'confirmed') return <TickMark {...p} />;
  if (status === 'unclear') return <QueryMark {...p} />;
  return <BlankMark {...p} />;
}

export function ArrowLeftIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M19 12H5.5M11 5.8 4.8 12l6.2 6.2" />
    </Svg>
  );
}

/** "Show in text": a pointer to a line on the sheet. */
export function LocateIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M4 7h9M4 12h6M4 17h9" />
      <path d="M15.5 12h5M18 9.5 20.5 12 18 14.5" />
    </Svg>
  );
}

export function NoteIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M12 7.5v5.2" />
      <path d="M12 16.4v.2" />
      <path d="M12 3.6 21 19.4H3z" />
    </Svg>
  );
}

/** Brand mark: a tick inside a pen circle. */
export function BrandMark(p: MarkProps) {
  return (
    <Svg {...p} viewBox="0 0 32 32">
      <path d="M18.2 4.6c6 .8 9.6 5.8 8.6 11.5-1 5.6-6.3 9.4-11.9 8.6-5.6-.8-9.3-5.9-8.4-11.5.8-4.6 4.5-8.1 9.2-8.6" />
      <path d="M10.4 16.6c1.4 1 2.7 2.4 3.8 4.3.3.4.8.4 1 0 2.4-4.6 5.3-8.5 9.4-11.6" />
    </Svg>
  );
}

/** The user's own annotations are "in pencil": a pencil drawn with the pen stroke. */
export function PencilIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M15.4 4.8 19.2 8.6 8.6 19.2 4 20l.8-4.6z" />
      <path d="M13.2 7 17 10.8" />
    </Svg>
  );
}

/** Share: an arrow leaving a tray. */
export function ShareIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M12 15V4" />
      <path d="M8 8l4-4 4 4" />
      <path d="M5 13v6.5h14V13" />
    </Svg>
  );
}

/** Copy: two stacked sheets. */
export function CopyIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M8.5 8.5h10.5v11.5H8.5z" />
      <path d="M15.5 8.5V4H5v11.5h3.5" />
    </Svg>
  );
}

export function ChevronIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </Svg>
  );
}

/** Chat / text document icon for WhatsApp .txt import. */
export function FileTextIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M7 4h7l4 4v12H7z" />
      <path d="M14 4v4h4" />
      <path d="M10 12h5M10 16h5" />
    </Svg>
  );
}

/** Picture frame icon for on-device screenshot OCR. */
export function ImageIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <rect x="4" y="5" width="16" height="14" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="9" cy="10" r="1.2" />
      <path d="m6.5 16.5 4.2-4.2 3 3 2.3-2.3 2 3.5" />
    </Svg>
  );
}

/** Microphone icon for on-device voice transcription. */
export function MicIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <rect x="9.5" y="4" width="5" height="9.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M6.5 11.5a5.5 5.5 0 0 0 11 0" />
      <path d="M12 17v3.5M9 20.5h6" />
    </Svg>
  );
}

/** Chain link icon for stateless client clarification link. */
export function LinkIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.3 6.5" />
      <path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.5-1.5" />
    </Svg>
  );
}

/** Printer / document export icon. */
export function PrintIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M7 9V4.5h10V9" />
      <path d="M6 16H4.5v-5.5a1.5 1.5 0 0 1 1.5-1.5h12a1.5 1.5 0 0 1 1.5 1.5V16H18" />
      <path d="M7 14h10v5.5H7z" />
    </Svg>
  );
}

/** Sun icon for switching to light mode. */
export function SunIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  );
}

/** Crescent moon icon for switching to dark mode. */
export function MoonIcon(p: MarkProps) {
  return (
    <Svg {...p}>
      <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />
    </Svg>
  );
}
