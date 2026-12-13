'use client';
/**
 * Reply tab (spec §7.5, M10): paste the client's answer → Update → "What changed", grouped by
 * transition, with Undo per change and Undo all. The merge itself is core/ledger.ts.
 */
import { useId, useState } from 'react';
import type { Lang } from '@/core/questions';
import { FIELD_LABELS, withoutFieldLabel } from '@/core/display';
import type { ReplyChange } from '@/core/ledger';
import type { DocId, ScopeAgreement } from '@/core/types';
import { copyText } from './copy';
import { STATUS_META } from './labels';
import { CopyIcon, LocateIcon, NoteIcon, StatusMark, TickMark } from './marks';
import { Segmented } from './Segmented';
import { validateInput } from './input-check';
import type { TimelineStep } from '@/core/timeline';
import { TimelinePanel } from './TimelinePanel';
import type { ReplyRecord } from './use-ledger';

export const replyLabel = (doc: DocId) => `Reply ${doc.slice('reply-'.length)}`;

const ACTION = 'inline-flex min-h-11 items-center gap-1.5 rounded-md border border-sheet-edge bg-quote-bg/55 px-2.5 text-[0.95rem] font-medium text-ink hover:border-ink hover:bg-quote-bg';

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

/** The agreed scope as the Reply tab needs it (Round 3, I1). */
export interface ReplyAgreement {
  state: ScopeAgreement['state'];
  /** Replies where a "yes" came with something else. */
  unsureDocs: readonly DocId[];
  /** The reply that carried the client's yes. */
  agreedDoc: DocId | null;
  onMarkAgreed: () => void;
  onAccept: (doc: DocId, changeId: string) => void;
  onUndoAccept: (doc: DocId, changeId: string) => void;
  /** The polite reply to these change requests (core/scope.ts). */
  changeReply: (changes: readonly ReplyChange[]) => string;
  lang: Lang;
  onLang: (l: Lang) => void;
}

const LANGS: readonly { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
];

interface Props {
  replies: readonly ReplyRecord[];
  /** Request → Reply 1 → Reply 2 with diffs (core/timeline.ts). */
  timeline?: readonly TimelineStep[];
  agreement?: ReplyAgreement;
  busy: boolean;
  /** true when the reply was merged; otherwise the line to show (e.g. the same reply twice). */
  onUpdate: (text: string) => Promise<true | string>;
  onUndo: (doc: DocId, changeId: string) => void;
  onUndoAll: (doc: DocId) => void;
  onShowInText: (itemId: string) => void;
}

export function ReplyPanel({ replies, timeline, agreement, busy, onUpdate, onUndo, onUndoAll, onShowInText }: Props) {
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sheet-edge px-5 py-3 sm:px-6">
          <p className="text-[0.95rem] text-ink-muted">Paste WhatsApp, email, or a filled client link reply.</p>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 rounded-lg border border-shell-edge bg-shell px-7 font-sans text-[1.0625rem] font-semibold text-shell-ink shadow-sheet hover:bg-shell/90 disabled:cursor-progress disabled:opacity-80 max-sm:w-full"
          >
            {busy ? 'Marking…' : 'Update'}
          </button>
        </div>
      </form>

      {timeline && <TimelinePanel steps={timeline} />}

      {[...replies].reverse().map((r) => (
        <ReplyChanges key={r.doc} reply={r} latest={r.doc === replies.at(-1)?.doc} agreement={agreement} onUndo={onUndo} onUndoAll={onUndoAll} onShowInText={onShowInText} />
      ))}
    </div>
  );
}

function AgreementOutcome({ reply, agreement }: { reply: ReplyRecord; agreement: ReplyAgreement | undefined }) {
  if (!agreement) return null;
  if (agreement.agreedDoc === reply.doc) {
    return (
      <p data-testid="agreement-outcome" className="mb-3 flex items-center gap-2 rounded-lg border-2 border-ok-line bg-sheet px-4 py-3 font-semibold">
        <TickMark className="size-6 shrink-0 text-ok-ink" />
        The client said yes. This is now the agreed scope.
      </p>
    );
  }
  if (agreement.state === 'agreed' || !agreement.unsureDocs.includes(reply.doc)) return null;
  return (
    <div data-testid="agreement-outcome" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sheet-edge bg-quote-bg px-4 py-2">
      <p className="font-semibold">Couldn’t tell if the client agreed — mark it yourself?</p>
      <button type="button" onClick={agreement.onMarkAgreed} className="min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-sheet">
        Mark as agreed
      </button>
    </div>
  );
}

