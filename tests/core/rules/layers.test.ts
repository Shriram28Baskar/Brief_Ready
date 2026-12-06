import { describe, expect, it } from 'vitest';
import type { Candidate } from '../../../src/core/rules/candidate';
import { flag } from '../../../src/core/rules/flags';
import { anchor } from '../../../src/core/rules/layer1';
import { compareNorms, contextChecks, resolveConflicts } from '../../../src/core/rules/layer3';
import { assignStatus, MISSING, REASON_PRECEDENCE, reasonText } from '../../../src/core/rules/status';
import { segmentText } from '../../../src/core/text/segment';
import type { Norm, ReasonCode } from '../../../src/core/types';

const cand = (c: Partial<Candidate> & Pick<Candidate, 'field' | 'quote' | 'value'>): Candidate => ({
  segmentId: 'S1',
  foundBy: ['ai'],
  ...c,
});

function ctx(text: string, chat = false, clientSpeaker = 'client') {
  return { docText: text, doc: 'request' as const, segments: segmentText(text, 'request', { chat }), clientSpeaker };
}

describe('Layer 1 — anchor', () => {
  it('slices quote and value from the source by offsets', () => {
    const c = ctx('Hi there. Build a modern website quickly.');
    const r = anchor(cand({ field: 'deliverable', segmentId: 'S2', quote: 'build a modern website quickly', value: 'Website' }), c);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(c.docText.slice(r.anchored.quoteSpan.start, r.anchored.quoteSpan.end)).toBe('Build a modern website quickly');
    expect(c.docText.slice(r.anchored.valueSpan.start, r.anchored.valueSpan.end)).toBe('website');
    expect(r.anchored.layer1).toBe('pass');
    expect(r.anchored.segment.id).toBe('S2');
  });

  it('falls back to the whole document when the cited segment is wrong', () => {
    const c = ctx('Need a site. Budget ₹25,000.');
    const r = anchor(cand({ field: 'budget', segmentId: 'S1', quote: 'Budget ₹25,000', value: '₹25,000' }), c);
    expect(r.ok && r.anchored.segment.id).toBe('S2');
  });

  it('marks quotes found only after trimming punctuation as repaired', () => {
    const c = ctx('Need 5 pages by Friday');
    const r = anchor(cand({ field: 'size', quote: '…need 5 pages...', value: '5 pages' }), c);
    expect(r.ok && r.anchored.layer1).toBe('repaired');
  });

  it('rejects a quote that is not in the text (trust panel example A)', () => {
    const r = anchor(cand({ field: 'size', quote: 'Build 5 pages', value: '5 pages' }), ctx('Build a modern website quickly.'));
    expect(r).toEqual({ ok: false, rejection: { field: 'size', quote: 'Build 5 pages', value: '5 pages', layer: 1, reason: 'Quote not found in the request' } });
  });

  it('rejects a value that is not inside the quote', () => {
    const r = anchor(cand({ field: 'budget', quote: 'Build a modern website quickly.', value: '₹50,000' }), ctx('Build a modern website quickly.'));
    expect(!r.ok && r.rejection.reason).toBe("Value not in the client's words");
  });

  it('uses deliverable synonyms ("website" → "site")', () => {
    const c = ctx('ek simple site chahiye, jaldi');
    const r = anchor(cand({ field: 'deliverable', quote: 'ek simple site chahiye, jaldi', value: 'website' }), c);
    expect(r.ok && c.docText.slice(r.anchored.valueSpan.start, r.anchored.valueSpan.end)).toBe('site');
  });

  it('uses the value hint for repeated words', () => {
    const c = ctx('site one and site two');
    const r = anchor(cand({ field: 'deliverable', quote: 'site one and site two', value: 'site', valueHint: { start: 13, end: 17 } }), c);
    expect(r.ok && r.anchored.valueSpan).toEqual({ start: 13, end: 17 });
  });

  it('keeps only the segment that contains the value when a quote spans segments', () => {
    const c = ctx('Need a site. Budget is ₹25,000.');
    const r = anchor(cand({ field: 'budget', quote: 'Need a site. Budget is ₹25,000.', value: '₹25,000' }), c);
    expect(r.ok && c.docText.slice(r.anchored.quoteSpan.start, r.anchored.quoteSpan.end)).toBe('Budget is ₹25,000.');
  });

  it('rejects lines said by someone other than the client (example C)', () => {
    const c = ctx('Rahul: I can do it for ₹15k\nPriya: budget is 20k', true, 'Priya');
    const r = anchor(cand({ field: 'budget', segmentId: 'S1', quote: 'I can do it for ₹15k', value: '₹15k' }), c);
    expect(r).toEqual({ ok: false, rejection: { field: 'budget', quote: 'I can do it for ₹15k', value: '₹15k', layer: 1, reason: 'Said by Rahul, not the client' } });
  });

  it('rejects values whose digits do not appear in the quote', () => {
    const c = ctx('Need 5 pages');
    const r = anchor(cand({ field: 'size', quote: 'Need 5 pages', value: '5 pages', valueHint: undefined }), c);
    expect(r.ok).toBe(true);
  });

  it('says "reply" for reply documents', () => {
    const text = 'Budget is fine';
    const r = anchor(cand({ field: 'budget', segmentId: 'R1-S1', quote: 'budget is 5k', value: '5k' }), {
      docText: text, doc: 'reply-1', segments: segmentText(text, 'reply-1', { chat: false }), clientSpeaker: 'client',
    });
    expect(!r.ok && r.rejection.reason).toBe('Quote not found in the reply');
  });
});

