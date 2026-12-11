'use client';
/**
 * Reply tab (spec §7.5, M10): paste the client's answer → Update → "What changed", grouped by
 * transition, with Undo per change and Undo all. The merge itself is core/ledger.ts.
 */
import { useId, useState } from 'react';
import { FIELD_LABELS, withoutFieldLabel } from '@/core/display';
import type { ReplyChange } from '@/core/ledger';
import type { DocId } from '@/core/types';
import { STATUS_META } from './labels';
import { LocateIcon, NoteIcon, StatusMark } from './marks';
import { validateInput } from './input-check';
import type { ReplyRecord } from './use-ledger';

export const replyLabel = (doc: DocId) => `Reply ${doc.slice('reply-'.length)}`;

const ACTION = 'inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[0.95rem] font-medium text-ink-muted hover:bg-quote-bg hover:text-ink';

/** Group title for a change: what happened to the field, in words. */
function transition(c: ReplyChange): string {
  switch (c.kind) {
    case 'confirmed_by_reply': return `${STATUS_META[c.from ?? 'missing'].label} → Confirmed`;
    case 'status_changed': return `${STATUS_META[c.from ?? 'missing'].label} → Unclear (new words)`;
    case 'superseded': return 'Replaced by the reply';
    case 'conflict': return 'Conflict raised → both Unclear';
    case 'created': return `New · ${STATUS_META[c.to].label}`;
    case 'change_request': return 'Change request — not in the agreed scope';
  }
}

interface Props {
  replies: readonly ReplyRecord[];
  busy: boolean;
  /** true when the reply was merged; otherwise the line to show (e.g. the same reply twice). */
  onUpdate: (text: string) => Promise<true | string>;
  onUndo: (doc: DocId, changeId: string) => void;
  onUndoAll: (doc: DocId) => void;
  onShowInText: (itemId: string) => void;
}

export function ReplyPanel({ replies, busy, onUpdate, onUndo, onUndoAll, onShowInText }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ids = { text: useId(), error: useId(), hint: useId() };
  const next = replies.length + 1;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateInput(text);
    if (!check.ok) return setError(check.message.replace('request', 'reply'));
    setError(null);
    const r = await onUpdate(text);
    if (r === true) setText('');
    else setError(r);
  };

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet" noValidate>
        <div className="border-b border-sheet-edge px-5 py-3 sm:px-6">
          <label htmlFor={ids.text} className="font-display text-2xl">
            Client’s reply{replies.length > 0 ? ` (${replyLabel(`reply-${next}`)})` : ''}
          </label>
          <p id={ids.hint} className="text-[0.95rem] text-ink-muted">
            Paste what the client answered. Only their new words can confirm a point; your notes stay labelled.
          </p>
        </div>
        <textarea
          id={ids.text}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={5}
          spellCheck={false}
          aria-describedby={error ? `${ids.hint} ${ids.error}` : ids.hint}
          aria-invalid={error ? true : undefined}
          placeholder="e.g. 5 pages, I will send the content, need it by 20 Dec…"
          className="ruled sheet-text block min-h-[calc(var(--sheet-line)*5)] w-full resize-y border-0 py-0 pl-[calc(var(--gutter)+1rem)] pr-5 text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none sm:pr-6"
        />
        {error && (
          <p id={ids.error} className="flex items-center gap-2 border-t border-sheet-edge bg-quote-bg px-5 py-3 font-semibold sm:px-6">
            <NoteIcon className="size-5 shrink-0" />
            {error}
          </p>
        )}
        <div className="flex justify-end border-t border-sheet-edge px-5 py-3 sm:px-6">
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 rounded-lg bg-shell px-8 font-display text-[1.35rem] text-shell-ink shadow-sheet hover:bg-shell/90 disabled:cursor-progress disabled:opacity-80 max-sm:w-full"
          >
            {busy ? 'Marking…' : 'Update'}
          </button>
        </div>
      </form>

      {[...replies].reverse().map((r) => (
        <ReplyChanges key={r.doc} reply={r} onUndo={onUndo} onUndoAll={onUndoAll} onShowInText={onShowInText} />
      ))}
    </div>
  );
}

function ReplyChanges({ reply, onUndo, onUndoAll, onShowInText }: { reply: ReplyRecord } & Pick<Props, 'onUndo' | 'onUndoAll' | 'onShowInText'>) {
  const label = replyLabel(reply.doc);
  const headingId = `changes-${reply.doc}`;
  const groups = new Map<string, ReplyChange[]>();
  for (const c of reply.changes) groups.set(transition(c), [...(groups.get(transition(c)) ?? []), c]);

  return (
    <section aria-labelledby={headingId} data-testid={`changes-${reply.doc}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={headingId} className="text-[1.35rem] leading-tight sm:text-[1.6rem]">
          What changed · {label}
        </h3>
        {reply.changes.length > 0 && (
          <button type="button" onClick={() => onUndoAll(reply.doc)} className="min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-sheet">
            Undo all<span className="sr-only"> changes from {label}</span>
          </button>
        )}
      </div>
      {reply.result.notices.length > 0 && (
        <ul className="mb-3 space-y-1 text-[0.95rem] text-ink-muted">
          {reply.result.notices.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      {reply.changes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-miss-line bg-miss-bg px-4 py-3">
          Nothing in this reply answered an open point. The questions stay as they were.
        </p>
      ) : (
        <div className="space-y-5">
          {[...groups].map(([title, changes]) => (
            <div key={title}>
              <h4 className="mb-2 font-semibold">
                {title} <span className="font-normal text-ink-muted">({changes.length})</span>
              </h4>
              <ul className="divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
                {changes.map((c) => {
                  const now = c.after.at(-1)!;
                  const undone = reply.undone.includes(c.id);
                  return (
                    <li key={c.id} className={`flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3 sm:px-5 ${undone ? 'text-ink-muted' : ''}`}>
                      <StatusMark status={now.status} className={`mt-0.5 size-6 shrink-0 ${now.status === 'confirmed' ? 'text-ok-ink' : 'text-warn-ink'}`} />
                      <div className="min-w-0 flex-1">
                        <p className={undone ? 'line-through decoration-ink-muted/70' : ''}>
                          <span className="font-semibold">{FIELD_LABELS[c.field]}</span> — {withoutFieldLabel(c.field, now.display)}{' '}
                          <span className="text-ink-muted">({STATUS_META[now.status].label})</span>
                        </p>
                        {now.quote && (
                          <p className="font-mono text-[0.95rem] text-ink-muted">“{now.quote}”</p>
                        )}
                        {undone && <p className="text-[0.95rem]">Undone</p>}
                      </div>
                      {!undone && (
                        <div className="flex gap-1">
                          <button type="button" onClick={() => onShowInText(now.id)} className={ACTION}>
                            <LocateIcon className="size-4" />
                            Show<span className="sr-only"> {FIELD_LABELS[c.field]}</span> in text
                          </button>
                          <button type="button" onClick={() => onUndo(reply.doc, c.id)} className={ACTION}>
                            Undo<span className="sr-only"> {FIELD_LABELS[c.field]} change</span>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
