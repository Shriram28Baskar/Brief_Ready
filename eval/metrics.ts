/**
 * Eval metrics (spec §10.3). Pure functions over one analysis and its label, so they are unit-tested.
 * Values match when, after case/space folding, one contains the other ("5 pages" ~ "5 page").
 */
import type { AnalysisResult, FieldKey, LedgerItem, Status } from '../src/core/types';
import { findLexiconHits } from '../src/core/lexicon';
import type { Expected, Label } from './cases';

const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
export const valuesMatch = (a: string, b: string) => {
  const x = fold(a);
  const y = fold(b);
  return x.length > 0 && y.length > 0 && (x.includes(y) || y.includes(x));
};

export interface EntryResult {
  field: FieldKey;
  expected: Status;
  predicted: Status | 'not_found';
  value?: string;
  vague: boolean;
  correct: boolean;
}

export interface CaseScore {
  id: string;
  entries: EntryResult[];
  /** Confirmed items no label entry accounts for (a human should review each). */
  unlabelledConfirmed: { field: FieldKey; value: string }[];
  /** Fields the labels say the client stated, but the run marked Missing. */
  fakeGaps: FieldKey[];
  quoteChecks: number;
  quoteFailures: string[];
  typeCorrect: boolean | null;
  rejectionsByLayer: Record<'1' | '2' | '3', number>;
  totalMs: number;
  /** Round 3 (PDF §12): a request with more than one deliverable type. */
  bundled?: boolean;
}

const clientItems = (r: AnalysisResult) => r.items.filter((i) => i.status !== 'missing');

function predictFor(e: Expected, items: readonly LedgerItem[]): Status | 'not_found' {
  const ofField = items.filter((i) => i.field === e.field);
  if (e.status === 'missing') {
    if (ofField.some((i) => i.status === 'missing')) return 'missing';
    const required = ofField.filter((i) => i.polarity === 'required');
    return required.length === 0 ? 'not_found' : required.some((i) => i.status === 'unclear') ? 'unclear' : 'confirmed';
  }
  const polarity = e.polarity ?? 'required';
  const hit = ofField.find((i) => i.status !== 'missing' && i.polarity === polarity && i.value && e.value && valuesMatch(i.value, e.value))
    ?? (e.value ? undefined : ofField.find((i) => i.status !== 'missing' && i.polarity === polarity));
  if (hit) return hit.status;
  return ofField.some((i) => i.status === 'missing') ? 'missing' : 'not_found';
}

/** Every stored quote/value must be exactly the source text at its offsets (hard assertion). */
export function quoteFidelity(r: AnalysisResult, source: string): { checks: number; failures: string[] } {
  const failures: string[] = [];
  let checks = 0;
  for (const i of clientItems(r)) {
    checks++;
    const ok = i.quoteSpan && i.valueSpan && i.quote !== null && i.value !== null
      && source.slice(i.quoteSpan.start, i.quoteSpan.end) === i.quote
      && source.slice(i.valueSpan.start, i.valueSpan.end) === i.value
      && i.valueSpan.start >= i.quoteSpan.start && i.valueSpan.end <= i.quoteSpan.end;
    if (!ok) failures.push(`${i.id}`);
  }
  return { checks, failures };
}

export function scoreCase(label: Label, r: AnalysisResult, source: string): CaseScore {
  const entries: EntryResult[] = label.expected.map((e) => {
    const predicted = predictFor(e, r.items);
    return { field: e.field, expected: e.status, predicted, value: e.value, vague: !!e.vague, correct: predicted === e.status };
  });
  const confirmedLabels = label.expected.filter((e) => e.status === 'confirmed');
  const unlabelledConfirmed = clientItems(r)
    .filter((i) => i.status === 'confirmed')
    .filter((i) => !confirmedLabels.some((e) => e.field === i.field && (!e.value || (i.value !== null && valuesMatch(i.value, e.value)))))
    .map((i) => ({ field: i.field, value: i.value ?? '' }));
  const stated = new Set(label.expected.filter((e) => e.status !== 'missing' && (e.polarity ?? 'required') === 'required').map((e) => e.field));
  const fakeGaps = r.items.filter((i) => i.status === 'missing' && stated.has(i.field)).map((i) => i.field);
  const fid = quoteFidelity(r, source);
  const rejectionsByLayer = { '1': 0, '2': 0, '3': 0 };
  for (const x of r.rejections) rejectionsByLayer[String(x.layer) as '1' | '2' | '3']++;
  return {
    id: label.id, entries, unlabelledConfirmed, fakeGaps,
    quoteChecks: fid.checks, quoteFailures: fid.failures,
    // With expectedTypes (bundled requests), the secondary types must match too.
    typeCorrect: label.expectedType
      ? r.projectType === label.expectedType && (!label.expectedTypes || label.expectedTypes.join() === r.projectTypes.join())
      : null,
    rejectionsByLayer,
    totalMs: r.timingsMs.total ?? 0,
    bundled: (label.expectedTypes?.length ?? 0) > 1,
  };
}

