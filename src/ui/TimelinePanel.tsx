'use client';
/**
 * Request → Reply 1 → Reply 2 timeline with diffs (Round 3 improvement 2). Read-only overview built
 * by core/timeline.ts from what each reply actually changed; Undo stays in "What changed" below.
 * Status is always a word, never colour alone.
 */
import { FIELD_LABELS, withoutFieldLabel } from '@/core/display';
import type { TimelineState, TimelineStep } from '@/core/timeline';
import type { FieldKey } from '@/core/types';
import { STATUS_META } from './labels';

function stateText(field: FieldKey, s: TimelineState | null): string {
  if (!s) return 'not in the brief';
  if (s.status === 'missing' || s.value === null) return 'To be confirmed';
  return withoutFieldLabel(field, s.display);
}

const STATUS_INK = {
  confirmed: 'text-ok-ink',
  unclear: 'text-warn-ink',
  missing: 'text-miss-ink',
} as const;

const countsLine = (c: TimelineStep['counts']) => `${c.confirmed} Confirmed · ${c.unclear} Unclear · ${c.missing} Missing`;

export function TimelinePanel({ steps }: { steps: readonly TimelineStep[] }) {
  if (steps.length < 2) return null;
  return (
    <section aria-labelledby="timeline-heading" data-testid="timeline" className="rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet sm:px-6">
      <h3 id="timeline-heading" className="text-[1.35rem] leading-tight sm:text-[1.6rem]">Timeline</h3>
      <p className="text-[0.95rem] text-ink-muted">What each message changed, oldest first.</p>
      <ol className="relative mt-4 space-y-4">
        {steps.map((s, idx) => (
          <li key={s.doc} data-testid={`timeline-${s.doc}`} className="relative pl-7">
            {idx < steps.length - 1 && (
              <span aria-hidden="true" className="absolute -bottom-5 left-[0.4375rem] top-5 w-0.5 bg-sheet-edge" />
            )}
            <span
              aria-hidden="true"
              className={`absolute left-0 top-1.5 z-10 size-4 rounded-full border-2 ${
                s.doc === 'request' ? 'border-ink bg-sheet' : 'border-shell bg-shell'
              }`}
            />
            <p className="font-semibold">
              {s.label} <span className="font-normal text-ink-muted">— {countsLine(s.counts)}</span>
            </p>
            {s.doc !== 'request' && s.diffs.length === 0 && <p className="text-[0.95rem] text-ink-muted">No changes.</p>}
            {s.diffs.length > 0 && (
              <ul className="mt-1.5 space-y-1 text-[0.95rem]">
                {s.diffs.map((d) => (
                  <li key={d.changeId} className={d.undone ? 'text-ink-muted' : ''}>
                    <span className={d.undone ? 'line-through decoration-ink-muted/70' : ''}>
                      <span className="font-semibold">{FIELD_LABELS[d.field]}:</span>{' '}
                      <span className="text-ink-muted">{stateText(d.field, d.before)}</span>{' '}
                      <span className={`text-[0.85rem] font-semibold ${d.before ? STATUS_INK[d.before.status] : 'text-ink-muted'}`}>
                        ({d.before ? STATUS_META[d.before.status].label : 'new'})
                      </span>
                      {' → '}
                      <span className="font-medium text-ink">{stateText(d.field, d.after)}</span>{' '}
                      <span className={`text-[0.85rem] font-semibold ${STATUS_INK[d.after.status]}`}>
                        ({STATUS_META[d.after.status].label}{d.kind === 'change_request' ? ', change request' : ''})
                      </span>
                    </span>
                    {d.undone && <span className="ml-2 text-[0.875rem]">Undone</span>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
