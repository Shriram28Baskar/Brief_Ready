'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { FIELD_LABELS } from '@/core/display';
import type { LedgerItem } from '@/core/types';
import { buildRuns } from './highlight';
import { descId } from './ItemCard';
import { STATUS_META } from './labels';
import { StatusMark } from './marks';

export const markId = (id: string) => `mark-${id.replace(/[^\w-]/gu, '_')}`;

const MARK_INK = { confirmed: 'text-ok-ink', unclear: 'text-warn-ink', missing: 'text-miss-ink' } as const;

interface Props {
  text: string;
  items: readonly LedgerItem[];
  numbers: ReadonlyMap<string, number>;
  focusedId: string | null;
  onSelect: (id: string) => void;
  /** Email quoted history (I3.a): shown dimmed with a label, never highlighted. */
  quoted?: readonly { start: number; end: number }[];
}

export const EARLIER_LABEL = 'Earlier message (quoted) — not counted';

/** [start, end) split at quoted-block edges, each piece flagged. */
function pieces(start: number, end: number, blocks: readonly { start: number; end: number }[]) {
  const cuts = new Set([start, end]);
  for (const b of blocks) for (const x of [b.start, b.end]) if (x > start && x < end) cuts.add(x);
  const xs = [...cuts].sort((a, b) => a - b);
  return xs.slice(0, -1).map((s, k) => ({
    start: s, end: xs[k + 1],
    block: blocks.find((b) => s >= b.start && s < b.end) ?? null,
  }));
}

/**
 * The client's text on a ruled sheet. Each item's value is marker-highlighted, and a pen mark
 * sits in the margin on the line where that value starts (the answer-sheet signature).
 */
export function SourceText({ text, items, numbers, focusedId, onSelect, quoted = [] }: Props) {
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const marked = useMemo(() => items.filter((i) => i.valueSpan && i.status !== 'missing'), [items]);
  const marks = useMemo(() => marked.map((i) => ({ id: i.id, start: i.valueSpan!.start, end: i.valueSpan!.end })), [marked]);
  const focused = focusedId ? byId.get(focusedId) : undefined;
  const runs = useMemo(() => buildRuns(text.length, marks, focused?.quoteSpan ?? null), [text.length, marks, focused]);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  // Place each margin mark on the line of its highlight (DOM only; no state).
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const gutter = gutterRef.current;
    if (!sheet || !gutter) return;
    const place = () => {
      const base = sheet.getBoundingClientRect().top;
      const perLine = new Map<number, number>();
      for (const el of gutter.querySelectorAll<HTMLElement>('[data-gutter-for]')) {
        const anchor = document.getElementById(markId(el.dataset.gutterFor!));
        if (!anchor) continue;
        const rect = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect();
        const line = Math.round(rect.top - base);
        const slot = perLine.get(line) ?? 0;
        perLine.set(line, slot + 1);
        el.style.top = `${line + rect.height / 2}px`;
        el.style.setProperty('--slot', String(slot));
        el.hidden = false;
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [runs]);

  const lastRun = new Map<string, number>();
  const firstRun = new Map<string, number>();
  runs.forEach((r, idx) =>
    r.ids.forEach((id) => {
      lastRun.set(id, idx);
      if (!firstRun.has(id)) firstRun.set(id, idx);
    }),
  );

  return (
    <div className="gutter-scope relative">
      <div ref={gutterRef} aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[var(--gutter)]">
        {marked.map((i, k) => (
          <button
            key={i.id}
            type="button"
            tabIndex={-1}
            hidden
            data-gutter-for={i.id}
            onClick={() => onSelect(i.id)}
            className={`pointer-events-auto absolute flex size-6 -translate-y-1/2 items-center justify-center rounded-full ${MARK_INK[i.status]} ${
              focusedId === i.id ? 'bg-sheet ring-2 ring-ink' : 'hover:bg-quote-bg'
            }`}
            style={{ left: 'calc(0.3rem + var(--slot, 0) * var(--mark-step))' }}
          >
            <StatusMark status={i.status} draw delayMs={120 + k * 90} className="size-5" />
          </button>
        ))}
      </div>

      <div ref={sheetRef} className="ruled sheet-text py-[calc(var(--sheet-line)*0.5)] pl-[calc(var(--gutter)+1rem)] pr-5 sm:pr-7">
        {runs.map((r, idx) => {
          const chunk = text.slice(r.start, r.end);
          if (r.ids.length === 0) {
            if (quoted.length > 0) {
              return pieces(r.start, r.end, quoted).map((p) => (
                <span key={`${idx}:${p.start}`}>
                  {p.block && p.start === p.block.start && (
                    <span className="earlier-label" data-testid="earlier-label">{EARLIER_LABEL}</span>
                  )}
                  <span className={p.block ? 'src-earlier' : r.inQuote ? 'src-quote' : undefined}>{text.slice(p.start, p.end)}</span>
                </span>
              ));
            }
            return r.inQuote ? (
              <span key={idx} className="src-quote">
                {chunk}
              </span>
            ) : (
              <span key={idx}>{chunk}</span>
            );
          }
          // Unclear wins the colour when values overlap, so doubt is never hidden.
          const primary = r.ids.map((id) => byId.get(id)!).sort((a, b) => (a.status === 'unclear' ? -1 : b.status === 'unclear' ? 1 : 0))[0];
          const isFocused = r.ids.includes(focusedId ?? '');
          const anchorFor = r.ids.find((id) => firstRun.get(id) === idx);
          const endsHere = r.ids.filter((id) => lastRun.get(id) === idx);
          return (
            <mark key={idx} className={`hl hl-${primary.status} ${isFocused ? 'hl-focused' : ''}`}>
              {/* An inline span (not <button>, which renders atomic and breaks wrapping) acting as a button. */}
              <span
                role="button"
                tabIndex={0}
                id={anchorFor ? markId(anchorFor) : undefined}
                className="hl-btn"
                aria-describedby={r.ids.map(descId).join(' ')}
                onClick={() => onSelect(primary.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(primary.id);
                  }
                }}
              >
                {chunk}
                {endsHere.map((id, k) => (
                  <span key={id} className="hl-num" aria-hidden="true">
                    {k > 0 ? `,${numbers.get(id)}` : numbers.get(id)}
                  </span>
                ))}
              </span>
            </mark>
          );
        })}
      </div>

      {/* Short descriptions read by screen readers when a highlight is focused. */}
      <div hidden>
        {marked.map((i) => (
          <span key={i.id} id={descId(i.id)}>
            Item {numbers.get(i.id)}: {FIELD_LABELS[i.field]}, {STATUS_META[i.status].label}. {i.reason}
          </span>
        ))}
      </div>
    </div>
  );
}
