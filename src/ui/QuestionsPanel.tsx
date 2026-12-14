'use client';
import { useId, useRef, useState } from 'react';
import { buildFillPayload } from '@/core/fill';
import { formatQuestions, type CopyFormat, type Lang } from '@/core/questions';
import type { FieldKey, Question } from '@/core/types';
import { copyText, selectText, shareText } from './copy';
import { useCanShare } from './hooks';
import { PencilNote } from './ItemCard';
import { CopyIcon, LinkIcon, NoteIcon, ShareIcon } from './marks';
import { Segmented } from './Segmented';
import { fillUrl, newFillRef } from './fill-link';
import type { QuestionPatch } from './use-ledger';

const FORMATS: readonly { value: CopyFormat; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'plain', label: 'Plain' },
];
const FORMAT_NAME: Record<CopyFormat, string> = { whatsapp: 'WhatsApp message', email: 'email', plain: 'plain text' };
const LANGS: readonly { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
];
const WHY: Record<Question['why'], string> = {
  price: 'affects your price',
  deadline: 'affects the deadline',
  scope: 'affects the scope',
  responsibility: 'decides who does what',
};
const MAX_QUESTION_TEXT = 300;

export const questionId = (n: number) => `question-${n}`;

/** `n` is the number in the copied message (selected questions only); null when left out. */
function QuestionRow({ q, n, lang, answered, onChange }: { q: Question; n: number | null; lang: Lang; answered: boolean; onChange: (patch: QuestionPatch) => void }) {
  const which = n ? `question ${n}` : 'this question';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const uid = useId();
  const text = q.userText ?? q.text[lang];

  const close = () => {
    setEditing(false);
    setError(null);
    requestAnimationFrame(() => openerRef.current?.focus());
  };
  const save = () => {
    const t = draft.replace(/\s+/gu, ' ').trim(); // one line, like the message it goes into
    if (!t) return setError('Type a question first, or cancel.');
    if (t.length > MAX_QUESTION_TEXT) return setError(`Keep it under ${MAX_QUESTION_TEXT} characters.`);
    onChange({ userText: t === q.text[lang] ? undefined : t });
    close();
  };

  return (
    <li id={n ? questionId(n) : undefined} tabIndex={-1} className={`flex items-start gap-3 px-4 py-3.5 sm:px-5 ${q.selected ? '' : 'text-ink-muted'}`}>
      <label className="relative -my-2.5 -ml-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={q.selected}
          onChange={(e) => onChange({ selected: e.target.checked })}
          aria-labelledby={`${uid}-n ${uid}-text`}
          className="size-5 cursor-pointer accent-stamp"
        />
      </label>
      <span id={`${uid}-n`} className="w-7 shrink-0 text-right font-display text-[1.25rem] leading-snug">
        {n ? (
          <>
            <span className="sr-only">Question </span>
            {n}.
          </>
        ) : (
          <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">Left out:</span>
          </>
        )}
      </span>
      <div className="min-w-0 flex-1">
        {editing ? (
          <div>
            <label htmlFor={`${uid}-box`} className="block text-[0.95rem] font-semibold">
              Your wording
            </label>
            <textarea
              id={`${uid}-box`}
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
              aria-describedby={error ? `${uid}-err` : undefined}
              className="mt-1 block w-full resize-y rounded-md border border-sheet-edge bg-sheet px-3 py-2 text-ink focus-visible:border-ink"
            />
            {error && (
              <p id={`${uid}-err`} className="mt-1.5 flex items-center gap-1.5 text-[0.95rem] font-semibold text-ink">
                <NoteIcon className="size-5 shrink-0" />
                {error}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={save} className="min-h-11 rounded-md border border-shell-edge bg-shell px-4 font-semibold text-shell-ink hover:bg-shell/90">
                Save
              </button>
              <button type="button" onClick={close} className="min-h-11 rounded-md border border-sheet-edge px-4 font-semibold text-ink hover:border-ink">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            {q.userText ? (
              <PencilNote label="Edited by you" text={q.userText} />
            ) : (
              <p id={`${uid}-text`} data-testid="question-text" className={q.selected ? 'text-ink' : ''}>
                {text}
              </p>
            )}
            {q.userText && (
              <span id={`${uid}-text`} data-testid="question-text" className="sr-only">
                {q.userText}
              </span>
            )}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.95rem] text-ink-muted">{WHY[q.why]}</p>
              {answered && !q.selected && (
                <p data-testid="unticked-note" className="basis-full text-[0.95rem] text-ink-muted">
                  Unticked because you added an answer — tick it if you want the client to confirm in writing.
                </p>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  ref={openerRef}
                  type="button"
                  onClick={() => {
                    setDraft(text);
                    setEditing(true);
                  }}
                  className="inline-flex min-h-11 items-center rounded-md border border-sheet-edge bg-quote-bg/55 px-3 text-[0.95rem] font-medium text-ink hover:border-ink hover:bg-quote-bg"
                >
                  Edit<span className="sr-only"> {which}</span>
                </button>
                {q.userText && (
                  <button
                    type="button"
                    onClick={() => onChange({ userText: undefined })}
                    className="inline-flex min-h-11 items-center rounded-md border border-sheet-edge bg-quote-bg/55 px-3 text-[0.95rem] font-medium text-ink hover:border-ink hover:bg-quote-bg"
                  >
                    Undo<span className="sr-only"> your wording for {which}</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

interface Props {
  questions: readonly Question[];
  /** Fields where the user typed their own answer (Added/Edited by you). */
  answeredFields: ReadonlySet<FieldKey>;
  onChange: (id: string | readonly string[], patch: QuestionPatch) => void;
  announce: (message: string) => void;
  /** Held by the Review screen so they survive tab switches. */
  format: CopyFormat;
  onFormat: (format: CopyFormat) => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  /** For the client link (Round 3 improvement 2): the brief's Confirmed client lines and the project label. */
  clientLink?: { confirmed: readonly string[]; project: string };
}

/**
 * The question paper: ranked questions in two groups, each one tickable and editable, and the
 * exact message that will be copied, rebuilt live underneath.
 */
export function QuestionsPanel({ questions, answeredFields, onChange, announce, format, onFormat, lang, onLang, clientLink }: Props) {
  const [copied, setCopied] = useState(false);
  const previewRef = useRef<HTMLPreElement | null>(null);
  const message = formatQuestions(questions, format, lang);
  const selectedQs = questions.filter((q) => q.selected);
  const selected = selectedQs.length;
  const hintId = useId();
  const canShareNow = useCanShare();

  const share = async () => {
    if (!message) return;
    const r = await shareText(message);
    if (r === 'shared') announce(`Opened the share sheet with the ${FORMAT_NAME[format]}.`);
    else if (r === 'failed') announce('Sharing did not work. Use Copy message instead.');
  };

  const copy = async () => {
    if (!message) return;
    if (!(await copyText(message))) {
      selectText(previewRef.current);
      return announce('Your browser blocked the clipboard. The message is selected; press Ctrl+C to copy it.');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    announce(`Copied the ${FORMAT_NAME[format]}.`);
  };

  if (questions.length === 0) {
    return (
      <div className="rounded-lg border border-sheet-edge bg-sheet px-5 py-6 shadow-sheet sm:px-6">
        <h2 className="text-2xl">Nothing to ask</h2>
        <p className="mt-1 text-ink-muted">Every checklist point is confirmed or dismissed, so there are no questions to send.</p>
      </div>
    );
  }

  const groups = [
    { key: 'P1', title: 'Before you quote', note: 'Ask these first: they move your quote the most.', qs: questions.filter((q) => q.priority === 'P1') },
    { key: 'P2', title: 'Helpful to know', note: 'Ask these too if the client replies.', qs: questions.filter((q) => q.priority === 'P2') },
  ].filter((g) => g.qs.length > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,1fr)] lg:items-start">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-2xl">Questions to send</h2>
            <p className="text-ink-muted">
              {selected} of {questions.length} selected
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = selected === 0;
              const ids = questions.filter((q) => q.selected !== target).map((q) => q.id);
              if (ids.length === 0) return;
              onChange(ids, { selected: target });
              announce(target ? `Selected all ${questions.length} questions.` : 'Deselected all questions.');
            }}
            className="inline-flex min-h-11 items-center rounded-md border border-sheet-edge bg-sheet px-3 text-[0.95rem] font-semibold text-ink hover:border-ink hover:bg-quote-bg"
          >
            {selected > 0 ? 'Deselect all' : 'Select all'}
          </button>
        </div>

        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`qgroup-${g.key}`}>
            <h3 id={`qgroup-${g.key}`} className="text-[1.35rem] leading-tight sm:text-[1.6rem]">
              {g.title}
            </h3>
            <p className="mb-2 text-[0.95rem] text-ink-muted">{g.note}</p>
            <ol className="divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
              {g.qs.map((q) => {
                const k = selectedQs.indexOf(q);
                const n = k >= 0 ? k + 1 : null;
                return <QuestionRow key={q.id} q={q} n={n} lang={lang} answered={answeredFields.has(q.field)} onChange={(patch) => onChange(q.id, patch)} />;
              })}
            </ol>
          </section>
        ))}
      </div>

      <aside className="min-w-0 space-y-5 lg:sticky lg:top-16">
        <section aria-labelledby="preview-heading" className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
          <header className="space-y-3 border-b border-sheet-edge px-5 py-4 sm:px-6">
            <h3 id="preview-heading" className="text-[1.35rem] leading-tight sm:text-[1.6rem]">
              Message to the client
            </h3>
            <div className="flex flex-wrap gap-x-5 gap-y-2.5">
              <Segmented legend="Format" options={FORMATS} value={format} onChange={onFormat} />
              <Segmented legend="Language" options={LANGS} value={lang} onChange={onLang} />
            </div>
          </header>
          {/* Focusable: a long message scrolls, and keyboard users must be able to scroll it (WCAG 2.1.1). */}
          <pre
            ref={previewRef}
            tabIndex={0}
            aria-label="Message to the client"
            data-testid="message-preview"
            aria-live="off"
            className="max-h-[26rem] overflow-auto whitespace-pre-wrap px-5 py-4 font-sans text-ink sm:px-6"
          >
            {message || <span className="text-ink-muted">Select at least one question to build the message.</span>}
          </pre>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sheet-edge px-5 py-3 sm:px-6">
            <p id={hintId} className="text-[0.95rem] text-ink-muted">
              {message ? (canShareNow ? 'Nothing is sent from here. You paste or share it yourself.' : 'Nothing is sent from here. You paste it yourself.') : 'Copy is off until a question is selected.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copy()}
                disabled={!message}
                aria-describedby={hintId}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-shell-edge bg-shell px-4 font-semibold text-shell-ink shadow-sheet hover:bg-shell/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CopyIcon className="size-5" />
                {copied ? 'Copied' : 'Copy message'}
              </button>
              {canShareNow && (
                <button
                  type="button"
                  onClick={() => void share()}
                  disabled={!message}
                  aria-describedby={hintId}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ShareIcon className="size-5" />
                  Share…
                </button>
              )}
            </div>
          </div>
        </section>

        {clientLink && <ClientLink questions={questions} lang={lang} confirmed={clientLink.confirmed} project={clientLink.project} announce={announce} />}
      </aside>
    </div>
  );
}

/** "Copy client link": the questions travel inside the link (after #); nothing is stored anywhere. */
function ClientLink({ questions, lang, confirmed, project, announce }: {
  questions: readonly Question[]; lang: Lang; confirmed: readonly string[]; project: string; announce: (m: string) => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLParagraphElement | null>(null);
  const hintId = useId();
  const any = questions.some((q) => q.selected);
  const make = async () => {
    const url = await fillUrl(window.location.origin, buildFillPayload(confirmed, project, questions, lang, newFillRef()));
    setLink(url);
    if (await copyText(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      announce('Copied the client link. Send it to the client; paste their reply in the Reply tab.');
    } else {
      requestAnimationFrame(() => selectText(linkRef.current));
      announce('Your browser blocked the clipboard. The link is selected; press Ctrl+C to copy it.');
    }
  };
  return (
    <section aria-labelledby="client-link-heading" data-testid="client-link" className="rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet sm:px-6">
      <h3 id="client-link-heading" className="flex items-center gap-2 text-[1.35rem] leading-tight sm:text-[1.6rem]">
        <LinkIcon className="size-5 shrink-0 text-ink-muted" />
        Or send a link they fill in
      </h3>
      <p id={hintId} className="mt-1">
        The client sees what you have understood and the selected questions, answers on their phone, and sends you a reply to paste in the Reply tab.
        The questions travel inside the link itself: no login, and nothing is stored on any server.
      </p>
      <button
        type="button"
        onClick={() => void make()}
        disabled={!any}
        aria-describedby={hintId}
        className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink px-4 font-semibold hover:bg-quote-bg disabled:cursor-not-allowed disabled:opacity-60"
      >
        <CopyIcon className="size-5" />
        {copied ? 'Copied' : 'Copy client link'}
      </button>
      {link && (
        <p ref={linkRef} tabIndex={-1} data-testid="client-link-url" className="mt-2 break-all font-mono text-[0.95rem] text-ink-muted">{link}</p>
      )}
    </section>
  );
}
