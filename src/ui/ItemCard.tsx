'use client';
import { useId, useRef, useState } from 'react';
import { MAX_USER_TEXT, type EditResult } from '@/core/ledger';
import { howChecked } from '@/core/trace';
import { TRANSCRIPT_TAG } from '@/core/transcripts';
import type { LedgerItem } from '@/core/types';
import { levelBadge, STATUS_META } from './labels';
import { ChevronIcon, LocateIcon, NoteIcon, PencilIcon, QueryMark, StatusMark, TickMark } from './marks';

export const cardId = (id: string) => `card-${id.replace(/[^\w-]/gu, '_')}`;
export const descId = (id: string) => `desc-${id.replace(/[^\w-]/gu, '_')}`;

const INK = { confirmed: 'text-ok-ink', unclear: 'text-warn-ink', missing: 'text-miss-ink' } as const;
const EDIT_ERRORS: Record<Exclude<EditResult, { ok: true }>['error'], string> = {
  empty: 'Type something first, or cancel.',
  too_long: `Keep it under ${MAX_USER_TEXT} characters.`,
  not_allowed: 'This note can’t be changed.',
};
const ACTION = 'inline-flex min-h-11 items-center rounded-md px-2.5 text-[0.95rem] font-medium text-ink-muted hover:bg-quote-bg hover:text-ink';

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