/** Change requests not yet accepted, with the polite reply to send (I1.e). */
function ChangeReply({ requests, agreement }: { requests: readonly ReplyChange[]; agreement: ReplyAgreement }) {
  const [copied, setCopied] = useState(false);
  const message = agreement.changeReply(requests);
  const copy = async () => {
    if (await copyText(message)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <div data-testid="change-reply" className="mt-3 rounded-lg border border-sheet-edge bg-sheet px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Reply to the client</h4>
        <Segmented legend="Language" options={LANGS} value={agreement.lang} onChange={agreement.onLang} />
      </div>
      <p className="mt-2 whitespace-pre-wrap">{message}</p>
      <button type="button" onClick={() => void copy()} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg">
        <CopyIcon className="size-5" />
        {copied ? 'Copied' : 'Copy reply'}
      </button>
    </div>
  );
}

function ReplyChanges({ reply, latest, agreement, onUndo, onUndoAll, onShowInText }: { reply: ReplyRecord; latest: boolean; agreement: ReplyAgreement | undefined } & Pick<Props, 'onUndo' | 'onUndoAll' | 'onShowInText'>) {
  const label = replyLabel(reply.doc);
  const accepted = new Set((reply.accepted ?? []).map((a) => a.changeId));
  const openRequests = reply.changes.filter((c) => c.kind === 'change_request' && !accepted.has(c.id));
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
            {latest ? 'Undo all' : 'Undo this and later replies'}<span className="sr-only"> changes from {label}</span>
          </button>
        )}
      </div>
      {!latest && reply.changes.length > 0 && (
        <p className="mb-3 text-[0.95rem] text-ink-muted">Single changes can be undone in the latest reply only, so the timeline stays true.</p>
      )}
      {reply.result.notices.length > 0 && (
        <ul className="mb-3 space-y-2">
          {reply.result.notices.map((n) => (
            <li key={n} className="flex items-start gap-2 rounded-lg border border-warn-line/60 bg-warn-mark/35 px-4 py-2 text-[0.95rem]">
              <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      <AgreementOutcome reply={reply} agreement={agreement} />
      {reply.changes.length === 0 ? (
        agreement?.agreedDoc === reply.doc ? null : <p className="rounded-lg border border-dashed border-miss-line bg-miss-bg px-4 py-3">
          Nothing in this reply answered an open point. The questions stay as they were.
        </p>
      ) : (
        <div className="space-y-5">
          {[...groups].map(([title, changes]) => {
            const seenQuotes = new Set<string>();
            return (
              <div key={title}>
                <h4 className="mb-2 font-semibold">
                  {title} <span className="font-normal text-ink-muted">({changes.length})</span>
                </h4>
                <ul className="divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
                  {changes.map((c) => {
                    const now = c.after.at(-1)!;
                    const undone = reply.undone.includes(c.id);
                    const request = c.kind === 'change_request';
                    const isAccepted = accepted.has(c.id);
                    const quote = now.quote && !seenQuotes.has(now.quote) ? now.quote : null;
                    if (now.quote) seenQuotes.add(now.quote);
                    return (
                      <li key={c.id} className={`flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 sm:px-5 ${undone ? 'text-ink-muted' : ''}`}>
                        <StatusMark status={now.status} className={`mt-0.5 size-6 shrink-0 ${now.status === 'confirmed' ? 'text-ok-ink' : 'text-warn-ink'}`} />
                        <div className="min-w-0 flex-1">
                          <p className={undone ? 'line-through decoration-ink-muted/70' : ''}>
                            <span className="font-semibold">{FIELD_LABELS[c.field]}</span> — {withoutFieldLabel(c.field, now.display)}{' '}
                            <span className="text-ink-muted">({STATUS_META[now.status].label})</span>
                          </p>
                          {quote && (
                            <p className="mt-0.5 font-mono text-[0.95rem] text-ink-muted">“{quote}”</p>
                          )}
                          {undone && <p className="text-[0.95rem]">Undone</p>}
                          {isAccepted && <p className="text-[0.95rem] font-semibold text-ok-ink">Accepted into scope</p>}
                        </div>
                        {request && agreement && (
                          <div className="flex gap-1.5">
                            {isAccepted ? (
                              <button type="button" onClick={() => agreement.onUndoAccept(reply.doc, c.id)} className={ACTION}>
                                Undo<span className="sr-only"> accepting {FIELD_LABELS[c.field]}</span>
                              </button>
                            ) : (
                              <button type="button" onClick={() => agreement.onAccept(reply.doc, c.id)} className="inline-flex min-h-11 items-center rounded-md border border-ink px-3 text-[0.95rem] font-semibold hover:bg-quote-bg">
                                Accept into scope<span className="sr-only">: {FIELD_LABELS[c.field]}</span>
                              </button>
                            )}
                          </div>
                        )}
                        {!undone && !request && (
                          <div className="flex gap-1.5">
                            <button type="button" onClick={() => onShowInText(now.id)} className={ACTION}>
                              <LocateIcon className="size-4" />
                              Show<span className="sr-only"> {FIELD_LABELS[c.field]}</span> in text
                            </button>
                            {latest && (
                              <button type="button" onClick={() => onUndo(reply.doc, c.id)} className={ACTION}>
                                Undo<span className="sr-only"> {FIELD_LABELS[c.field]} change</span>
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {agreement && openRequests.length > 0 && <ChangeReply requests={openRequests} agreement={agreement} />}
        </div>
      )}
    </section>
  );
}
