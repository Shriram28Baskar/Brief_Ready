'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LedgerItem, Status } from '@/core/types';
import { prefersReducedMotion, useMediaQuery } from './hooks';
import { cardId, ItemCard } from './ItemCard';
import { countsLine, STATUS_META, STATUS_ORDER, TYPE_LABEL } from './labels';
import type { RunOutput } from './run-analysis';
import { markId, SourceText } from './SourceText';

type TabKey = 'original' | 'review';
const TABS: readonly { key: TabKey; label: string; mobileOnly?: boolean }[] = [
  { key: 'original', label: 'Original', mobileOnly: true },
  { key: 'review', label: 'Review' },
];

interface Props {
  output: RunOutput;
  text: string;
  chat: boolean;
  onEdit: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}

export function ReviewScreen({ output, text, chat, onEdit, headingRef }: Props) {
  const { result, maskedCount } = output;
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [active, setActive] = useState<TabKey>('review');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ target: 'card' | 'mark'; id: string; n: number } | null>(null);
  const tabRefs = useRef(new Map<TabKey, HTMLButtonElement>());

  const items = result.items;
  const numbers = useMemo(() => {
    const m = new Map<string, number>();
    let n = 0;
    for (const s of STATUS_ORDER) for (const i of items) if (i.status === s && i.status !== 'missing') m.set(i.id, ++n);
    return m;
  }, [items]);
  const groups = useMemo(
    () => STATUS_ORDER.map((s) => [s, items.filter((i) => i.status === s)] as [Status, LedgerItem[]]).filter(([, xs]) => xs.length > 0),
    [items],
  );

  const visibleTabs = TABS.filter((t) => !(isDesktop && t.mobileOnly));
  const shownTab: TabKey = isDesktop && active === 'original' ? 'review' : active;
  const showOriginal = isDesktop || shownTab === 'original';
  const showRight = isDesktop || shownTab !== 'original';

  // Move focus / scroll after the tab switch has rendered (DOM only, no state updates).
  useEffect(() => {
    if (!pending) return;
    const el = document.getElementById(pending.target === 'card' ? cardId(pending.id) : markId(pending.id));
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
    const flashEl = pending.target === 'mark' ? el.parentElement : el;
    flashEl?.classList.remove('flash');
    void flashEl?.getBoundingClientRect();
    flashEl?.classList.add('flash');
  }, [pending]);

  const goTo = (id: string, target: 'card' | 'mark') => {
    setFocusedId(id);
    if (!isDesktop) setActive(target === 'card' ? 'review' : 'original');
    setPending((p) => ({ target, id, n: (p?.n ?? 0) + 1 }));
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

  return (
    <main id="main" className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
        <div>
          <button type="button" onClick={onEdit} className="min-h-11 text-sm font-medium text-ink-muted underline decoration-rule underline-offset-4 hover:text-ink">
            ← Edit request
          </button>
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold sm:text-3xl">
            Review: {TYPE_LABEL[result.projectType]}
            <span className="ml-2 align-middle text-sm font-normal text-ink-muted font-sans">
              ({result.projectTypeSource === 'auto' ? 'detected' : 'chosen by you'})
            </span>
          </h1>
          <p className="mt-1 font-medium" data-testid="counts">{countsLine(items)}</p>
        </div>
      </div>

      {result.notices.length > 0 && (
        <ul className="mb-5 space-y-2" aria-label="Notices">
          {result.notices.map((n) => (
            <li key={n} className="rounded-md border-l-4 border-warn-ink bg-warn-mark/50 px-4 py-2 text-sm">
              {n}
            </li>
          ))}
        </ul>
      )}

      {visibleTabs.length > 1 && (
        <div role="tablist" aria-label="Review sections" className="sticky top-0 z-10 -mx-4 mb-4 flex gap-1 border-b border-rule bg-paper px-4 sm:-mx-6 sm:px-6">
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
              className="min-h-11 border-b-3 border-transparent px-4 font-medium text-ink-muted aria-selected:border-ink aria-selected:text-ink"
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
        <section
          id="panel-original"
          role={isDesktop ? undefined : 'tabpanel'}
          aria-labelledby={isDesktop ? 'original-heading' : 'tab-original'}
          hidden={!showOriginal}
          className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-auto"
        >
          <div className="rounded-md border border-rule bg-paper-raised p-4 sm:p-6">
            <h2 id="original-heading" className="mb-1 text-xl font-semibold">Client’s request</h2>
            <p className="mb-4 text-sm text-ink-muted">
              Highlights are the client’s exact words. Select one to see its item.
              {maskedCount > 0 && ` ${maskedCount} phone number${maskedCount === 1 ? '' : 's'}, email${maskedCount === 1 ? '' : 's'} or link${maskedCount === 1 ? ' was' : 's were'} masked before sending.`}
            </p>
            <SourceText text={text} items={items} numbers={numbers} focusedId={focusedId} onSelect={(id) => goTo(id, 'card')} />
          </div>
        </section>

        <section
          id="panel-review"
          role={visibleTabs.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={visibleTabs.length > 1 ? 'tab-review' : 'ledger-heading'}
          hidden={!showRight}
        >
          <h2 id="ledger-heading" className="sr-only">Items</h2>
          <div className="space-y-8">
            {groups.map(([status, xs]) => (
              <section key={status} aria-labelledby={`group-${status}`}>
                <h3 id={`group-${status}`} className="mb-3 flex items-baseline gap-2 text-xl font-semibold">
                  <span aria-hidden="true">{STATUS_META[status].icon}</span>
                  {STATUS_META[status].plural}
                  <span className="text-base font-normal text-ink-muted">({xs.length})</span>
                </h3>
                <ul className="space-y-3">
                  {xs.map((i) => (
                    <li key={i.id}>
                      <ItemCard
                        item={i}
                        number={numbers.get(i.id) ?? null}
                        focused={focusedId === i.id}
                        showSpeaker={chat}
                        onShowInText={(id) => goTo(id, 'mark')}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
