'use client';
/**
 * Trust panel (spec S1): every AI or rule suggestion the checks rejected, with the layer that
 * rejected it. Rejected words never reach the ledger, the brief or the questions.
 */
import { FIELD_LABELS } from '@/core/display';
import type { DocId, FieldKey, LedgerItem, Rejection } from '@/core/types';
import { replyLabel } from './ReplyPanel';

export const TRUST_ID = 'trust-panel';

const LAYER: Record<Rejection['layer'], string> = {
  1: 'Layer 1 · source check',
  2: 'Layer 2 · support check',
  3: 'Layer 3 · context check',
};

const fieldLabel = (f: string) => FIELD_LABELS[f as FieldKey] ?? f;

interface Props {
  sources: readonly { doc: DocId; rejections: readonly Rejection[] }[];
  /** Current ledger, to count the AI suggestions that were kept. */
  items: readonly LedgerItem[];
  aiUsed: boolean;
}

export function TrustPanel({ sources, items, aiUsed }: Props) {
  const total = sources.reduce((n, s) => n + s.rejections.length, 0);
  const keptAi = items.filter((i) => i.foundBy.includes('ai')).length;
  return (
    <section aria-labelledby={`${TRUST_ID}-heading`} id={TRUST_ID} tabIndex={-1} className="rounded-lg border border-sheet-edge bg-sheet shadow-sheet" data-testid="trust-panel">
      <div className="border-b border-sheet-edge px-5 py-3 sm:px-6">
        <h3 id={`${TRUST_ID}-heading`} className="text-[1.35rem] leading-tight sm:text-[1.6rem]">
          Trust panel — what the checks threw out
        </h3>
        <p className="text-[0.95rem] text-ink-muted">
          {aiUsed
            ? `The AI only points at words; code decides. ${keptAi} AI-found point${keptAi === 1 ? '' : 's'} passed every check; ${total} suggestion${total === 1 ? ' was' : 's were'} rejected.`
            : `Rules only for this analysis, so the AI suggested nothing. ${total} suggestion${total === 1 ? ' was' : 's were'} rejected.`}
        </p>
      </div>
      {total === 0 ? (
        <p className="px-5 py-4 sm:px-6">Nothing was rejected: every suggestion was found in the client’s own words.</p>
      ) : (
        sources.filter((s) => s.rejections.length > 0).map((s) => (
          <div key={s.doc} className="border-t border-sheet-edge first:border-t-0">
            {sources.length > 1 && <h4 className="px-5 pt-3 font-semibold sm:px-6">{s.doc === 'request' ? 'Request' : replyLabel(s.doc)}</h4>}
            <ul className="divide-y divide-sheet-edge">
              {s.rejections.map((r, k) => (
                <li key={k} className="px-5 py-3 sm:px-6">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-semibold">{fieldLabel(r.field)}</span>
                    {r.value && <span className="font-mono">“{r.value}”</span>}
                    <span className="ml-auto rounded-md border border-sheet-edge px-2 py-0.5 text-sm text-ink-muted">{LAYER[r.layer]}</span>
                  </p>
                  <p className="text-[0.95rem]">
                    <span className="font-semibold">Rejected:</span> {r.reason}
                  </p>
                  {r.quote && r.quote !== r.value && <p className="font-mono text-[0.95rem] text-ink-muted">from “{r.quote}”</p>}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
