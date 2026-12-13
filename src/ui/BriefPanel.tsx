'use client';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  buildBrief, buildChecklist, formatBrief, TRANSCRIBED_LABEL, formatChecklist, formatScopeBoundaries, SCOPE_BOUNDARIES, USER_LABEL, type BriefFormat, type BriefLine,
} from '@/core/brief';
import type { LedgerItem, ProjectType, Question } from '@/core/types';
import { copyText, selectText, shareText } from './copy';
import { useCanShare } from './hooks';
import { CopyIcon, NoteIcon, PencilIcon, PrintIcon, ShareIcon, TickMark } from './marks';
import { Segmented } from './Segmented';

const FORMATS: readonly { value: BriefFormat; label: string }[] = [
  { value: 'markdown', label: 'Markdown' },
  { value: 'plain', label: 'Plain' },
  { value: 'whatsapp', label: 'WhatsApp' },
];
type CopyTarget = 'brief' | 'boundaries' | 'checklist';
const FORMAT_NAME: Record<BriefFormat, string> = { markdown: 'Markdown', plain: 'plain text', whatsapp: 'WhatsApp text' };

interface Props {
  items: readonly LedgerItem[];
  projectType: ProjectType;
  questions: readonly Question[];
  notes: string;
  onNotes: (notes: string) => void;
  onShowInText: (itemId: string) => void;
  onSeeQuestion: (n: number) => void;
  announce: (message: string) => void;
  /** Held by the Review screen so it survives tab switches. */
  format: BriefFormat;
  onFormat: (format: BriefFormat) => void;
  /** The stamp: draft, sent, or agreed (core/scope.ts agreementBanner). */
  banner: string;
  /** True once the scope is agreed (AgreementCard owns the primary PDF Sign-Off button). */
  agreed?: boolean;
  /** The agreement card, shown above the brief. */
  agreement?: ReactNode;
}

function SeeQuestion({ n, onSeeQuestion }: { n: number | null; onSeeQuestion: Props['onSeeQuestion'] }) {
  if (!n) return null;
  return (
    <button
      type="button"
      onClick={() => onSeeQuestion(n)}
      className="inline-flex min-h-11 items-center rounded-md border border-sheet-edge bg-quote-bg/55 px-2.5 text-[0.95rem] font-semibold text-ink hover:border-ink hover:bg-quote-bg print-brief:hidden"
    >
      See question {n}
    </button>
  );
}

function Line({ line, onShowInText, onSeeQuestion }: { line: BriefLine; onShowInText: Props['onShowInText']; onSeeQuestion: Props['onSeeQuestion'] }) {
  const [label, ...rest] = line.text.split(': ');
  const value = rest.join(': ');
  switch (line.kind) {
    case 'template':
      return <p className="text-ink-muted">{line.text}</p>;
    case 'client':
      return (
        <div className="flex items-start gap-2.5">
          <TickMark className="mt-0.5 size-5 shrink-0 text-ok-ink" title="Confirmed" />
          <div className="min-w-0 flex-1">
            <p>
              {value ? <><span className="font-semibold">{label}:</span> {value}</> : line.text}
            </p>
            {line.quote && (
              <button
                type="button"
                onClick={() => onShowInText(line.itemIds[0])}
                className="-mx-1 inline-flex min-h-11 items-center rounded-md px-1.5 py-1 text-left font-mono text-[0.95rem] text-ink-muted hover:bg-quote-bg hover:text-ink"
              >
                <span className="sr-only">Show in text: </span>(client: “{line.quote}”{line.transcribed ? `, ${TRANSCRIBED_LABEL[line.transcribed]}` : ''})
              </button>
            )}
            {line.questionNumber && (
              <div className="mt-1">
                <SeeQuestion n={line.questionNumber} onSeeQuestion={onSeeQuestion} />
              </div>
            )}
          </div>
        </div>
      );
    case 'edited':
    case 'added':
      return (
        <div className="flex items-start gap-2.5">
          <PencilIcon className="mt-0.5 size-5 shrink-0 text-ink-muted" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className="font-semibold">{label}:</span>{' '}
                <span className="underline decoration-ink-muted decoration-dotted underline-offset-4">{value}</span>{' '}
                <span className="text-[0.95rem] font-semibold text-ink-muted">({USER_LABEL[line.kind]})</span>
              </p>
              <SeeQuestion n={line.questionNumber} onSeeQuestion={onSeeQuestion} />
            </div>
          </div>
        </div>
      );
    case 'tbc':
      return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pl-7.5">
          <p>
            <span className="font-semibold">{label}:</span> <span className="blank">{value}</span>
          </p>
          <SeeQuestion n={line.questionNumber} onSeeQuestion={onSeeQuestion} />
        </div>
      );
  }
}

