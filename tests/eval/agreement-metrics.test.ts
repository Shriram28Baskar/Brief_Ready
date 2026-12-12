import { describe, expect, it } from 'vitest';
import type { Label } from '../../eval/cases';
import { agreement, cohenKappa, collapseLabel, FIELDS, type Category } from '../../eval/agreement-metrics';

const label = (expected: Label['expected']): Label => ({ id: 't', text: 'x', projectType: 'auto', chat: false, expected });

describe('collapseLabel: one category per field', () => {
  it('uses confirmed, unclear, missing, and not wanted; anything unlabelled is missing', () => {
    const c = collapseLabel(label([
      { field: 'deliverable', status: 'confirmed', value: 'website' },
      { field: 'design_style', status: 'unclear', value: 'modern' },
      { field: 'features', status: 'confirmed', value: 'login', polarity: 'excluded' },
      { field: 'budget', status: 'missing' },
    ]));
    expect(c.deliverable).toBe('confirmed');
    expect(c.design_style).toBe('unclear');
    expect(c.features).toBe('not_wanted');
    expect(c.budget).toBe('missing');
    expect(c.deadline).toBe('missing');
    expect(Object.keys(c).sort()).toEqual([...FIELDS].sort());
  });

  it('a field with a confirmed and an unclear part is unclear (any doubt counts)', () => {
    const c = collapseLabel(label([
      { field: 'features', status: 'confirmed', value: 'gallery' },
      { field: 'features', status: 'unclear', value: 'all features', vague: true },
    ]));
    expect(c.features).toBe('unclear');
  });

  it('a required statement beats a not-wanted one on the same field', () => {
    const c = collapseLabel(label([
      { field: 'features', status: 'confirmed', value: 'gallery' },
      { field: 'features', status: 'confirmed', value: 'blog', polarity: 'excluded' },
    ]));
    expect(c.features).toBe('confirmed');
  });
});

describe('cohenKappa', () => {
  const pairs = (xs: [Category, Category][]) => xs;
  it('is 1 for perfect agreement across several categories', () => {
    expect(cohenKappa(pairs([['confirmed', 'confirmed'], ['missing', 'missing'], ['unclear', 'unclear'], ['missing', 'missing']]))).toBe(1);
  });
  it('is 0 when agreement is no better than chance', () => {
    // Both raters use two categories 50/50 and agree exactly half the time.
    expect(cohenKappa(pairs([['confirmed', 'confirmed'], ['confirmed', 'missing'], ['missing', 'confirmed'], ['missing', 'missing']]))).toBe(0);
  });
  it('matches a worked example', () => {
    // 20 items: both yes 15, both no 3, A yes/B no 1, A no/B yes 1. po = .9, pe = .8*.8 + .2*.2 = .68, kappa = .22/.32 = .6875
    const xs: [Category, Category][] = [
      ...Array<[Category, Category]>(15).fill(['confirmed', 'confirmed']),
      ...Array<[Category, Category]>(3).fill(['missing', 'missing']),
      ['confirmed', 'missing'], ['missing', 'confirmed'],
    ];
    expect(cohenKappa(xs)).toBeCloseTo(0.6875, 4);
  });
  it('is null when both raters used a single category (kappa is undefined)', () => {
    expect(cohenKappa(pairs([['missing', 'missing'], ['missing', 'missing']]))).toBeNull();
  });
  it('is null with no pairs', () => {
    expect(cohenKappa([])).toBeNull();
  });
});

describe('agreement', () => {
  it('counts agreeing fields and lists the disagreements by case and field', () => {
    const a = { 'c1': collapseLabel(label([{ field: 'budget', status: 'confirmed', value: '5k' }])), 'c2': collapseLabel(label([])) };
    const b = { 'c1': collapseLabel(label([{ field: 'budget', status: 'unclear', value: '5k' }])), 'c2': collapseLabel(label([])) };
    const r = agreement(a, b);
    expect(r.cases).toBe(2);
    expect(r.fields).toBe(2 * FIELDS.length);
    expect(r.agreed).toBe(2 * FIELDS.length - 1);
    expect(r.disagreements).toEqual([{ id: 'c1', field: 'budget', first: 'confirmed', second: 'unclear' }]);
    expect(r.percent).toBeCloseTo(((2 * FIELDS.length - 1) / (2 * FIELDS.length)) * 100, 1);
    expect(r.kappa).not.toBeNull();
  });
  it('ignores a case only one rater labelled', () => {
    const r = agreement({ c1: collapseLabel(label([])) }, { c2: collapseLabel(label([])) });
    expect(r.cases).toBe(0);
  });
});

describe('readSheet (two-labeller benchmark)', () => {
  const full = (id: string, v = 'missing') => ({ id, labels: Object.fromEntries(FIELDS.map((f) => [f, v])) });
  it('accepts a complete sheet with a name', async () => {
    const { readSheet } = await import('../../eval/agreement-metrics');
    const r = readSheet({ labeller: 'A', requests: [full('x'), full('y', 'confirmed')] }, ['x', 'y']);
    expect(r.ok && r.labels.y.budget).toBe('confirmed');
  });
  it('refuses blanks, unknown categories, missing requests and a missing name', async () => {
    const { readSheet } = await import('../../eval/agreement-metrics');
    const blank = full('x', ''); const odd = full('y', 'maybe');
    const r = readSheet({ labeller: ' ', requests: [blank, odd] }, ['x', 'y', 'z']);
    expect(r.ok).toBe(false);
    const problems = r.ok ? [] : r.problems;
    expect(problems).toContain('labeller: write your name in "labeller"');
    expect(problems).toContain('x.deliverable: blank');
    expect(problems).toContain('y.budget: "maybe" is not a category');
    expect(problems).toContain('not labelled: z');
  });
});