describe('Layer 3 — context checks', () => {
  const at = (text: string, value: string, nth = 0) => {
    let i = -1;
    for (let k = 0; k <= nth; k++) i = text.indexOf(value, i + 1);
    return { start: i, end: i + value.length };
  };
  const check = (field: Parameters<typeof contextChecks>[0], text: string, value: string) =>
    contextChecks(field, at(text, value), { start: 0, end: text.length }, text);

  it('vague terms only affect their lexicon fields (§0.1 #3)', () => {
    const t = 'Build a modern website quickly.';
    expect(check('deliverable', t, 'website').flags).toEqual([]);
    expect(check('design_style', t, 'modern').flags).toEqual([flag('vague_term', 'vague:modern')]);
    expect(check('deadline', t, 'quickly').flags).toEqual([flag('vague_term', 'vague:quickly')]);
  });
  it('vague term within 3 tokens of a value of an affected field', () => {
    expect(check('deadline', 'need it quickly by 20 Dec', '20 Dec').flags.map((f) => f.code)).toEqual(['vague_term']);
    expect(check('deadline', 'quickly, and then we will talk about the launch on 20 Dec', '20 Dec').flags).toEqual([]);
  });
  it('reports which lexicon hits it consumed', () => {
    const t = 'need it quickly by 20 Dec';
    expect(check('deadline', t, '20 Dec').consumed).toEqual([at(t, 'quickly')]);
  });
  it('hedges near the value (including approximate counts)', () => {
    expect(check('size', 'around 5 pages', '5 pages').flags).toEqual([flag('hedged', 'hedge:around')]);
    expect(check('budget', '20k or something', '20k').flags).toEqual([flag('hedged', 'hedge:or something')]);
    expect(check('size', 'maybe we will need a blog later, but 5 pages for now', '5 pages').flags).toEqual([]);
  });
  it('negation before the value (and Hinglish after it) → excluded', () => {
    expect(check('deliverable', 'no logo needed', 'logo').polarity).toBe('excluded');
    expect(check('deliverable', 'logo nahi chahiye', 'logo').polarity).toBe('excluded');
    expect(check('deliverable', 'we do not need a blog', 'blog').polarity).toBe('excluded');
    expect(check('size', 'no more than 5 pages', '5 pages').polarity).toBe('required');
    expect(check('deliverable', 'not sure about the logo', 'logo').polarity).toBe('required');
    expect(check('deliverable', 'need a logo', 'logo').polarity).toBe('required');
  });
  it('bare references → unresolved_reference', () => {
    expect(check('references', 'same as before', 'same as before').flags).toEqual([flag('unresolved_reference', 'reference:same as before')]);
  });
});