/** True when the labelled value contains a Hinglish or Devanagari lexicon term. */
export const isCodeMixed = (value: string | undefined) => !!value && findLexiconHits(value).some((h) => h.entry.lang !== 'en');

export interface Ratio { hit: number; n: number; pct: number | null }
const ratio = (hit: number, n: number): Ratio => ({ hit, n, pct: n ? Math.round((hit / n) * 1000) / 10 : null });

export interface SetSummary {
  cases: number;
  statusAccuracy: Ratio;
  perField: Partial<Record<FieldKey, Ratio>>;
  perStatus: Record<Status, Ratio>;
  missingRecall: Ratio;
  vagueRecall: Ratio;
  /** Round 3 (Round 2 PDF §12): vague-term recall where the labelled vague word is Hinglish or Devanagari. */
  codeMixedVagueRecall: Ratio;
  /** Round 3 (PDF §12): Missing recall and offset fidelity on bundled requests only. */
  bundledMissingRecall: Ratio;
  bundledQuoteFidelity: Ratio;
  bundledCases: number;
  confirmedRecall: Ratio;
  unlabelledConfirmed: { id: string; field: FieldKey; value: string }[];
  fakeGaps: { id: string; field: FieldKey }[];
  quoteFidelity: Ratio;
  projectType: Ratio;
  rejectionsByLayer: Record<'1' | '2' | '3', number>;
  medianMs: number | null;
}

const fidelityOf = (scores: readonly CaseScore[]): Ratio =>
  ratio(scores.reduce((a, s) => a + s.quoteChecks - s.quoteFailures.length, 0), scores.reduce((a, s) => a + s.quoteChecks, 0));

export function summarise(scores: readonly CaseScore[]): SetSummary {
  const entries = scores.flatMap((s) => s.entries);
  const count = (xs: readonly EntryResult[]) => ratio(xs.filter((e) => e.correct).length, xs.length);
  const perField: SetSummary['perField'] = {};
  for (const f of [...new Set(entries.map((e) => e.field))]) perField[f] = count(entries.filter((e) => e.field === f));
  const typed = scores.filter((s) => s.typeCorrect !== null);
  const ms = scores.map((s) => s.totalMs).sort((a, b) => a - b);
  const rejectionsByLayer = { '1': 0, '2': 0, '3': 0 };
  for (const s of scores) for (const k of ['1', '2', '3'] as const) rejectionsByLayer[k] += s.rejectionsByLayer[k];
  return {
    cases: scores.length,
    statusAccuracy: count(entries),
    perField,
    perStatus: {
      confirmed: count(entries.filter((e) => e.expected === 'confirmed')),
      unclear: count(entries.filter((e) => e.expected === 'unclear')),
      missing: count(entries.filter((e) => e.expected === 'missing')),
    },
    missingRecall: count(entries.filter((e) => e.expected === 'missing')),
    vagueRecall: count(entries.filter((e) => e.vague)),
    codeMixedVagueRecall: count(entries.filter((e) => e.vague && isCodeMixed(e.value))),
    bundledMissingRecall: count(scores.filter((s) => s.bundled).flatMap((s) => s.entries).filter((e) => e.expected === 'missing')),
    bundledQuoteFidelity: fidelityOf(scores.filter((s) => s.bundled)),
    bundledCases: scores.filter((s) => s.bundled).length,
    confirmedRecall: count(entries.filter((e) => e.expected === 'confirmed')),
    unlabelledConfirmed: scores.flatMap((s) => s.unlabelledConfirmed.map((u) => ({ id: s.id, ...u }))),
    fakeGaps: scores.flatMap((s) => s.fakeGaps.map((field) => ({ id: s.id, field }))),
    quoteFidelity: fidelityOf(scores),
    projectType: ratio(typed.filter((s) => s.typeCorrect).length, typed.length),
    rejectionsByLayer,
    medianMs: ms.length ? ms[Math.floor((ms.length - 1) / 2)] : null,
  };
}