/** The user's own words, written "in pencil" so they never read as the client's. */
export function PencilNote({ label, text, className = '' }: { label: string; text: string; className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-ink-muted ${className}`}>
      <PencilIcon className="mt-0.5 size-5 shrink-0" />
      <span>
        <span className="font-semibold">{label}:</span> <span className="text-ink underline decoration-ink-muted decoration-dotted underline-offset-4">{text}</span>
      </span>
    </p>
  );
}

/** "How this was checked" (spec S6): each layer the note went through, in plain words. */
function CheckTrace({ item, id }: { item: LedgerItem; id: string }) {
  return (
    <ol id={id} className="mt-2 space-y-1.5 rounded-md border border-sheet-edge px-3 py-2.5 text-[0.95rem]">
      {howChecked(item).map((s) => (
        <li key={s.label} className="flex items-start gap-2">
          {s.ok === true && <TickMark className="mt-0.5 size-5 shrink-0 text-ok-ink" title="Passed" />}
          {s.ok === false && <QueryMark className="mt-0.5 size-5 shrink-0 text-warn-ink" title="Flagged" />}
          {s.ok === null && <span aria-hidden="true" className="mt-2 ml-1.5 mr-1.5 size-2 shrink-0 rounded-full bg-ink-muted" />}
          <span>
            <span className="font-semibold">{s.label}:</span> {s.result}
          </span>
        </li>
      ))}
    </ol>
  );
}

export interface ItemActions {
  onEdit: (id: string, text: string) => EditResult;
  onDismiss: (id: string) => void;
  onDowngrade: (id: string) => void;
  onUndo: (id: string) => void;
}

interface Props extends ItemActions {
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
 * The user's changes are written in pencil under the note and can be undone.
 */
export function ItemCard({ item, number, focused, showSpeaker, onShowInText, onEdit, onDismiss, onDowngrade, onUndo }: Props) {
  const meta = STATUS_META[item.status];
  const badge = levelBadge(item);
  const titleId = `${cardId(item.id)}-title`;
  const confirmed = item.status === 'confirmed';
  const missing = item.status === 'missing';
  const field = item.display;

  const [editing, setEditing] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const uid = useId();
  const boxId = `${uid}-box`;
  const traceId = `${uid}-trace`;
  const errId = `${uid}-err`;

  const open = () => {
    setDraft(item.userText ?? '');
    setError(null);
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setError(null);
    requestAnimationFrame(() => openerRef.current?.focus());
  };
  const save = () => {
    const r = onEdit(item.id, draft);
    if (!r.ok) return setError(EDIT_ERRORS[r.error]);
    close();
  };

  const userLabel = item.userState === 'added' ? 'Added by you' : item.userState === 'edited' ? 'Edited by you' : null;
  const undoable = item.userState === 'edited' || item.userState === 'added' || item.userState === 'downgraded';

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
            {' · '}
            <button
              type="button"
              aria-expanded={tracing}
              aria-controls={traceId}
              onClick={() => setTracing((t) => !t)}
              className="-my-2.5 inline-flex min-h-11 items-center gap-1 rounded-md px-1 align-middle font-medium text-ink-muted underline decoration-dotted underline-offset-4 hover:bg-quote-bg hover:text-ink"
            >
              {badge ? `${badge} · how checked` : 'How checked'}
              <ChevronIcon className={`size-4 transition-transform motion-reduce:transition-none ${tracing ? 'rotate-90' : ''}`} />
            </button>
          </p>
          {item.transcribed && (
            <p data-testid="transcribed-tag" className="mt-1">
              <span className="rounded-sm border border-warn-line/70 bg-warn-mark/45 px-2 py-0.5 text-[0.95rem] font-semibold">
                {TRANSCRIPT_TAG} · {item.transcribed === 'voice' ? 'voice note' : 'screenshot'}
              </span>
            </p>
          )}
          {tracing && <CheckTrace item={item} id={traceId} />}
          <QuoteWithValue item={item} className={confirmed && !userLabel ? 'lg:hidden' : ''} />
          {showSpeaker && item.speaker && <p className="mt-1 text-[0.95rem] text-ink-muted">— said by {item.speaker}</p>}
          {!confirmed && item.questionIds.length === 0 && (
            <p className="mt-1 text-[0.95rem] text-ink-muted">Not among the 7 questions to send; higher-priority ones fill the list.</p>
          )}
          {userLabel && item.userText && !editing && <PencilNote label={userLabel} text={item.userText} className="mt-2" />}

          {editing ? (
            <div className="mt-3">
              <label htmlFor={boxId} className="block text-[0.95rem] font-semibold">
                {missing ? 'What did the client say?' : 'Your wording'}
              </label>
              <textarea
                id={boxId}
                value={draft}
                autoFocus
                rows={2}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    close();
                  }
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errId : undefined}
                className="mt-1 block w-full resize-y rounded-md border border-sheet-edge bg-sheet px-3 py-2 text-ink placeholder:text-ink-muted focus-visible:border-ink"
                placeholder={missing ? 'Only if the client told you elsewhere' : item.value ?? ''}
              />
              {error && (
                <p id={errId} className="mt-1.5 flex items-center gap-1.5 text-[0.95rem] font-semibold text-ink">
                  <NoteIcon className="size-5 shrink-0" />
                  {error}
                </p>
              )}
              <p className="mt-1.5 text-[0.95rem] text-ink-muted">Shown as “{missing ? 'Added' : 'Edited'} by you”, never as the client’s words.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={save} className="min-h-11 rounded-md border border-shell-edge bg-shell px-4 font-semibold text-shell-ink hover:bg-shell/90">
                  Save
                </button>
                <button type="button" onClick={close} className="min-h-11 rounded-md border border-sheet-edge px-4 font-semibold hover:border-ink">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Actions for ${field}`}>
              {item.valueSpan && !missing && (
                <button
                  type="button"
                  onClick={() => onShowInText(item.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md border border-sheet-edge bg-quote-bg/55 px-3 text-[0.95rem] font-semibold text-ink hover:border-ink hover:bg-quote-bg"
                >
                  <LocateIcon className="size-4" />
                  Show in text<span className="sr-only">: {item.value}</span>
                </button>
              )}
              <button ref={openerRef} type="button" onClick={open} className={ACTION}>
                {missing ? 'Add answer' : 'Edit'}
              </button>
              {confirmed && !item.userText && (
                <button type="button" onClick={() => onDowngrade(item.id)} className={ACTION}>
                  <span>
                    Downgrade<span className="max-sm:sr-only"> to Unclear</span>
                  </span>
                </button>
              )}
              <button type="button" onClick={() => onDismiss(item.id)} className={ACTION}>
                Dismiss
              </button>
              {undoable && (
                <button type="button" onClick={() => onUndo(item.id)} className={ACTION}>
                  Undo
                  <span className="sr-only"> your change</span>
                </button>
              )}
            </div>
          )}

        </div>
        {number !== null && (
          <span
            className="flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink-muted text-[0.95rem] font-semibold text-ink-muted"
          >
            <span className="sr-only">Item </span>
            {number}
          </span>
        )}
      </div>
    </article>
  );
}
