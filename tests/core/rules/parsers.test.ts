import { describe, expect, it } from 'vitest';
import {
  digitsInQuote,
  findCounts,
  findDates,
  findMoney,
  parseCount,
  parseDate,
  parseMoney,
} from '../../../src/core/rules/parsers';
import { flag } from '../../../src/core/rules/flags';
import { typeCheck } from '../../../src/core/rules/layer2a';

const NOW = new Date('2026-12-05T10:00:00Z');

describe('parseCount', () => {
  it.each([
    ['5 pages', 5, 'page'],
    ['3 screens', 3, 'screen'],
    ['one video', 1, 'video'],
    ['paanch pages', 5, 'page'],
    ['2 rounds', 2, 'round'],
    ['around 5 pages', 5, 'page'],
    ['10 sections', 10, 'section'],
  ])('%s → %i %s', (v, n, unit) => {
    expect(parseCount(v)).toEqual({ n, unit });
  });
  it('returns null without a unit', () => {
    expect(parseCount('5')).toBeNull();
    expect(parseCount('pages')).toBeNull();
  });
  it('does not read numbers inside words', () => {
    expect(parseCount('v25 pages')).toBeNull();
  });
});

describe('parseDate', () => {
  it.each([
    ['20 Dec', '2026-12-20'],
    ['20th December 2026', '2026-12-20'],
    ['Dec 20', '2026-12-20'],
    ['December 20th, 2026', '2026-12-20'],
    ['20/12/2026', '2026-12-20'],
    ['20-12-26', '2026-12-20'],
    ['2026-12-20', '2026-12-20'],
    ['by 5 Jan', '2027-01-05'], // year-less, already past this year → next year
    ['1 Dec', '2027-12-01'],
    ['5 Dec', '2026-12-05'], // today counts as upcoming
    ['03/04/2027', '2027-04-03'], // dd/mm (Indian convention)
  ])('%s → %s', (v, iso) => {
    expect(parseDate(v, NOW)).toBe(iso);
  });
  it('rejects impossible or relative dates', () => {
    expect(parseDate('31/02/2027', NOW)).toBeNull();
    expect(parseDate('next week', NOW)).toBeNull();
    expect(parseDate('Monday', NOW)).toBeNull();
    expect(parseDate('may be', NOW)).toBeNull();
  });
});

describe('parseMoney', () => {
  it.each([
    ['₹1,50,000', 150000, 'INR'],
    ['Rs 25000', 25000, 'INR'],
    ['Rs. 2 lakh', 200000, 'INR'],
    ['INR 1.5 lakhs', 150000, 'INR'],
    ['₹25,000', 25000, 'INR'],
    ['$500', 500, 'USD'],
    ['USD 2k', 2000, 'USD'],
    ['25000 rupees', 25000, 'INR'],
    ['15000/-', 15000, 'INR'],
    ['₹1 crore', 10000000, 'INR'],
    ['20k', 20000, null],
    ['20000', 20000, null],
  ])('%s → %i %s', (v, amount, currency) => {
    expect(parseMoney(v)).toEqual({ amount, currency });
  });
  it.each([
    ['€2,500', 2500, 'EUR'],
    ['EUR 1.5k', 1500, 'EUR'],
    ['800 euros', 800, 'EUR'],
    ['£1,200', 1200, 'GBP'],
    ['GBP 900', 900, 'GBP'],
    ['500 pounds', 500, 'GBP'],
    ['AED 15,000', 15000, 'AED'],
    ['3000 dirhams', 3000, 'AED'],
    ['SGD 4k', 4000, 'SGD'],
    ['AUD 2,000', 2000, 'AUD'],
    ['CAD 1800', 1800, 'CAD'],
  ])('overseas client: %s → %i %s', (v, amount, currency) => {
    expect(parseMoney(v)).toEqual({ amount, currency });
  });
  it('currency codes need word boundaries ("audio", "sgdx" are not money)', () => {
    expect(findMoney('audio 500 clips')).toEqual([]);
    expect(findMoney('sgdx 500')).toEqual([]);
  });
  it('returns null for non-money', () => {
    expect(parseMoney('cheap')).toBeNull();
    expect(parseMoney('5 pages')).toBeNull();
  });
});

