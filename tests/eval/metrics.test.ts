import { describe, expect, it } from 'vitest';
import type { Label } from '../../eval/cases';
import { quoteFidelity, scoreCase, summarise, valuesMatch } from '../../eval/metrics';
import { analyze } from '../../src/core/pipeline';

const NOW = new Date('2026-12-05T00:00:00.000Z');
const TEXT = 'Build a modern website quickly.';
const label = (expected: Label['expected']): Label => ({ id: 't', text: TEXT, projectType: 'auto', chat: false, expectedType: 'website', expected });

describe('eval metrics', () => {
  it('values match by containment, case- and space-insensitive', () => {
    expect(valuesMatch('5 Pages', '5  pages')).toBe(true);
    expect(valuesMatch('5 page', '5 pages')).toBe(true);
    expect(valuesMatch('blog', 'login')).toBe(false);
    expect(valuesMatch('', 'x')).toBe(false);
  });

  it('scores statuses, Missing recall, vague recall and unlabelled Confirmed items', async () => {
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const s = scoreCase(label([
      { field: 'deliverable', status: 'confirmed', value: 'website' },
      { field: 'design_style', status: 'unclear', value: 'modern', vague: true },
      { field: 'deadline', status: 'confirmed', value: 'quickly' }, // deliberately wrong label
      { field: 'budget', status: 'missing' },
    ]), r, TEXT);
    expect(s.entries.map((e) => [e.field, e.predicted, e.correct])).toEqual([
      ['deliverable', 'confirmed', true], ['design_style', 'unclear', true], ['deadline', 'unclear', false], ['budget', 'missing', true],
    ]);
    expect(s.typeCorrect).toBe(true);
    expect(s.quoteFailures).toEqual([]);
    const sum = summarise([s]);
    expect(sum.statusAccuracy).toEqual({ hit: 3, n: 4, pct: 75 });
    expect(sum.vagueRecall.pct).toBe(100);
    expect(sum.codeMixedVagueRecall.n).toBe(0); // "modern" is English
    expect(sum.missingRecall).toEqual({ hit: 1, n: 1, pct: 100 });
  });

  it('flags Confirmed items no label covers and stated fields shown Missing', async () => {
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const s = scoreCase(label([{ field: 'budget', status: 'confirmed', value: '₹5' }]), r, TEXT);
    expect(s.unlabelledConfirmed).toEqual([{ field: 'deliverable', value: 'website' }]);
    expect(s.fakeGaps).toEqual(['budget']);
  });

  it('quote fidelity fails when a stored quote is not the source text at its offsets', async () => {
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    expect(quoteFidelity(r, TEXT).failures).toEqual([]);
    const tampered = { ...r, items: r.items.map((i) => (i.value === 'website' ? { ...i, value: 'web site' } : i)) };
    expect(quoteFidelity(tampered, TEXT).failures).toHaveLength(1);
  });
});

describe('isCodeMixed', () => {
  it('is true only for Hinglish or Devanagari vague words', async () => {
    const { isCodeMixed } = await import('../../eval/metrics');
    expect(isCodeMixed('jaldi')).toBe(true);
    expect(isCodeMixed('जल्दी')).toBe(true);
    expect(isCodeMixed('modern')).toBe(false);
    expect(isCodeMixed(undefined)).toBe(false);
  });
});