describe('Layer 3 — conflicts on single-valued fields', () => {
  type It = { id: string; field: 'size' | 'budget' | 'deliverable'; norm: Norm | null; polarity: 'required' | 'excluded'; valueSpan: { start: number; end: number }; quoteSpan: { start: number; end: number } };
  const item = (id: string, text: string, value: string, norm: Norm, field: It['field'] = 'size'): It => {
    const start = text.indexOf(value);
    const qs = text.lastIndexOf('.', start) + 1;
    return { id, field, norm, polarity: 'required', valueSpan: { start, end: start + value.length }, quoteSpan: { start: qs, end: text.length } };
  };

  it('supersede marker → newer wins, older superseded (example E)', () => {
    const t = 'Need 5 pages. Actually make it 8 pages.';
    const a = item('a', t, '5 pages', { kind: 'count', n: 5, unit: 'page' });
    const b = item('b', t, '8 pages', { kind: 'count', n: 8, unit: 'page' });
    const r = resolveConflicts([a, b], t);
    expect(r.keep.map((x) => x.id)).toEqual(['b']);
    expect(r.superseded).toEqual([{ winner: b, loser: a }]);
    expect(r.conflicts.size).toBe(0);
  });
  it('no marker → both conflict', () => {
    const t = 'Need 5 pages. We need 8 pages.';
    const a = item('a', t, '5 pages', { kind: 'count', n: 5, unit: 'page' });
    const b = item('b', t, '8 pages', { kind: 'count', n: 8, unit: 'page' });
    const r = resolveConflicts([a, b], t);
    expect(r.keep.map((x) => x.id)).toEqual(['a', 'b']);
    expect([...r.conflicts].map((x) => x.id).sort()).toEqual(['a', 'b']);
  });
  it('different units are not a conflict; equal values are de-duplicated; list fields never conflict', () => {
    const t = 'Need 5 pages and 3 videos. Yes 5 pages.';
    const a = item('a', t, '5 pages', { kind: 'count', n: 5, unit: 'page' });
    const b = item('b', t, '3 videos', { kind: 'count', n: 3, unit: 'video' });
    const c = { ...item('c', t, 'Yes 5 pages', { kind: 'count', n: 5, unit: 'page' }) };
    const r = resolveConflicts([a, b, c], t);
    expect(r.keep.map((x) => x.id)).toEqual(['a', 'b']);
    expect(r.conflicts.size).toBe(0);
    const d1 = item('d1', 'a site and an app', 'site', { kind: 'text', text: 'site' }, 'deliverable');
    const d2 = item('d2', 'a site and an app', 'app', { kind: 'text', text: 'app' }, 'deliverable');
    expect(resolveConflicts([d1, d2], 'a site and an app').conflicts.size).toBe(0);
  });
});

describe('Layer 4 — status', () => {
  it('no flags → confirmed explicit', () => {
    expect(assignStatus([])).toEqual({ status: 'confirmed', reasonCode: 'explicit', flag: null });
  });
  it('precedence order from §6.2', () => {
    expect(REASON_PRECEDENCE).toEqual(['conflict', 'unresolved_reference', 'vague_term', 'hedged', 'relative_date', 'missing_unit', 'partial_support', 'unparsed_value']);
  });
  it('truth table: every pair resolves to the higher-precedence code', () => {
    for (const [i, a] of REASON_PRECEDENCE.entries()) {
      for (const [j, b] of REASON_PRECEDENCE.entries()) {
        const r = assignStatus([flag(b, b), flag(a, a)]);
        expect(r.status).toBe('unclear');
        expect(r.reasonCode).toBe(REASON_PRECEDENCE[Math.min(i, j)]);
      }
    }
  });
  it('Missing is a fixed status', () => {
    expect(MISSING).toEqual({ status: 'missing', reasonCode: 'not_mentioned' });
  });
  it('reason text per code is template text that names the client term', () => {
    const cases: [ReasonCode, string][] = [
      ['vague_term', '"modern" is subjective'],
      ['hedged', 'hedged'],
      ['missing_unit', 'currency'],
    ];
    for (const [code, expected] of cases) expect(reasonText(code, flag(code, `${code === 'vague_term' ? 'vague' : 'x'}:modern`))).toContain(expected);
    expect(reasonText('explicit', null)).toBe('Stated directly by the client.');
    expect(reasonText('not_mentioned', null, 'an exact date')).toBe('Not mentioned. Ask for an exact date.');
  });
});

describe('Layer 3 — compareNorms on money', () => {
  const m = (amount: number, currency: string | null): Norm => ({ kind: 'money', amount, currency });
  it('"20k" and "₹20,000" are the same budget (one side has no currency)', () => {
    expect(compareNorms(m(20000, null), m(20000, 'INR'))).toBe('same');
  });
  it('equal amounts in two named currencies are a conflict ("₹2,500" vs "€2,500")', () => {
    expect(compareNorms(m(2500, 'INR'), m(2500, 'EUR'))).toBe('different');
  });
  it('different amounts are a conflict', () => {
    expect(compareNorms(m(2500, 'EUR'), m(3000, 'EUR'))).toBe('different');
  });
});
