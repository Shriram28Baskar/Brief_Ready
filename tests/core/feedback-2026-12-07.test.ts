/** Regressions found in the 2026-12-07 timed user sessions (docs/USER_FEEDBACK.md §4). */
import { describe, expect, it } from 'vitest';
import { displayFor, withoutFieldLabel } from '../../src/core/display';
import { mergeReply } from '../../src/core/ledger';
import { findLexiconHits } from '../../src/core/lexicon';
import { buildQuestions } from '../../src/core/questions';
import { extractRuleCandidates } from '../../src/core/rules/extractors';
import { typeCheck } from '../../src/core/rules/layer2a';
import { contextChecks } from '../../src/core/rules/layer3';
import { segmentText } from '../../src/core/text/segment';
import type { LedgerItem, Norm } from '../../src/core/types';

const NOW = new Date('2026-12-07T10:00:00Z');
const pairs = (text: string) =>
  extractRuleCandidates(segmentText(text, 'request', { chat: false }), NOW).map((c) => `${c.field}=${c.value}`);

describe('1. a list of things the client will provide is not a deliverable', () => {
  it('"the text, images, and logo" is one content_provider span and no deliverable', () => {
    const p = pairs('I will provide the text, images, and logo.');
    expect(p).toEqual(['content_provider=I will provide the text, images, and logo']);
  });
  it('"and" lists without commas too', () => {
    expect(pairs('I will send the photos and video.')).toEqual(['content_provider=I will send the photos and video']);
  });
  it('a deliverable after a separate clause is still found', () => {
    expect(pairs('I will provide the text. Need a logo.')).toContain('deliverable=logo');
  });
  it('a plain provided noun is unchanged', () => {
    expect(pairs('I will provide the logo.')).toEqual(['content_provider=I will provide the logo']);
  });
});

describe('2. creative size specs', () => {
  it('"aesthetic" is a vague style word', () => {
    expect(findLexiconHits('something aesthetic').map((h) => h.entry.category)).toContain('style');
  });
  it.each(['30 seconds', '2 mins', '1080 × 1920', '1920x1080', '9:16', '16:9', '1:1', 'MP4', 'mov', 'PNG', 'A4', 'a3'])(
    'size "%s" is an explicit value',
    (v) => {
      const r = typeCheck('size', v, NOW);
      expect(r.flags).toEqual([]);
      expect(r.norm).not.toBeNull();
    },
  );
  it('"30 seconds" is a duration count', () => {
    expect(typeCheck('size', '30 seconds', NOW).norm).toEqual({ kind: 'count', n: 30, unit: 'second' });
  });
  it('unrelated text is still unparsed', () => {
    expect(typeCheck('size', 'big', NOW).flags.map((f) => f.code)).toEqual(['unparsed_value']);
  });

  const item = (value: string, norm: Norm, at: number): LedgerItem => ({
    id: `reply-1:size:${at}`, field: 'size', status: 'confirmed', reasonCode: 'explicit', reason: 'r', value, norm, polarity: 'required',
    quote: value, quoteSpan: { doc: 'reply-1', start: at, end: at + value.length }, valueSpan: { doc: 'reply-1', start: at, end: at + value.length },
    speaker: 'client', display: `Size: ${value}`, foundBy: ['ai'], source: 'client',
    verification: { layer1: 'pass', layer2: 'supported', layer3: [], level: 'ai-verified' }, questionIds: [], history: [],
  });
  const missing: LedgerItem = {
    ...item('x', { kind: 'text', text: 'x' }, 0), id: 'missing:size', status: 'missing', reasonCode: 'not_mentioned', value: null, norm: null,
    quote: null, quoteSpan: null, valueSpan: null, speaker: null, source: 'checklist', display: 'Size: To be confirmed',
  };
  it('a duration, a resolution, a ratio and a format coexist after a reply', () => {
    const reply = [
      typeCheck('size', '30 seconds', NOW), typeCheck('size', '1080 × 1920', NOW), typeCheck('size', '9:16', NOW), typeCheck('size', 'MP4', NOW),
    ].map((t, k) => item(['30 seconds', '1080 × 1920', '9:16', 'MP4'][k], t.norm!, k * 20));
    const { items } = mergeReply([missing], reply, 'reply-1', '2026-12-07T10:00:00Z');
    expect(items.map((i) => i.value)).toEqual(['30 seconds', '1080 × 1920', '9:16', 'MP4']);
    expect(items.every((i) => i.status === 'confirmed')).toBe(true);
  });
  it('unclear items from the same reply are not overwritten by each other', () => {
    const unclear = (v: string, k: number): LedgerItem => ({ ...item(v, { kind: 'text', text: v }, k * 20), status: 'unclear', reasonCode: 'hedged' });
    const { items } = mergeReply([missing], [unclear('a', 0), unclear('b', 1)], 'reply-1', '2026-12-07T10:00:00Z');
    expect(items.map((i) => i.value)).toEqual(['a', 'b']);
  });
});

describe('3. hedges stop at clause boundaries', () => {
  const t = 'android first, ios later maybe';
  const at = (v: string) => ({ start: t.indexOf(v), end: t.indexOf(v) + v.length });
  const flags = (v: string) => contextChecks('platform', at(v), { start: 0, end: t.length }, t).flags.map((f) => f.code);
  it('"android first" stays clear', () => expect(flags('android')).toEqual([]));
  it('"ios later maybe" stays hedged', () => expect(flags('ios')).toEqual(['hedged']));
  it('a hedge still reaches across no boundary', () => {
    const s = 'maybe 20k';
    expect(contextChecks('budget', { start: 6, end: 9 }, { start: 0, end: 9 }, s).flags.map((f) => f.code)).toEqual(['hedged']);
  });
});

describe('3b. budget question acknowledges a stated amount', () => {
  const budget: LedgerItem = {
    id: 'b', field: 'budget', status: 'unclear', reasonCode: 'missing_unit', reason: '', value: 'around 40k', norm: { kind: 'money', amount: 40000, currency: null },
    polarity: 'required', quote: 'around 40k ok?', quoteSpan: null, valueSpan: null, speaker: 'client', display: '', foundBy: ['rule'], source: 'client',
    verification: { layer1: 'pass', layer2: 'rules-only', layer3: [], level: 'rule-detected' }, questionIds: [], history: [],
  };
  it('asks to confirm the exact amount and currency', () => {
    const q = buildQuestions([{ ...budget, value: '40k' }], 'general').find((x) => x.field === 'budget')!;
    expect(q.text.en).toBe('You said "40k" — can you confirm the exact amount and currency (₹ or $)?');
    expect(q.text.hinglish).toContain('"40k"');
  });
  it('a budget with no number keeps the open question', () => {
    const q = buildQuestions([{ ...budget, value: 'low', norm: { kind: 'text', text: 'low' }, reasonCode: 'vague_term' }], 'general').find((x) => x.field === 'budget')!;
    expect(q.text.en).toContain('what budget do you have in mind');
  });
});

describe('5. Reply rows do not repeat the field label', () => {
  it('strips the "Label: " prefix of the display', () => {
    expect(withoutFieldLabel('budget', displayFor('budget', '₹6,000 INR', { kind: 'money', amount: 6000, currency: 'INR' }, 'required'))).toBe('₹6,000 INR');
    expect(withoutFieldLabel('revisions', 'Revisions: 2 rounds of revisions')).toBe('2 rounds of revisions');
  });
  it('leaves a display without the prefix alone', () => {
    expect(withoutFieldLabel('size', '5 pages')).toBe('5 pages');
  });
});
