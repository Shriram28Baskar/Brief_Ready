'use client';
import { useId, useMemo } from 'react';
import { scopeRisks } from '@/core/risk';
import type { ThirdPartyMention } from '@/core/rules/third-party';
import type { LedgerItem } from '@/core/types';
import { NoteIcon } from './marks';

/**
 * "Before you quote": fixed sentences about fields that are open together (core/risk.ts).
 * A plain sheet panel with the note icon, like the other notes on the desk: never red, never a
 * verdict or a score, and absent when nothing applies.
 */
export function BeforeYouQuote({ items, thirdParty = [] }: { items: readonly LedgerItem[]; thirdParty?: readonly ThirdPartyMention[] }) {
  const risks = useMemo(() => scopeRisks(items, thirdParty), [items, thirdParty]);
  const headingId = useId();
  if (risks.length === 0) return null;
  return (
    <section
      aria-labelledby={headingId}
      data-testid="before-you-quote"
      className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet print-brief:hidden"
    >
      <h3 id={headingId} className="flex items-center gap-2 border-b border-sheet-edge px-4 py-2.5 text-[1.25rem] leading-snug sm:px-5">
        <NoteIcon className="size-5 shrink-0 text-ink-muted" />
        Before you quote
      </h3>
      <ul className="list-disc space-y-1 py-2.5 pr-4 pl-9 text-[0.98rem] marker:text-ink-muted sm:pr-5 sm:pl-10">
        {risks.map((r) => (
          <li key={r.id}>{r.text}</li>
        ))}
      </ul>
    </section>
  );
}
