'use client';
import { INSTRUCTION_REASON } from '@/core/text/injection';
import type { Rejection } from '@/core/types';
import { NoteIcon } from './marks';

/** One short sentence on what the checks threw out, or null when nothing was rejected. */
export function blockedSummary(rejections: readonly Rejection[]): string | null {
  if (rejections.length === 0) return null;
  const label = (r: Rejection) =>
    r.layer === 1 ? 'not the client’s own words'
    : r.layer === 2 ? 'not supported by the text'
    : r.reason === INSTRUCTION_REASON ? 'instruction aimed at the tool'
    : 'failed a context check';
  const counts = new Map<string, number>();
  for (const r of [...rejections].sort((a, b) => a.layer - b.layer)) counts.set(label(r), (counts.get(label(r)) ?? 0) + 1);
  const parts = [...counts].map(([text, n]) => `${n} ${text}`).join(', ');
  const n = rejections.length;
  return `${n} ${n === 1 ? 'suggestion was blocked before it reached' : 'suggestions were blocked before they reached'} your brief: ${parts}.`;
}

/**
 * Near the top of Review: says what the checks blocked and jumps to the trust panel. A plain sheet
 * panel like "Before you quote" (no red, no verdict); absent when nothing was rejected.
 */
export function TrustBanner({ rejections, onJump }: { rejections: readonly Rejection[]; onJump: () => void }) {
  const text = blockedSummary(rejections);
  if (!text) return null;
  return (
    <section
      aria-label="Suggestions the checks blocked"
      data-testid="trust-banner"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-sheet-edge bg-sheet px-4 py-2.5 shadow-sheet print-brief:hidden sm:px-5"
    >
      <NoteIcon className="size-5 shrink-0 text-ink-muted" />
      <p className="min-w-0 flex-1 text-[0.98rem]">{text}</p>
      <button
        type="button"
        onClick={onJump}
        className="inline-flex min-h-11 items-center rounded-md border-[1.5px] border-ink px-3.5 text-[0.95rem] font-semibold hover:bg-quote-bg"
      >
        See what was blocked
      </button>
    </section>
  );
}