describe('count ranges (review #2)', () => {
  it.each(['5-6 pages', '5–6 pages', '5 - 6 pages', '5 to 6 pages', 'five to six pages'])('%s is one range span', (v) => {
    const text = `Need ${v} please`;
    const hits = findCounts(text);
    expect(hits.map((h) => text.slice(h.start, h.end))).toEqual([v]);
    expect(hits[0].value).toEqual({ n: 6, min: 5, unit: 'page' });
  });
  it('a plain count has no range', () => {
    expect(parseCount('6 pages')).toEqual({ n: 6, unit: 'page' });
  });
  it('a date is not a range ("20-12-26 pages" stays out)', () => {
    expect(findCounts('on 2026-12-20, 3 pages').map((h) => h.value)).toEqual([{ n: 3, unit: 'page' }]);
  });
  it('Layer 2a: a range is hedged, never a single count', () => {
    expect(typeCheck('size', '5-6 pages', NOW)).toEqual({ norm: { kind: 'text', text: '5-6 pages' }, flags: [flag('hedged', 'range:5-6 pages')] });
    expect(typeCheck('revisions', '2 to 3 revisions', NOW).flags).toEqual([flag('hedged', 'range:2 to 3 revisions')]);
  });
});

describe('finders return spans in text', () => {
  it('findCounts/findDates/findMoney', () => {
    const text = 'Need 5 pages by 20 Dec, budget ₹25,000 and 2 revisions';
    expect(findCounts(text).map((c) => text.slice(c.start, c.end))).toEqual(['5 pages', '2 revisions']);
    expect(findDates(text).map((d) => text.slice(d.start, d.end))).toEqual(['20 Dec']);
    expect(findMoney(text).map((m) => text.slice(m.start, m.end))).toEqual(['₹25,000']);
  });
  it('does not treat dates or counts as money', () => {
    expect(findMoney('20/12/2026 and 5 pages')).toEqual([]);
  });
});

describe('digitsInQuote', () => {
  it('requires every digit run in the value to appear in the quote', () => {
    expect(digitsInQuote('5 pages', 'need 5 pages')).toBe(true);
    expect(digitsInQuote('8 pages', 'need 5 pages')).toBe(false);
    expect(digitsInQuote('website', 'need a website')).toBe(true);
  });
});

describe('typeCheck (Layer 2a)', () => {
  const codes = (r: ReturnType<typeof typeCheck>) => r.flags.map((f) => f.code);

  it('deadline: absolute date → date norm, no flags', () => {
    expect(typeCheck('deadline', '20 Dec', NOW)).toEqual({ norm: { kind: 'date', iso: '2026-12-20' }, flags: [] });
  });
  it('deadline: relative wording → relative_date', () => {
    expect(codes(typeCheck('deadline', 'next week', NOW))).toEqual(['relative_date']);
    expect(codes(typeCheck('deadline', 'kal', NOW))).toEqual(['relative_date']);
    expect(codes(typeCheck('deadline', 'within 2 weeks', NOW))).toEqual(['relative_date']);
  });
  it('deadline: anything else → unparsed_value', () => {
    expect(codes(typeCheck('deadline', 'quickly', NOW))).toEqual(['unparsed_value']);
  });
  it('budget: money with currency → money norm', () => {
    expect(typeCheck('budget', '₹25,000', NOW)).toEqual({ norm: { kind: 'money', amount: 25000, currency: 'INR' }, flags: [] });
  });
  it('budget: number without currency → missing_unit', () => {
    const r = typeCheck('budget', '20k', NOW);
    expect(r.norm).toEqual({ kind: 'money', amount: 20000, currency: null });
    expect(codes(r)).toEqual(['missing_unit']);
  });
  it('budget: vague words → unparsed_value (Layer 3 adds vague_term)', () => {
    expect(codes(typeCheck('budget', 'cheap', NOW))).toEqual(['unparsed_value']);
  });
  it('size: count → count norm; else unparsed', () => {
    expect(typeCheck('size', '5 pages', NOW)).toEqual({ norm: { kind: 'count', n: 5, unit: 'page' }, flags: [] });
    expect(codes(typeCheck('size', 'few', NOW))).toEqual(['unparsed_value']);
  });
  it('revisions: count when possible, otherwise text without a flag', () => {
    expect(typeCheck('revisions', '2 revisions', NOW).norm).toEqual({ kind: 'count', n: 2, unit: 'revision' });
    expect(typeCheck('revisions', 'unlimited revisions', NOW)).toEqual({ norm: { kind: 'text', text: 'unlimited revisions' }, flags: [] });
  });
  it('other fields → normalised text norm', () => {
    expect(typeCheck('deliverable', ' Website ', NOW)).toEqual({ norm: { kind: 'text', text: 'website' }, flags: [] });
  });
});