/**
 * The fair copy: a clean sheet with the draft stamp. Client facts carry a tick and their quote,
 * open fields are fill-in blanks that point to their question, the user's own words are in pencil.
 */
export function BriefPanel({ items, projectType, questions, notes, onNotes, onShowInText, onSeeQuestion, announce, format, onFormat, banner, agreed, agreement }: Props) {
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const brief = useMemo(() => ({ ...buildBrief(items, projectType, questions), banner }), [items, projectType, questions, banner]);
  const checklist = useMemo(() => buildChecklist(items, projectType), [items, projectType]);
  const notesId = useId();
  const canShareNow = useCanShare();
  // When the clipboard is blocked, show the exact text that would have been copied, selected.
  const [fallback, setFallback] = useState<string | null>(null);
  const fallbackRef = useRef<HTMLPreElement | null>(null);
  useEffect(() => {
    if (fallback) selectText(fallbackRef.current);
  }, [fallback]);

  const share = async () => {
    const r = await shareText(formatBrief(brief, format, notes));
    if (r === 'shared') announce(`Opened the share sheet with the brief as ${FORMAT_NAME[format]}.`);
    else if (r === 'failed') announce('Sharing did not work. Use Copy brief instead.');
  };

  const copy = async (what: CopyTarget) => {
    const text =
      what === 'brief' ? formatBrief(brief, format, notes) : what === 'boundaries' ? formatScopeBoundaries(brief, format) : formatChecklist(checklist);
    const ok = await copyText(text);
    if (!ok) {
      setFallback(text);
      return announce('Your browser blocked the clipboard. The text is selected below; press Ctrl+C to copy it.');
    }
    setFallback(null);
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000);
    announce(
      what === 'brief' ? `Copied the brief as ${FORMAT_NAME[format]}.`
        : what === 'boundaries' ? `Copied the scope boundaries as ${FORMAT_NAME[format]}.`
          : 'Copied the checklist.',
    );
  };

  const projectSec = brief.sections.find((s) => s.title === 'Project');
  const boundariesSec = brief.sections.find((s) => s.title === SCOPE_BOUNDARIES);
  const specLines = brief.sections.filter((s) => s.title !== 'Project' && s.title !== SCOPE_BOUNDARIES).flatMap((s) => s.lines);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(21rem,1fr)] lg:items-start print-brief:block print-brief:space-y-6">
      <div className="min-w-0 space-y-5">
        {fallback && (
          <div className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet print-brief:hidden">
            <p className="flex items-center gap-2 border-b border-sheet-edge px-5 py-3 font-semibold sm:px-6">
              <NoteIcon className="size-5 shrink-0" />
              Copy blocked by your browser. Press Ctrl+C to copy the selected text.
            </p>
            <pre ref={fallbackRef} tabIndex={-1} aria-label="Text to copy" className="max-h-64 overflow-auto whitespace-pre-wrap px-5 py-3 font-sans sm:px-6">
              {fallback}
            </pre>
          </div>
        )}

        <article aria-labelledby="brief-heading" className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet print-brief:break-inside-auto print-brief:shadow-none">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sheet-edge px-5 py-4 sm:px-6">
            <div>
              <h2 id="brief-heading" className="text-2xl">
                Project brief
              </h2>
              {projectSec && (
                <p className="text-[0.95rem] text-ink-muted">{projectSec.lines.map((l) => l.text).join(' · ')}</p>
              )}
            </div>
            <p className="stamp">{brief.banner}</p>
          </header>

          {specLines.length > 0 && (
            <section aria-labelledby="brief-spec" className="px-5 py-2 sm:px-6">
              <h3 id="brief-spec" className="sr-only">
                Specification
              </h3>
              <ul className="divide-y divide-sheet-edge">
                {specLines.map((l) => (
                  <li key={`${l.kind}:${l.text}:${l.itemIds.join(',')}`} className="py-2.5">
                    <Line line={l} onShowInText={onShowInText} onSeeQuestion={onSeeQuestion} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {boundariesSec && (
            <section aria-labelledby={`brief-${SCOPE_BOUNDARIES}`} className="border-t border-sheet-edge px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <h3 id={`brief-${SCOPE_BOUNDARIES}`} className="text-[1.25rem] leading-snug">
                  {boundariesSec.title}
                </h3>
                <button
                  type="button"
                  onClick={() => void copy('boundaries')}
                  className="-mr-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2.5 font-semibold hover:bg-quote-bg print-brief:hidden"
                >
                  <CopyIcon className="size-5" />
                  {copied === 'boundaries' ? 'Copied' : 'Copy boundaries'}
                </button>
              </div>
              <ul className="mt-1.5 space-y-1.5">
                {boundariesSec.lines.map((l) => (
                  <li key={`${l.kind}:${l.text}:${l.itemIds.join(',')}`}>
                    <Line line={l} onShowInText={onShowInText} onSeeQuestion={onSeeQuestion} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className={`border-t border-sheet-edge px-5 py-4 sm:px-6 ${notes.trim() ? '' : 'print-brief:hidden'}`}>
            <label htmlFor={notesId} className="block font-display text-[1.25rem] leading-snug">
              Your notes
            </label>
            <p id={`${notesId}-hint`} className="text-[0.95rem] text-ink-muted print-brief:hidden">
              Labelled “Added by you” and copied with the brief.
            </p>
            <textarea
              id={notesId}
              value={notes}
              onChange={(e) => onNotes(e.target.value)}
              aria-describedby={`${notesId}-hint`}
              rows={3}
              maxLength={2000}
              placeholder="Anything you agreed on a call, one point per line"
              className="mt-1.5 block w-full resize-y rounded-md border border-sheet-edge bg-sheet px-3 py-2 placeholder:text-ink-muted focus-visible:border-ink print-brief:hidden"
            />
            {/* The textarea can clip when printed; the notes print as lines, labelled as the user's. */}
            <ul className="mt-1.5 hidden space-y-1 print-brief:block">
              {notes.split(/\r?\n/u).map((n) => n.trim()).filter(Boolean).map((n, i) => (
                <li key={`${i}:${n}`}>
                  {n} <span className="text-[0.95rem] font-semibold text-ink-muted">({USER_LABEL.added})</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>

      <aside className="min-w-0 space-y-5 lg:sticky lg:top-16 print-brief:space-y-6">
        {agreement}

        <section aria-label="Export brief" className="space-y-3 rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet print-brief:hidden sm:px-6">
          <Segmented legend="Copy as" options={FORMATS} value={format} onChange={onFormat} />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void copy('brief')}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-shell-edge bg-shell px-4 font-semibold text-shell-ink shadow-sheet hover:bg-shell/90"
            >
              <CopyIcon className="size-5" />
              {copied === 'brief' ? 'Copied' : 'Copy brief'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={
                agreed
                  ? 'inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold text-ink-muted hover:bg-quote-bg hover:text-ink'
                  : 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg'
              }
            >
              <PrintIcon className="size-5" />
              {agreed ? 'Print brief' : 'Print or save as PDF'}
            </button>
            {canShareNow && (
              <button
                type="button"
                onClick={() => void share()}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg"
              >
                <ShareIcon className="size-5" />
                Share…
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="checklist-heading" className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet print-brief:break-inside-avoid print-brief:shadow-none">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sheet-edge px-5 py-3 sm:px-6">
            <h2 id="checklist-heading" className="text-2xl">
              Deliverables checklist
            </h2>
            <button
              type="button"
              onClick={() => void copy('checklist')}
              className="-mr-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2.5 font-semibold hover:bg-quote-bg print-brief:hidden"
            >
              <CopyIcon className="size-5" />
              {copied === 'checklist' ? 'Copied' : 'Copy checklist'}
            </button>
          </header>
          <ul className="space-y-1.5 px-5 py-4 sm:px-6">
            {checklist.map((l, i) => (
              <li key={`${i}:${l.text}`} className="flex items-start gap-3">
                <span aria-hidden="true" className={`mt-1 size-[1.1rem] shrink-0 rounded-[3px] border-[1.5px] ${l.open ? 'border-dashed border-ink-muted' : 'border-ink'}`} />
                <span className={l.open ? 'text-ink-muted' : ''}>
                  {l.text}
                  {l.userLabel && <span className="text-[0.95rem] font-semibold text-ink-muted"> ({l.userLabel})</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
