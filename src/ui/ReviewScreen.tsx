'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_LABELS } from '@/core/display';
import type { BriefFormat } from '@/core/brief';
import type { CopyFormat, Lang } from '@/core/questions';
import { activeProjectTypes, fieldsOnlyFrom } from '@/core/checklists';
import { detectAgreement } from '@/core/rules/agreement';
import { agreedScope, agreementBanner, buildChangeReply } from '@/core/scope';
import { buildTimeline } from '@/core/timeline';
import { buildBrief } from '@/core/brief';
import { PROJECT_TYPE_LABELS } from '@/core/display';
import { buildSignOffDoc } from '@/core/signoff';
import { DRAFT_AGREEMENT, QUOTED_SPEAKER, type DocId, type LedgerItem, type ProjectType, type Question, type ScopeAgreement, type Segment, type Status } from '@/core/types';
import { prefersReducedMotion, useMediaQuery } from './hooks';
import { cardId, ItemCard, type ItemActions } from './ItemCard';
import { STATUS_META, TYPE_LABEL } from './labels';
import { BlankMark, ChevronIcon, NoteIcon, StatusMark } from './marks';
import type { RunOutput } from './run-analysis';
import { BeforeYouQuote } from './BeforeYouQuote';
import { AgreementCard, dayLabel } from './AgreementCard';
import { BriefPanel } from './BriefPanel';
import { questionId, QuestionsPanel } from './QuestionsPanel';
import { markId, SourceText } from './SourceText';
import { replyLabel, ReplyPanel } from './ReplyPanel';
import { Segmented } from './Segmented';
import { TRUST_ID, TrustPanel } from './TrustPanel';
import { TrustBanner } from './TrustBanner';
import { RetryButton } from './RetryButton';
import { duplicateReplyMessage, isDuplicateReply } from './reply-guard';
import { serializeSession, SESSION_VERSION, sessionFileName, type Session } from './session';
import { useLedger, type LedgerState } from './use-ledger';

type TabKey = 'original' | 'review' | 'brief' | 'questions' | 'reply';
const TABS: readonly { key: TabKey; label: string; mobileOnly?: boolean }[] = [
  { key: 'original', label: 'Original', mobileOnly: true },
  { key: 'review', label: 'Review' },
  { key: 'brief', label: 'Brief' },
  { key: 'questions', label: 'Questions' },
  { key: 'reply', label: 'Reply' },
];

/** Notes are read in the order the user must act: doubts first, then gaps, then facts. */
const GROUP_ORDER: readonly Status[] = ['unclear', 'missing', 'confirmed'];
const GROUP_TITLE: Record<Status, string> = {
  unclear: 'Unclear — ask about these',
  missing: 'Missing — never mentioned',
  confirmed: 'Confirmed — in the client’s words',
};
const TALLY_ORDER: readonly Status[] = ['confirmed', 'unclear', 'missing'];
const INK = { confirmed: 'text-ok-ink', unclear: 'text-warn-ink', missing: 'text-miss-ink' } as const;

interface Props {
  output: RunOutput;
  text: string;
  chat: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  announce: (message: string) => void;
  /** Analyses a client reply as document `doc` (masked on the way to the server). */
  onReply: (text: string, doc: DocId, openQuestions: readonly Question[]) => Promise<RunOutput>;
  /** Changes when the footer's Trust panel link is used. */
  trustRequest: number;
  /** Told whether the user has work here (edits, replies, notes, own questions) that leaving would lose. */
  onUnsavedChange: (hasChanges: boolean) => void;
  /** The client's speaker name in a reply (the same rule the analysis used); 'client' outside chats. */
  replySpeaker?: (text: string) => string;
  /** State from an opened session file (spec S4) or work saved on this device (I3.d). */
  initial?: { ledger: LedgerState; notes: string; agreement?: ScopeAgreement };
  /** Called (debounced) with the whole session after every change, for saving on this device. */
  onSnapshot?: (session: Session) => void;
  /** "Retry with AI" for a rules-only result that may pass (I3.f); absent when none is offered. */
  retry?: { afterS: number; busy: boolean; onRetry: () => void };
}

/** Autosave waits this long after the last change (Round 3 plan, W3). */
export const SNAPSHOT_DEBOUNCE_MS = 500;

