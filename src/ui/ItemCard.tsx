'use client';
import type { LedgerItem } from '@/core/types';
import { levelBadge, STATUS_META } from './labels';
import { LocateIcon, StatusMark } from './marks';

export const cardId = (id: string) => `card-${id.replace(/[^\w-]/gu, '_')}`;
export const descId = (id: string) => `desc-${id.replace(/[^\w-]/gu, '_')}`;

const INK = { confirmed: 'text-ok-ink', unclear: 'text-warn-ink', missing: 'text-miss-ink' } as const;

/** The quote with the value marked, both sliced by offsets (never retyped). */
function QuoteWithValue({ item, className = '' }: { item: LedgerItem; className?: string }) {
  const { quote, quoteSpan, valueSpan } = item;
  if (!quote || !quoteSpan) return null;
  const a = valueSpan ? Math.max(0, valueSpan.start - quoteSpan.start) : -1;
  const b = valueSpan ? Math.min(quote.length, valueSpan.end - quoteSpan.start) : -1;
  const inside = valueSpan && valueSpan.doc === quoteSpan.doc && a >= 0 && b > a;
  return (
    <blockquote className={`mt-2 rounded-md bg-quote-bg px-3 py-2 font-mono text-[0.95rem] leading-relaxed ${className}`}>
      {inside ? (
        <>
          {quote.slice(0, a)}
          <mark className={`hl hl-${item.status === 'confirmed' ? 'confirmed' : 'unclear'} font-bold`}>{quote.slice(a, b)}</mark>
          {quote.slice(b)}
        </>
      ) : (
        quote
      )}
    </blockquote>
  );
}

interface Props {
  item: LedgerItem;
  number: number | null;
  focused: boolean;
  showSpeaker: boolean;
  onShowInText: (id: string) => void;
}

/**
 * A margin note: a row in its group's note sheet. Mark + title lead; the status word, reason and
 * how it was found sit under the title. Confirmed quotes are hidden on desktop, where the sheet is
 * beside the notes; Unclear quotes always show, since the user must ask about them.
 */
export function ItemCard({ item, number, focused, showSpeaker, onShowInText }: Props) {
  const meta = STATUS_META[item.status];
  const badge = levelBadge(item);
  const titleId = `${cardId(item.id)}-title`;
  const confirmed = item.status === 'confirmed';

  return (
    <article
      id={cardId(item.id)}
      tabIndex={-1}
      aria-labelledby={titleId}
      data-focused={focused || undefined}
      className={`px-4 py-3.5 sm:px-5 ${focused ? 'bg-quote-bg outline-2 -outline-offset-2 outline-ink' : ''}`}
    >
      <div className="flex items-start gap-3">
        <StatusMark status={item.status} className={`mt-0.5 size-6 shrink-0 ${INK[item.status]}`} />
        <div className="min-w-0 flex-1">
          <h4 id={titleId} className="text-[1.25rem] leading-snug">
            {item.display}
          </h4>
          <p className="mt-0.5 text-[0.95rem] text-ink-muted">
            <span className={`font-semibold ${INK[item.status]}`}>{meta.label}</span>
            {' · '}
            {item.reason}
            {badge && <span title="How this item was found and checked"> · {badge}</span>}
          </p>
          <QuoteWithValue item={item} className={confirmed ? 'lg:hidden' : ''} />
          {showSpeaker && item.speaker && <p className="mt-1 text-[0.95rem] text-ink-muted">— said by {item.speaker}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {number !== null && (
            <span
              className="flex size-7 items-center justify-center rounded-full border-[1.5px] border-ink-muted text-[0.95rem] font-semibold text-ink-muted"
              aria-label={`Item ${number}`}
            >
              {number}
            </span>
          )}
          {item.valueSpan && item.status !== 'missing' && (
            <button
              type="button"
              onClick={() => onShowInText(item.id)}
              className="-mr-2 inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[0.95rem] font-semibold hover:bg-quote-bg"
            >
              <LocateIcon className="size-5" />
              Show in text<span className="sr-only">: {item.value}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
