'use client';
/**
 * The scope agreement on the Brief tab (Round 3, I1.a–c): ask the client to confirm, then the
 * client's own "yes" (or the user's mark) turns the draft into the agreed scope.
 * The message is built in core/scope.ts from Confirmed client words and labelled user text only.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CopyFormat, Lang } from '@/core/questions';
import { buildSignOff } from '@/core/scope';
import type { SignOffDoc } from '@/core/signoff';
import type { LedgerItem, ProjectType, ScopeAgreement } from '@/core/types';
import { copyText, selectText } from './copy';
import { CopyIcon, ChevronIcon, TickMark } from './marks';
import { Segmented } from './Segmented';
import { SignOffButton } from './SignOffSheet';

const FORMATS: readonly { value: CopyFormat; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'plain', label: 'Plain' },
];
const LANGS: readonly { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
];

/** "12 Dec" in the user's own calendar. */
export const dayLabel = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

interface Props {
  agreement: ScopeAgreement;
  items: readonly LedgerItem[];
  projectType: ProjectType;
  format: CopyFormat;
  onFormat: (f: CopyFormat) => void;
  lang: Lang;
  onLang: (l: Lang) => void;
  /** The message was copied: the draft is now sent to the client. */
  onSent: () => void;
  onMarkAgreed: () => void;
  onUndoAgreement: () => void;
  onPasteReply: () => void;
  announce: (message: string) => void;
  /** The Scope-Locked Sign-Off once agreed (core/signoff.ts). */
  signOff?: SignOffDoc | null;
}

const PRIMARY = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-shell-edge bg-shell px-4 font-semibold text-shell-ink shadow-sheet hover:bg-shell/90';
const SECONDARY = 'inline-flex min-h-11 items-center rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg';
const LINK = 'inline-flex min-h-11 items-center rounded-md px-2 font-semibold underline decoration-ink-muted underline-offset-4 hover:bg-quote-bg';

export function AgreementCard(p: Props) {
  const { agreement: a } = p;
  const message = useMemo(() => buildSignOff(p.items, p.projectType, p.format, p.lang), [p.items, p.projectType, p.format, p.lang]);
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [open, setOpen] = useState(false);
  const preRef = useRef<HTMLPreElement | null>(null);
  useEffect(() => {
    if (fallback) selectText(preRef.current);
  }, [fallback]);

  const ask = async () => {
    const ok = await copyText(message);
    if (!ok) {
      setFallback(true);
      p.announce('Your browser blocked the clipboard. The message is selected below; press Ctrl+C to copy it.');
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      p.announce('Copied the message asking the client to confirm. Paste their reply in the Reply tab.');
    }
    if (a.state === 'draft') p.onSent();
  };

  if (a.state === 'agreed') {
    return (
      <section aria-labelledby="agreement-heading" data-testid="agreement" className="rounded-lg border-2 border-ok-line bg-sheet px-5 py-4 shadow-sheet sm:px-6 print-brief:hidden">
        <h2 id="agreement-heading" className="flex items-center gap-2 text-[1.35rem] leading-tight">
          <TickMark className="size-6 shrink-0 text-ok-ink" />
          {a.by === 'client' ? 'The client agreed to this scope' : 'You marked this scope as agreed'}
        </h2>
        {a.by === 'client' && a.agreedQuote && <p className="mt-1 font-mono text-[0.95rem]">“{a.agreedQuote}” · {dayLabel(a.agreedAt)}</p>}
        <p className="mt-1">From now on, a reply that adds or changes something shows up as a change request, and nothing in the agreed scope changes until you accept it.</p>
        {p.signOff && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SignOffButton doc={p.signOff} className={PRIMARY} announce={p.announce} />
          </div>
        )}
        <button type="button" onClick={p.onUndoAgreement} className={`${LINK} -ml-2 mt-1`}>Undo agreement</button>
      </section>
    );
  }

  return (
    <section aria-labelledby="agreement-heading" data-testid="agreement" className="rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet sm:px-6 print-brief:hidden">
      <h2 id="agreement-heading" className="text-[1.35rem] leading-tight">
        {a.state === 'sent' ? 'Waiting for the client’s yes' : 'Get the client’s yes on this scope'}
      </h2>
      <p className="mt-1">
        {a.state === 'sent'
          ? `You sent it on ${dayLabel(a.sentAt)}. Paste their reply: a plain “yes” makes this the agreed scope.`
          : 'Send them what you have. Their “yes” makes it the agreed scope, and later “small changes” are caught as change requests.'}
      </p>
      <details className="group mt-3 rounded-md border border-sheet-edge" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-3 font-semibold hover:bg-quote-bg [&::-webkit-details-marker]:hidden">
          <ChevronIcon className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          See or change the message
        </summary>
        {/* Rendered only when open, so its text and choices are not read twice on the page. */}
        {open && (
          <div className="border-t border-sheet-edge px-3 py-2">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Segmented legend="Send as" options={FORMATS} value={p.format} onChange={p.onFormat} />
              <Segmented legend="Language" options={LANGS} value={p.lang} onChange={p.onLang} />
            </div>
            <pre data-testid="signoff-message" className="mt-2 whitespace-pre-wrap font-sans">{message}</pre>
          </div>
        )}
      </details>
      {fallback && (
        <pre ref={preRef} tabIndex={-1} aria-label="Message to copy" className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-sheet-edge px-3 py-2 font-sans">
          {message}
        </pre>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {a.state === 'sent' && <button type="button" onClick={p.onPasteReply} className={PRIMARY}>Paste their reply</button>}
        <button type="button" onClick={() => void ask()} className={a.state === 'sent' ? SECONDARY : PRIMARY}>
          <CopyIcon className="size-5" />
          {copied ? 'Copied' : a.state === 'sent' ? 'Copy the message again' : 'Ask the client to confirm'}
        </button>
        <button type="button" onClick={p.onMarkAgreed} className={LINK}>Mark as agreed</button>
      </div>
    </section>
  );
}
