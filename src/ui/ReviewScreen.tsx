'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_LABELS } from '@/core/display';
import type { LedgerItem, Status } from '@/core/types';
import { prefersReducedMotion, useMediaQuery } from './hooks';
import { cardId, ItemCard, type ItemActions } from './ItemCard';
import { STATUS_META, TYPE_LABEL } from './labels';
import { BlankMark, ChevronIcon, NoteIcon, StatusMark } from './marks';
import type { RunOutput } from './run-analysis';
import { BriefPanel } from './BriefPanel';
import { questionId, QuestionsPanel } from './QuestionsPanel';
import { markId, SourceText } from './SourceText';
import { useLedger } from './use-ledger';

type TabKey = 'original' | 'review' | 'brief' | 'questions';
const TABS: readonly { key: TabKey; label: string; mobileOnly?: boolean }[] = [
  { key: 'original', label: 'Original', mobileOnly: true },
  { key: 'review', label: 'Review' },
  { key: 'brief', label: 'Brief' },
  { key: 'questions', label: 'Questions' },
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
}

const DISMISSED_ID = 'dismissed-notes';

export function ReviewScreen({ output, text, chat, headingRef, announce }: Props) {
  const { result, maskedCount } = output;
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [active, setActive] = useState<TabKey>('review');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ target: 'card' | 'mark' | 'dismissed' | 'question'; id: string; n: number } | null>(null);
  const [notes, setNotes] = useState('');
  const tabRefs = useRef(new Map<TabKey, HTMLButtonElement>());

  const ledger = useLedger(result);
  const items = ledger.active;
  const count = (s: Status) => items.filter((i) => i.status === s).length;
  const missingItems = items.filter((i) => i.status === 'missing');
  const numbers = useMemo(() => {
    // Numbers follow the text, like question numbers on a sheet.
    const m = new Map<string, number>();
    const marked = items.filter((i) => i.status !== 'missing' && i.valueSpan).sort((a, b) => a.valueSpan!.start - b.valueSpan!.start);
    marked.forEach((i, k) => m.set(i.id, k + 1));
    return m;
  }, [items]);
  const groups = useMemo(
    () => GROUP_ORDER.map((s) => [s, items.filter((i) => i.status === s)] as [Status, LedgerItem[]]).filter(([, xs]) => xs.length > 0),
    [items],
  );

  const visibleTabs = TABS.filter((t) => !(isDesktop && t.mobileOnly));
  const shownTab: TabKey = isDesktop && active === 'original' ? 'review' : active;
  const showOriginal = isDesktop || shownTab === 'original';
  const showRight = isDesktop || shownTab !== 'original';
  const rightTab: Exclude<TabKey, 'original'> = shownTab === 'original' ? 'review' : shownTab;

  // Move focus / scroll after the tab switch has rendered (DOM only, no state updates).
  useEffect(() => {
    if (!pending) return;
    const el =
      pending.target === 'dismissed' ? (document.getElementById(DISMISSED_ID)?.querySelector('summary') ?? headingRef.current)
      : pending.target === 'question' ? document.getElementById(pending.id)
      : document.getElementById(pending.target === 'card' ? cardId(pending.id) : markId(pending.id));
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [pending, headingRef]);

  const goTo = (id: string, target: 'card' | 'mark' | 'dismissed' | 'question') => {
    if (target === 'card' || target === 'mark') setFocusedId(id);
    if (target === 'question') setActive('questions');
    else if (target === 'mark') {
      if (!isDesktop) setActive('original');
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
          ? 'sticky top-0 z-10 mb-6 flex gap-1 border-b border-sheet-edge bg-desk pt-1'
          : 'sticky top-0 z-10 -mx-4 mt-5 flex gap-1 overflow-x-auto border-b border-sheet-edge bg-desk px-4 sm:-mx-8 sm:px-8'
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
          className="-mb-px min-h-12 shrink-0 rounded-t-md border border-transparent px-4 font-semibold sm:px-5 text-ink-muted aria-selected:border-sheet-edge aria-selected:border-b-sheet aria-selected:bg-sheet aria-selected:text-ink"
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <main id="main" className="mx-auto w-full max-w-[90rem] px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="text-[2.1rem] leading-tight sm:text-[2.6rem]">
            {TYPE_LABEL[result.projectType]} request
          </h1>
          <p className="text-ink-muted">
            {result.projectTypeSource === 'auto' ? 'Project type detected from the text' : 'Project type chosen by you'} · {items.length} checklist points
          </p>
        </div>

        {!isDesktop && tally}
      </div>

      {result.notices.length > 0 && (
        <ul className="mt-5 space-y-2" aria-label="Notices">
          {result.notices.map((n) => (
            <li key={n} className="flex items-start gap-2.5 rounded-lg border border-warn-line/60 bg-warn-mark/35 px-4 py-2.5">
              <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}

      {!isDesktop && tablist}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
        <section
          id="panel-original"
          role={isDesktop ? undefined : 'tabpanel'}
          aria-labelledby={isDesktop ? 'original-heading' : 'tab-original'}
          hidden={!showOriginal}
          className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-auto lg:rounded-lg"
        >
          {isDesktop && <div className="mb-4">{tally}</div>}
          <div className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-sheet-edge px-5 py-3 sm:px-6">
              <h2 id="original-heading" className="text-2xl">
                Client’s request
              </h2>
              <p className="text-[0.95rem] text-ink-muted">
                {maskedCount > 0 ? `${maskedCount} contact detail${maskedCount === 1 ? '' : 's'} masked before sending` : 'Select a highlight to see its note'}
              </p>
            </div>
            <SourceText text={text} items={items} numbers={numbers} focusedId={focusedId} onSelect={(id) => goTo(id, 'card')} />
            {missingItems.length > 0 && (
              <div className="border-t border-sheet-edge px-5 py-4 sm:px-6">
                <h3 className="text-lg">Not mentioned anywhere</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {missingItems.map((i) => (
                    <li key={i.id}>
                      <button
                        type="button"
                        onClick={() => goTo(i.id, 'card')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-miss-line bg-miss-bg px-3.5 font-medium text-miss-ink hover:border-solid"
                      >
                        <BlankMark className="size-5" />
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
              />
            )}
          </section>
          <section id="panel-questions" role="tabpanel" aria-labelledby="tab-questions" hidden={rightTab !== 'questions'}>
            {rightTab === 'questions' && <QuestionsPanel questions={ledger.questions} onChange={ledger.setQuestion} announce={announce} />}
          </section>
          <section id="panel-review" role="tabpanel" aria-labelledby="tab-review" hidden={rightTab !== 'review'}>
            <h2 id="ledger-heading" className="sr-only">
              Margin notes
            </h2>
            <div className="space-y-8">
              {groups.map(([status, xs]) => (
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
                    <span className="font-normal">— not counted, not asked</span>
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
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