const DISMISSED_ID = 'dismissed-notes';
/** "12 Dec 2026" for the sign-off, in the user's calendar. */
const fullDate = (iso: string | undefined) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export function ReviewScreen({ output, text, chat, headingRef, announce, onReply, replySpeaker, trustRequest, onUnsavedChange, initial, onSnapshot, retry }: Props) {
  // The screen loads on demand and is keyed per analysis, so it mounts once per result: keyboard and
  // screen-reader users land on its heading as soon as it exists.
  useEffect(() => {
    headingRef.current?.focus();
  }, [headingRef]);

  const { result, maskedCount } = output;
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [active, setActive] = useState<TabKey>('review');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ target: 'card' | 'mark' | 'dismissed' | 'question' | 'trust'; id: string; n: number } | null>(null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  // Copy choices live here, not in the panels, so switching tabs does not reset them.
  const [briefFormat, setBriefFormat] = useState<BriefFormat>('whatsapp');
  const [questionFormat, setQuestionFormat] = useState<CopyFormat>('whatsapp');
  const [lang, setLang] = useState<Lang>('en');
  const [sourceDoc, setSourceDoc] = useState<DocId>('request');
  const [statusFilter, setStatusFilter] = useState<'all' | Status>('all');
  const [replyBusy, setReplyBusy] = useState(false);
  const tabRefs = useRef(new Map<TabKey, HTMLButtonElement>());

  const ledger = useLedger(result, initial?.ledger);
  const [agreement, setAgreement] = useState<ScopeAgreement>(initial?.agreement ?? DRAFT_AGREEMENT);
  // Replies where a "yes" came with something else, so the user decides (not saved: a hint only).
  const [unsureDocs, setUnsureDocs] = useState<DocId[]>([]);
  const baseline = agreement.state === 'agreed' ? agreement.baseline ?? [] : undefined;
  const markAgreed = () => {
    setAgreement((a) => ({ state: 'agreed', by: 'user', ...(a.sentAt ? { sentAt: a.sentAt } : {}), agreedAt: new Date().toISOString(), baseline: agreedScope(ledger.state.items) }));
    setUnsureDocs([]);
    announce('Marked the scope as agreed by you. Later changes in replies will show as change requests.');
  };
  const undoAgreement = () => {
    setAgreement((a) => (a.sentAt ? { state: 'sent', sentAt: a.sentAt } : DRAFT_AGREEMENT));
    announce('The scope is a draft again.');
  };
  const { items: stItems, replies: stReplies, choices: stChoices } = ledger.state;
  const snapshot = useMemo(
    () => (savedAt: string): Session => ({
      app: 'briefready', version: SESSION_VERSION, savedAt, text, chat, run: output,
      ledger: { items: stItems, replies: stReplies, choices: stChoices }, notes, agreement,
    }),
    [text, chat, output, stItems, stReplies, stChoices, notes, agreement],
  );
  // Work saved on this device: after each change (debounced), and at once when the page is hidden
  // or closed, so a reload inside the debounce window loses nothing.
  useEffect(() => {
    if (!onSnapshot) return;
    const flush = () => onSnapshot(snapshot(new Date().toISOString()));
    const t = setTimeout(flush, SNAPSHOT_DEBOUNCE_MS);
    window.addEventListener('pagehide', flush);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pagehide', flush);
    };
  }, [snapshot, onSnapshot]);
  // Saved on the user's device only; the file holds the client's original text.
  const saveSession = () => {
    const savedAt = new Date().toISOString();
    const json = serializeSession(snapshot(savedAt));
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = sessionFileName(savedAt);
    a.click();
    // Revoking at once can cancel the download on a busy device (the browser has not read the blob yet).
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    announce('Saved the session to a file on this device.');
  };
  const hasChanges =
    ledger.items.some((i) => i.userState !== undefined) ||
    ledger.replies.length > 0 ||
    notes.trim() !== '' ||
    ledger.questions.some((q) => q.userText !== undefined);
  useEffect(() => onUnsavedChange(hasChanges), [hasChanges, onUnsavedChange]);
  const items = ledger.active;
  const count = (s: Status) => items.filter((i) => i.status === s).length;
  const missingItems = items.filter((i) => i.status === 'missing');
  const docs: DocId[] = ['request', ...ledger.replies.map((r) => r.doc)];
  const shownDoc: DocId = docs.includes(sourceDoc) ? sourceDoc : 'request';
  const docText = shownDoc === 'request' ? text : (ledger.replies.find((r) => r.doc === shownDoc)?.text ?? '');
  const numbers = useMemo(() => {
    // Numbers follow the text, like question numbers on a sheet; replies continue after the request.
    const order = (d: DocId) => (d === 'request' ? 0 : Number(d.slice('reply-'.length)));
    const m = new Map<string, number>();
    const marked = items
      .filter((i) => i.status !== 'missing' && i.valueSpan)
      .sort((a, b) => order(a.valueSpan!.doc) - order(b.valueSpan!.doc) || a.valueSpan!.start - b.valueSpan!.start);
    marked.forEach((i, k) => m.set(i.id, k + 1));
    return m;
  }, [items]);
  const groups = useMemo(
    () => GROUP_ORDER.map((s) => [s, items.filter((i) => i.status === s)] as [Status, LedgerItem[]]).filter(([, xs]) => xs.length > 0),
    [items],
  );

  const visibleTabs = TABS.filter((t) => !(isDesktop && t.mobileOnly));
  const shownTab: TabKey = isDesktop && active === 'original' ? 'review' : active;
  const rightTab: Exclude<TabKey, 'original'> = shownTab === 'original' ? 'review' : shownTab;
  const showSplit = isDesktop && (rightTab === 'review' || rightTab === 'reply');
  const showOriginal = isDesktop ? showSplit : shownTab === 'original';
  const showRight = isDesktop || shownTab !== 'original';

  // Move focus / scroll after the tab switch has rendered (DOM only, no state updates).
  useEffect(() => {
    if (!pending) return;
    const el =
      pending.target === 'dismissed' ? (document.getElementById(DISMISSED_ID)?.querySelector('summary') ?? headingRef.current)
      : pending.target === 'question' ? document.getElementById(pending.id)
      : pending.target === 'trust' ? document.getElementById(TRUST_ID)
      : document.getElementById(pending.target === 'card' ? cardId(pending.id) : markId(pending.id));
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [pending, headingRef]);

  // Footer link → Review tab, trust panel focused (state adjusted while rendering, not in an effect).
  const [seenTrust, setSeenTrust] = useState(trustRequest);
  if (trustRequest !== seenTrust) {
    setSeenTrust(trustRequest);
    setActive('review');
    setPending((p) => ({ target: 'trust', id: TRUST_ID, n: (p?.n ?? 0) + 1 }));
  }

  const goTo = (id: string, target: 'card' | 'mark' | 'dismissed' | 'question') => {
    if (target === 'card' || target === 'mark') setFocusedId(id);
    if (target === 'card') setStatusFilter('all');
    const doc = ledger.items.find((i) => i.id === id)?.valueSpan?.doc;
    if (target === 'mark' && doc) setSourceDoc(doc);
    if (target === 'question') setActive('questions');
    else if (target === 'mark') {
      if (!isDesktop) setActive('original');
      else if (rightTab !== 'review' && rightTab !== 'reply') setActive('review');
    } else setActive('review');
    setPending((p) => ({ target, id, n: (p?.n ?? 0) + 1 }));
  };

  const nameOf = (id: string) => ledger.items.find((i) => i.id === id)?.display ?? 'note';
  const actions: ItemActions = {
    onEdit: (id, value) => {
      const r = ledger.edit(id, value);
      if (r.ok) announce(`Saved your words for ${nameOf(id)}.`);
      return r;
    },
    onDismiss: (id) => {
      ledger.dismiss(id);
      if (focusedId === id) setFocusedId(null);
      announce(`Dismissed ${nameOf(id)}.`);
      goTo(id, 'dismissed');
    },
    onDowngrade: (id) => {
      ledger.downgrade(id);
      announce(`Marked ${nameOf(id)} as Unclear.`);
      goTo(id, 'card');
    },
    onUndo: (id) => {
      ledger.revert(id);
      announce(`Undid your change to ${nameOf(id)}.`);
      goTo(id, 'card');
    },
  };
  const replyInFlight = useRef(false);
  /** true: merged; a string: nothing was sent, and this says why. */
  const updateFromReply = async (replyText: string): Promise<true | string> => {
    if (replyInFlight.current) return 'Still reading the last reply.';
    const same = isDuplicateReply(replyText, ledger.replies);
    if (same) {
      const message = duplicateReplyMessage(same);
      announce(message);
      return message;
    }
    replyInFlight.current = true;
    const doc: DocId = `reply-${ledger.replies.length + 1}`;
    setReplyBusy(true);
    announce('Reading the reply…');
    try {
      const run = await onReply(replyText, doc, ledger.questions.filter((q) => q.selected));
      const before = ledger.state.items;
      const changes = ledger.applyReply(doc, replyText, run.result, baseline);
      const requests = changes.filter((c) => c.kind === 'change_request').length;
      const confirmed = changes.filter((c) => c.to === 'confirmed' && c.kind !== 'change_request').length;
      let outcome = '';
      if (agreement.state === 'sent') {
        // Only the client's plain yes, and only if the reply changes nothing (I1.b).
        const check = detectAgreement(run.result.segments, replySpeaker?.(replyText) ?? 'client');
        if (check.kind === 'agreed' && changes.length === 0) {
          const { span } = check.segment;
          setAgreement((a) => ({
            state: 'agreed', by: 'client', ...(a.sentAt ? { sentAt: a.sentAt } : {}), agreedAt: new Date().toISOString(),
            agreedSpan: span, agreedQuote: replyText.slice(span.start, span.end), baseline: agreedScope(before),
          }));
          outcome = ' The client agreed: this is now the agreed scope.';
        } else if (check.kind !== 'none') {
          setUnsureDocs((d) => [...d, doc]);
          outcome = ' Couldn’t tell if the client agreed. Mark it yourself if they did.';
        }
      }
      announce(
        `${replyLabel(doc)}: ${changes.length - requests} change${changes.length - requests === 1 ? '' : 's'}, ${confirmed} now confirmed`
        + (requests > 0 ? `, ${requests} change request${requests === 1 ? '' : 's'}.` : '.') + outcome,
      );
      return true;
    } finally {
      replyInFlight.current = false;
      setReplyBusy(false);
    }
  };

  const restore = (id: string) => {
    ledger.restore(id);
    announce(`Restored ${nameOf(id)}.`);
    goTo(id, 'card');
  };

  const onTabKey = (e: React.KeyboardEvent, key: TabKey) => {
    const i = visibleTabs.findIndex((t) => t.key === key);
    const next =
      e.key === 'ArrowRight' ? visibleTabs[(i + 1) % visibleTabs.length]
      : e.key === 'ArrowLeft' ? visibleTabs[(i - 1 + visibleTabs.length) % visibleTabs.length]
      : e.key === 'Home' ? visibleTabs[0]
      : e.key === 'End' ? visibleTabs.at(-1)
      : null;
    if (!next) return;
    e.preventDefault();
    setActive(next.key);
    tabRefs.current.get(next.key)?.focus();
  };

  // The tally box: the examiner's total, in red pen. Heads the sheet on desktop, the page on mobile.
  const tally = (
    <p
      data-testid="counts"
      className="grid w-full -rotate-[0.6deg] grid-cols-3 divide-x-[1.5px] divide-pen/50 rounded-sm border-2 border-pen bg-sheet sm:inline-flex sm:w-auto"
    >
      {TALLY_ORDER.map((s, k) => (
        <span key={s} className="flex flex-col items-center gap-0.5 px-2 py-1.5 sm:flex-row sm:gap-2 sm:px-4">
          <span className="flex items-center gap-1.5 sm:gap-2">
            <StatusMark status={s} draw delayMs={k * 120} className={`size-6 ${INK[s]}`} />
            <span className="font-display text-[1.9rem] leading-none text-pen">{count(s)}</span>
          </span>{' '}
          <span className="text-[0.95rem] font-semibold sm:text-base">{STATUS_META[s].plural}</span>
          {k < TALLY_ORDER.length - 1 && <span className="sr-only"> · </span>}
        </span>
      ))}
    </p>
  );

  const tablist = (
    <div
      role="tablist"
      aria-label="Review sections"
      className={
        isDesktop
          ? 'sticky top-0 z-10 mb-6 flex gap-1 border-b border-sheet-edge bg-desk pt-1 print-brief:hidden'
          : 'sticky top-0 z-10 -mx-4 mt-5 flex gap-0.5 overflow-x-auto border-b border-sheet-edge bg-desk px-4 sm:-mx-8 sm:px-8 print-brief:hidden'
      }
    >
      {visibleTabs.map((t) => (
        <button
          key={t.key}
          ref={(el) => {
            if (el) tabRefs.current.set(t.key, el);
          }}
          role="tab"
          id={`tab-${t.key}`}
          type="button"
          aria-selected={shownTab === t.key}
          aria-controls={`panel-${t.key}`}
          tabIndex={shownTab === t.key ? 0 : -1}
          onClick={() => setActive(t.key)}
          onKeyDown={(e) => onTabKey(e, t.key)}
          // On phones the five tabs share the width so Reply is not scrolled out of view at 390 px;
          // the bar still scrolls sideways on narrower screens.
          className={`-mb-px min-h-12 shrink-0 rounded-t-md border border-transparent font-semibold text-ink-muted aria-selected:border-sheet-edge aria-selected:border-b-sheet aria-selected:bg-sheet aria-selected:text-ink ${isDesktop ? 'px-4 sm:px-5' : 'flex-1 px-1.5 text-[0.95rem] sm:px-5 sm:text-base'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <main id="main" className="mx-auto w-full max-w-[90rem] px-4 pb-16 pt-5 sm:px-8 sm:pt-7 print-brief:p-0">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 print-brief:hidden">
        <div className="min-w-0 flex-1">
          <h1 ref={headingRef} tabIndex={-1} className="text-[2.1rem] leading-tight sm:text-[2.6rem]">
            {TYPE_LABEL[result.projectType]} request
          </h1>
          <p className="text-ink-muted">
            {result.projectTypeSource === 'auto' ? 'Project type detected from the text' : 'Project type chosen by you'} · {items.length} checklist points
          </p>
          {result.projectTypes.length > 1 && (
            <AlsoTypes
              types={result.projectTypes}
              items={ledger.items}
              onRemove={(t, ids) => {
                for (const id of ids) ledger.dismiss(id);
                announce(`Removed ${TYPE_LABEL[t]} from this request. Its ${ids.length} open point${ids.length === 1 ? '' : 's'} are marked not needed.`);
              }}
              onAddBack={(t, ids) => {
                for (const id of ids) ledger.restore(id);
                announce(`Added ${TYPE_LABEL[t]} back to this request.`);
              }}
            />
          )}
          {/* A plain-words headline for "how ready is this brief"; the bar is decoration, the sentence carries it. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <p data-testid="progress" className="font-semibold">
                {count('confirmed')} of {items.length} points confirmed in the client’s words
              </p>
              <div className="mt-1 flex items-center gap-2.5 print-brief:hidden">
                <div aria-hidden="true" className="flex h-2 w-56 max-w-full overflow-hidden rounded-sm border border-sheet-edge bg-sheet">
                  <div className="h-full bg-ok-ink" style={{ width: `${items.length ? (count('confirmed') / items.length) * 100 : 0}%` }} />
                  <div className="h-full bg-warn-line/85" style={{ width: `${items.length ? (count('unclear') / items.length) * 100 : 0}%` }} />
                </div>
                <span className="text-[0.95rem] tabular-nums text-ink-muted">
                  {items.length ? Math.round((count('confirmed') / items.length) * 100) : 0}% confirmed
                </span>
              </div>
            </div>
            <p className="flex flex-wrap items-center gap-x-2 text-[0.95rem] text-ink-muted">
              <button
                type="button"
                onClick={saveSession}
                className="inline-flex min-h-11 items-center rounded-md border border-sheet-edge bg-sheet px-3 font-semibold text-ink hover:bg-quote-bg"
              >
                Save session
              </button>
              <span>Download a backup file to resume later.</span>
            </p>
          </div>
        </div>

        {(!isDesktop || !showOriginal) && tally}
      </div>

      {result.notices.length > 0 && (
        <ul className="mt-5 space-y-2 print-brief:hidden" aria-label="Notices">
          {result.notices.map((n) => (
            <li key={n} className="flex items-start gap-2.5 rounded-lg border border-warn-line/60 bg-warn-mark/35 px-4 py-2.5">
              <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      {retry && <RetryButton afterS={retry.afterS} busy={retry.busy} onRetry={retry.onRetry} />}

      {!isDesktop && tablist}

      <div className={`mt-6 print-brief:mt-0 print-brief:block ${showSplit ? 'grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-10' : ''}`}>
        <section
          id="panel-original"
          role={isDesktop ? undefined : 'tabpanel'}
          aria-labelledby={isDesktop ? 'original-heading' : 'tab-original'}
          hidden={!showOriginal}
          className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-auto lg:rounded-lg print-brief:hidden"
        >
          {isDesktop && showOriginal && <div className="mb-4">{tally}</div>}
          <div className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-sheet-edge px-5 py-3 sm:px-6">
              <h2 id="original-heading" className="text-2xl">
                {shownDoc === 'request' ? 'Client’s request' : `Client’s ${replyLabel(shownDoc).toLowerCase()}`}
              </h2>
              <p className="text-[0.95rem] text-ink-muted">
                {maskedCount > 0 ? `${maskedCount} contact detail${maskedCount === 1 ? '' : 's'} masked before sending` : 'Select a highlight to see its note'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-sheet-edge bg-quote-bg/35 px-5 py-1.5 text-[0.95rem] text-ink-muted sm:px-6">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-ok-ink" />
                Confirmed phrase
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-warn-ink" />
                Unclear phrase
              </span>
              <span className="sm:ml-auto">Numbers match notes</span>
            </div>
            {docs.length > 1 && (
              <div className="border-b border-sheet-edge px-5 py-2 sm:px-6">
                <Segmented
                  legend="Showing"
                  value={shownDoc}
                  options={docs.map((d) => ({ value: d, label: d === 'request' ? 'Request' : replyLabel(d) }))}
                  onChange={(d) => setSourceDoc(d)}
                />
              </div>
            )}
            <SourceText
              key={shownDoc}
              text={docText}
              items={items.filter((i) => i.valueSpan?.doc === shownDoc)}
              numbers={numbers}
              focusedId={focusedId}
              onSelect={(id) => goTo(id, 'card')}
              quoted={quotedBlocks(shownDoc === 'request' ? result.segments : ledger.replies.find((r) => r.doc === shownDoc)?.result.segments ?? [])}
            />
            {missingItems.length > 0 && (
              <div className="border-t border-sheet-edge px-5 py-3.5 sm:px-6">
                <h3 className="text-lg">Not mentioned anywhere</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {missingItems.map((i) => (
                    <li key={i.id}>
                      <button
                        type="button"
                        onClick={() => goTo(i.id, 'card')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-miss-line bg-miss-bg px-3 text-[0.95rem] font-medium text-miss-ink hover:border-solid"
                      >
                        <BlankMark className="size-4 shrink-0" />
                        {i.display.split(':')[0] || FIELD_LABELS[i.field]}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <div hidden={!showRight} className="min-w-0">
          {isDesktop && tablist}
          <section id="panel-brief" role="tabpanel" aria-labelledby="tab-brief" hidden={rightTab !== 'brief'}>
            {rightTab === 'brief' && (
              <BriefPanel
                items={ledger.items}
                projectType={result.projectType}
                questions={ledger.questions}
                notes={notes}
                onNotes={setNotes}
                onShowInText={(id) => goTo(id, 'mark')}
                onSeeQuestion={(n) => goTo(questionId(n), 'question')}
                announce={announce}
                format={briefFormat}
                onFormat={setBriefFormat}
                banner={agreementBanner(agreement, dayLabel(agreement.state === 'sent' ? agreement.sentAt : agreement.agreedAt))}
                agreed={agreement.state === 'agreed'}
                agreement={
                  <AgreementCard
                    agreement={agreement}
                    items={ledger.items}
                    projectType={result.projectType}
                    format={questionFormat}
                    onFormat={setQuestionFormat}
                    lang={lang}
                    onLang={setLang}
                    onSent={() => setAgreement({ state: 'sent', sentAt: new Date().toISOString() })}
                    onMarkAgreed={markAgreed}
                    onUndoAgreement={undoAgreement}
                    onPasteReply={() => setActive('reply')}
                    announce={announce}
                    signOff={buildSignOffDoc(agreement, ledger.items, result.projectType, ledger.replies, fullDate(agreement.agreedAt))}
                  />
                }
              />
            )}
          </section>
          <section id="panel-reply" role="tabpanel" aria-labelledby="tab-reply" hidden={rightTab !== 'reply'}>
            {rightTab === 'reply' && (
              <ReplyPanel
                replies={ledger.replies}
                timeline={buildTimeline(ledger.replies, ledger.items)}
                busy={replyBusy}
                onUpdate={updateFromReply}
                onUndo={(doc, changeId) => {
                  ledger.undoReplyChange(doc, changeId);
                  announce('Undid that change.');
                }}
                onUndoAll={(doc) => {
                  const k = ledger.replies.findIndex((r) => r.doc === doc);
                  const gone = new Set(ledger.replies.slice(Math.max(k, 0)).map((r) => r.doc));
                  const first = ledger.replies[k];
                  setAgreement((a) => {
                    if (a.agreedSpan && gone.has(a.agreedSpan.doc)) return a.sentAt ? { state: 'sent', sentAt: a.sentAt } : DRAFT_AGREEMENT;
                    return first?.baselineBefore && a.state === 'agreed' ? { ...a, baseline: first.baselineBefore } : a;
                  });
                  setUnsureDocs((d) => d.filter((x) => !gone.has(x)));
                  ledger.undoReply(doc);
                  setSourceDoc('request');
                  announce(`Undid every change from ${replyLabel(doc)}.`);
                }}
                onShowInText={(id) => goTo(id, 'mark')}
                agreement={{
                  state: agreement.state,
                  unsureDocs,
                  agreedDoc: agreement.agreedSpan?.doc ?? null,
                  onMarkAgreed: markAgreed,
                  onAccept: (doc, changeId) => {
                    const next = ledger.acceptIntoScope(doc, changeId, baseline ?? []);
                    if (next) {
                      setAgreement((a) => ({ ...a, baseline: next }));
                      announce('Accepted into the agreed scope. The brief now includes it.');
                    }
                  },
                  onUndoAccept: (doc, changeId) => {
                    const next = ledger.undoAcceptIntoScope(doc, changeId, baseline ?? []);
                    if (next) {
                      setAgreement((a) => ({ ...a, baseline: next }));
                      announce('Undid accepting that change. The agreed scope is as it was.');
                    }
                  },
                  changeReply: (changes) => buildChangeReply(changes, dayLabel(agreement.agreedAt), lang),
                  lang,
                  onLang: setLang,
                }}
              />
            )}
          </section>
          <section id="panel-questions" role="tabpanel" aria-labelledby="tab-questions" hidden={rightTab !== 'questions'}>
            {rightTab === 'questions' && (
              <QuestionsPanel
                questions={ledger.questions}
                clientLink={{
                  confirmed: buildBrief(ledger.items, result.projectType, []).sections.flatMap((s) => s.lines.filter((l) => l.kind === 'client').map((l) => l.text)),
                  project: PROJECT_TYPE_LABELS[result.projectType],
                }}
                answeredFields={new Set(ledger.active.filter((i) => i.userText !== undefined).map((i) => i.field))}
                onChange={ledger.setQuestion}
                announce={announce}
                format={questionFormat}
                onFormat={setQuestionFormat}
                lang={lang}
                onLang={setLang}
              />
            )}
          </section>
          <section id="panel-review" role="tabpanel" aria-labelledby="tab-review" hidden={rightTab !== 'review'}>
            <h2 id="ledger-heading" className="sr-only">
              Margin notes
            </h2>
            <div className="space-y-5">
              <BeforeYouQuote items={items} thirdParty={ledger.thirdParty} />
              <TrustBanner
                rejections={[...result.rejections, ...ledger.replies.flatMap((r) => r.result.rejections)]}
                onJump={() => setPending((p) => ({ target: 'trust', id: TRUST_ID, n: (p?.n ?? 0) + 1 }))}
              />
              {ledger.questions.some((q) => q.selected) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sheet-edge bg-sheet px-4 py-2 sm:px-5">
                  <span className="text-[0.95rem] text-ink-muted">Checked what you need?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActive('questions');
                      requestAnimationFrame(() => tabRefs.current.get('questions')?.focus());
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-shell-edge bg-shell px-4 text-[0.95rem] font-semibold text-shell-ink hover:bg-shell/90"
                  >
                    Next: choose questions ({ledger.questions.filter((q) => q.selected).length} ready)
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              )}
              {groups.length > 1 && (
                <div role="group" aria-label="Filter notes by status" className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={statusFilter === 'all'}
                    onClick={() => setStatusFilter('all')}
                    className={`min-h-11 rounded-md border px-3 text-[0.95rem] font-semibold ${
                      statusFilter === 'all'
                        ? 'border-shell bg-shell text-shell-ink dark:border-shell-muted/50'
                        : 'border-sheet-edge bg-sheet text-ink-muted hover:border-ink hover:text-ink'
                    }`}
                  >
                    All ({items.length})
                  </button>
                  {groups.map(([status, xs]) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={statusFilter === status}
                      onClick={() => setStatusFilter(status)}
                      className={`min-h-11 rounded-md border px-3 text-[0.95rem] font-semibold ${
                        statusFilter === status
                          ? 'border-shell bg-shell text-shell-ink dark:border-shell-muted/50'
                          : 'border-sheet-edge bg-sheet text-ink-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      {STATUS_META[status].label} ({xs.length})
                    </button>
                  ))}
                </div>
              )}
              {(statusFilter === 'all' || !groups.some(([s]) => s === statusFilter)
                ? groups
                : groups.filter(([s]) => s === statusFilter)
              ).map(([status, xs]) => (
                <section key={status} aria-labelledby={`group-${status}`}>
                  <h3 id={`group-${status}`} className="mb-3 flex items-center gap-2.5 text-[1.35rem] leading-tight sm:text-[1.6rem]">
                    <StatusMark status={status} className={`size-7 ${INK[status]}`} />
                    <span>
                      {GROUP_TITLE[status]} <span className="font-sans text-lg text-ink-muted">({xs.length})</span>
                    </span>
                  </h3>
                  <ul
                    className={`divide-y overflow-hidden rounded-lg ${
                      status === 'missing'
                        ? 'divide-dashed divide-miss-line/60 border-[1.5px] border-dashed border-miss-line bg-miss-bg'
                        : 'divide-sheet-edge border border-sheet-edge bg-sheet shadow-sheet'
                    }`}
                  >
                    {xs.map((i) => (
                      <li key={i.id}>
                        <ItemCard
                          item={i}
                          number={numbers.get(i.id) ?? null}
                          focused={focusedId === i.id}
                          showSpeaker={chat}
                          onShowInText={(id) => goTo(id, 'mark')}
                          {...actions}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {ledger.dismissed.length > 0 && (
                <details id={DISMISSED_ID} className="group rounded-lg border border-sheet-edge">
                  <summary className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-4 font-semibold text-ink-muted hover:text-ink sm:px-5">
                    <ChevronIcon className="size-5 group-open:rotate-90" />
                    Dismissed ({ledger.dismissed.length})
                    <span className="font-normal">— left out of the tally</span>
                  </summary>
                  <ul className="divide-y divide-sheet-edge border-t border-sheet-edge">
                    {ledger.dismissed.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
                        <span className="text-ink-muted line-through decoration-ink-muted/70">{i.display}</span>
                        <button
                          type="button"
                          onClick={() => restore(i.id)}
                          className="-mr-2 inline-flex min-h-11 items-center rounded-md px-2 text-[0.95rem] font-semibold hover:bg-quote-bg"
                        >
                          Restore<span className="sr-only"> {i.display}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <TrustPanel
                sources={[{ doc: 'request', rejections: result.rejections }, ...ledger.replies.map((r) => ({ doc: r.doc, rejections: r.result.rejections }))]}
                items={items}
                aiUsed={result.engine !== 'rules-only' || ledger.replies.some((r) => r.result.engine !== 'rules-only')}
              />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

/**
 * "Also: Video/design" (Round 3, I2.a): the other deliverables in a bundled request. Removing one
 * marks the open points only it brought as not needed (dismissed, so Add back restores them).
 */
function AlsoTypes({ types, items, onRemove, onAddBack }: {
  types: readonly ProjectType[];
  items: readonly LedgerItem[];
  onRemove: (t: ProjectType, ids: string[]) => void;
  onAddBack: (t: ProjectType, ids: string[]) => void;
}) {
  const active = activeProjectTypes(items, types);
  return (
    <div data-testid="also-types" className="mt-1.5 flex flex-wrap items-center gap-2">
      <span className="font-semibold">Also in this request:</span>
      {types.slice(1).map((t) => {
        const only = fieldsOnlyFrom(types, t);
        const open = items.filter((i) => i.status === 'missing' && only.includes(i.field));
        const on = active.includes(t);
        return (
          <span key={t} className={`inline-flex items-center gap-1 rounded-md border border-sheet-edge bg-sheet pl-3 ${on ? '' : 'text-ink-muted'}`}>
            <span className={`${on ? '' : 'line-through'} ${open.length === 0 ? 'py-2.5 pr-3' : ''}`}>{TYPE_LABEL[t]}</span>
            {open.length > 0 && (on ? (
              <button type="button" onClick={() => onRemove(t, open.filter((i) => i.userState !== 'dismissed').map((i) => i.id))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-[0.95rem] font-semibold hover:bg-quote-bg">
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove {TYPE_LABEL[t]} from this request</span>
              </button>
            ) : (
              <button type="button" onClick={() => onAddBack(t, open.map((i) => i.id))} className="inline-flex min-h-11 items-center rounded-md px-2 text-[0.95rem] font-semibold underline underline-offset-4 hover:bg-quote-bg">
                Add back<span className="sr-only"> {TYPE_LABEL[t]}</span>
              </button>
            ))}
          </span>
        );
      })}
    </div>
  );
}

/** Consecutive quoted segments (email history, I3.a) as one block each, in source offsets. */
function quotedBlocks(segments: readonly Segment[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let prevQuoted = false;
  for (const s of segments) {
    const q = s.speaker === QUOTED_SPEAKER;
    if (q && prevQuoted) out[out.length - 1].end = s.span.end;
    else if (q) out.push({ start: s.span.start, end: s.span.end });
    prevQuoted = q;
  }
  return out;
}
