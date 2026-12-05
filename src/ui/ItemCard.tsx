'use client';
import { FIELD_LABELS } from '@/core/display';
import type { LedgerItem } from '@/core/types';
import { levelBadge, STATUS_META } from './labels';

export const cardId = (id: string) => `card-${id.replace(/[^\w-]/gu, '_')}`;
export const descId = (id: string) => `desc-${id.replace(/[^\w-]/gu, '_')}`;

const STATUS_PILL: Record<LedgerItem['status'], string> = {
  confirmed: 'bg-ok-mark text-ok-ink',
  unclear: 'bg-warn-mark text-warn-ink',
  missing: 'bg-miss-bg text-miss-ink ring-1 ring-miss-line',
};

/** The quote with the value in bold, both sliced by offsets (never retyped). */
function QuoteWithValue({ item }: { item: LedgerItem }) {
  const { quote, quoteSpan, valueSpan } = item;
  if (!quote || !quoteSpan) return null;
  const a = valueSpan ? Math.max(0, valueSpan.start - quoteSpan.start) : -1;
  const b = valueSpan ? Math.min(quote.length, valueSpan.end - quoteSpan.start) : -1;
  const inside = valueSpan && valueSpan.doc === quoteSpan.doc && a >= 0 && b > a;
  return (
    <blockquote className="quote-block mt-3 rounded-r px-3 py-2 text-sm leading-relaxed">
      {inside ? (
        <>
          {quote.slice(0, a)}
          <strong className="font-bold">{quote.slice(a, b)}</strong>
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

export function ItemCard({ item, number, focused, showSpeaker, onShowInText }: Props) {
  const meta = STATUS_META[item.status];
  const badge = levelBadge(item);
  const missing = item.status === 'missing';
  const label = FIELD_LABELS[item.field];
  const titleId = `${cardId(item.id)}-title`;

  return (
    <article
      id={cardId(item.id)}
      tabIndex={-1}
      aria-labelledby={titleId}
      data-focused={focused || undefined}
      className={`rounded-md ${missing ? 'px-4 py-3' : 'p-4'} shadow-[0_1px_0_var(--rule)] transition-shadow ${
        missing ? 'card-missing' : 'border border-rule bg-paper-raised'
      } ${focused ? 'ring-2 ring-ink' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${STATUS_PILL[item.status]}`}>
          <span aria-hidden="true">{meta.icon}</span>
          {meta.label}
        </span>
        <span className="font-medium text-ink-muted">{label}</span>
        {number !== null && (
          <span className="ml-auto font-mono text-xs text-ink-muted" aria-label={`Item ${number}`}>
            #{number}
          </span>
        )}
      </div>

      <h4 id={titleId} className={`mt-2 font-serif font-semibold leading-snug ${missing ? 'text-base' : 'text-lg'}`}>
        {item.display}
      </h4>

      <QuoteWithValue item={item} />
      {showSpeaker && item.speaker && <p className="mt-1 text-xs text-ink-muted">— {item.speaker}</p>}

      <p className={`text-sm text-ink-muted ${missing ? 'mt-1' : 'mt-2'}`}>{item.reason}</p>

      {(badge || item.valueSpan) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {badge && (
            <span className="rounded border border-rule px-2 py-0.5 font-mono text-xs text-ink-muted" title="How this item was found and checked">
              {badge}
            </span>
          )}
          {item.valueSpan && (
            <button
              type="button"
              onClick={() => onShowInText(item.id)}
              className="ml-auto min-h-11 rounded-md px-3 text-sm font-medium underline decoration-rule underline-offset-4 hover:decoration-ink"
            >
              Show in text<span className="sr-only">: {item.value}</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}
