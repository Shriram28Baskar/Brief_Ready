'use client';
import { useMemo } from 'react';
import { FIELD_LABELS } from '@/core/display';
import type { LedgerItem } from '@/core/types';
import { buildRuns } from './highlight';
import { descId } from './ItemCard';
import { STATUS_META } from './labels';

export const markId = (id: string) => `mark-${id.replace(/[^\w-]/gu, '_')}`;

interface Props {
  text: string;
  items: readonly LedgerItem[];
  numbers: ReadonlyMap<string, number>;
  focusedId: string | null;
  onSelect: (id: string) => void;
}

/** The client's text with each item's value highlighted; the focused item's quote is lightly shaded. */
export function SourceText({ text, items, numbers, focusedId, onSelect }: Props) {
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const marks = useMemo(
    () => items.filter((i) => i.valueSpan && i.status !== 'missing').map((i) => ({ id: i.id, start: i.valueSpan!.start, end: i.valueSpan!.end })),
    [items],
  );
  const focused = focusedId ? byId.get(focusedId) : undefined;
  const runs = useMemo(() => buildRuns(text.length, marks, focused?.quoteSpan ?? null), [text.length, marks, focused]);

  // The number goes after the last run of each item; the anchor id on the first.
  const lastRun = new Map<string, number>();
  const firstRun = new Map<string, number>();
  runs.forEach((r, idx) => r.ids.forEach((id) => {
    lastRun.set(id, idx);
    if (!firstRun.has(id)) firstRun.set(id, idx);
  }));

  return (
    <>
      <div className="src-text text-[0.95rem]">
        {runs.map((r, idx) => {
          const chunk = text.slice(r.start, r.end);
          if (r.ids.length === 0) {
            return r.inQuote ? <span key={idx} className="src-quote">{chunk}</span> : <span key={idx}>{chunk}</span>;
          }
          // Unclear wins the colour when values overlap, so doubt is never hidden.
          const primary = r.ids.map((id) => byId.get(id)!).sort((a, b) => (a.status === 'unclear' ? -1 : b.status === 'unclear' ? 1 : 0))[0];
          const isFocused = r.ids.includes(focusedId ?? '');
          const anchorFor = r.ids.find((id) => firstRun.get(id) === idx);
          const endsHere = r.ids.filter((id) => lastRun.get(id) === idx);
          return (
            <mark
              key={idx}
              className={`hl hl-${primary.status} ${isFocused ? 'hl-focused' : ''} ${r.inQuote ? 'src-quote' : ''}`}
            >
              <button
                type="button"
                id={anchorFor ? markId(anchorFor) : undefined}
                className="hl-btn"
                aria-describedby={r.ids.map(descId).join(' ')}
                onClick={() => onSelect(primary.id)}
              >
                {chunk}
              </button>
              {endsHere.map((id) => (
                <span key={id} className="hl-num" aria-hidden="true">
                  {numbers.get(id)}
                </span>
              ))}
            </mark>
          );
        })}
      </div>
      {/* Short descriptions read by screen readers when a highlight is focused. */}
      <div hidden>
        {items
          .filter((i) => i.valueSpan)
          .map((i) => (
            <span key={i.id} id={descId(i.id)}>
              Item {numbers.get(i.id)}: {FIELD_LABELS[i.field]}, {STATUS_META[i.status].label}. {i.reason}
            </span>
          ))}
      </div>
    </>
  );
}
