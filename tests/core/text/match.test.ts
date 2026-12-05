import { describe, expect, it } from 'vitest';
import { findNormalized, findQuote, findValue } from '../../../src/core/text/match';
import type { Found } from '../../../src/core/text/match';
import { normalizeForMatch } from '../../../src/core/text/normalize';

/** Slice the ORIGINAL haystack by a returned span. */
const sliceOf = (text: string, span: Found | null): string | null =>
  span === null ? null : text.slice(span.start, span.end);

const whole = (text: string): Found => ({ start: 0, end: text.length });

describe('normalizeForMatch', () => {
  it('keeps starts/ends the same length as the output text', () => {
    for (const input of ['', 'abc', 'A  B\n\tC', '“Hi”…', 'ﬁne – ok', 'मुझे  वेबसाइट', '😀 x']) {
      const n = normalizeForMatch(input);
      expect(n.starts).toHaveLength(n.text.length);
      expect(n.ends).toHaveLength(n.text.length);
    }
  });

  it('lowercases, collapses whitespace and maps quotes, dashes and ellipsis', () => {
    expect(normalizeForMatch('A   \n\tB').text).toBe('a b');
    expect(normalizeForMatch('‘a’ ‚b‛ “c” „d‟ 1′ 2″').text).toBe(`'a' 'b' "c" "d" 1' 2"`);
    expect(normalizeForMatch('a–b—c−d').text).toBe('a-b-c-d');
    expect(normalizeForMatch('wait…').text).toBe('wait...');
  });

  it('keeps leading and trailing whitespace as single spaces', () => {
    expect(normalizeForMatch('  hi \n').text).toBe(' hi ');
  });

  it('maps each output char back to its original range', () => {
    const input = 'a  b…';
    const n = normalizeForMatch(input);
    expect(n.text).toBe('a b...');
    expect(n.starts).toEqual([0, 1, 3, 4, 4, 4]);
    expect(n.ends).toEqual([1, 3, 4, 5, 5, 5]);
  });

  it('maps astral code points to their full UTF-16 range', () => {
    const n = normalizeForMatch('😀x');
    expect(n.text).toBe('😀x');
    expect(n.starts).toEqual([0, 0, 2]);
    expect(n.ends).toEqual([2, 2, 3]);
  });
});

describe('findNormalized', () => {
  it('finds an exact match with original offsets', () => {
    const hay = 'We need a modern website.';
    expect(sliceOf(hay, findNormalized(hay, 'modern website'))).toBe('modern website');
  });

  it('is case-insensitive', () => {
    const hay = 'We need a Modern WEBSITE.';
    expect(sliceOf(hay, findNormalized(hay, 'modern website'))).toBe('Modern WEBSITE');
  });

  it('respects the [from, to) range', () => {
    const hay = 'site one and site two';
    const second = findNormalized(hay, 'site', 1);
    expect(second).toEqual({ start: 13, end: 17 });
    expect(findNormalized(hay, 'two', 0, 15)).toBeNull();
  });

  it('returns null for an empty or whitespace needle', () => {
    expect(findNormalized('abc', '')).toBeNull();
    expect(findNormalized('abc', '   ')).toBeNull();
  });
});

describe('findQuote', () => {
  it('matches exactly without repair', () => {
    const hay = 'Hello. We need a modern website. Thanks.';
    const r = findQuote(hay, 'We need a modern website');
    expect(r?.repaired).toBe(false);
    expect(sliceOf(hay, r)).toBe('We need a modern website');
  });

  it('matches across double spaces and a newline in the source', () => {
    const hay = 'We  need a\nmodern   website please';
    const r = findQuote(hay, 'need a modern website');
    expect(r?.repaired).toBe(false);
    expect(sliceOf(hay, r)).toBe('need a\nmodern   website');
  });

  it('matches curly quotes in the source with straight quotes in the quote', () => {
    const hay = 'I want a “modern” look for the shop.';
    const r = findQuote(hay, 'a "modern" look');
    expect(r?.repaired).toBe(false);
    expect(sliceOf(hay, r)).toBe('a “modern” look');
  });

  it('matches straight quotes in the source with curly quotes in the quote', () => {
    const hay = `I want a "modern" look and it's fine.`;
    const r = findQuote(hay, 'a “modern” look and it’s fine');
    expect(r?.repaired).toBe(false);
    expect(sliceOf(hay, r)).toBe(`a "modern" look and it's fine`);
  });

  it('repairs a quote with trailing "..."', () => {
    const hay = 'We need a modern website, and fast.';
    const r = findQuote(hay, 'need a modern website...');
    expect(r?.repaired).toBe(true);
    expect(sliceOf(hay, r)).toBe('need a modern website');
  });

  it('repairs a quote with a leading "…"', () => {
    const hay = 'Budget is tight. We need a modern website.';
    const r = findQuote(hay, '…We need a modern');
    expect(r?.repaired).toBe(true);
    expect(sliceOf(hay, r)).toBe('We need a modern');
  });

  it('returns null when the quote is not present', () => {
    expect(findQuote('We need a modern website.', 'we need an app')).toBeNull();
  });

  it('returns null when the stripped quote is empty', () => {
    expect(findQuote('Hello, world', '…')).toBeNull();
    expect(findQuote('Hello, world', ' "..." ')).toBeNull();
  });

  it('survives a placeholder inside the haystack and the quote', () => {
    const hay = 'Call me on [PHONE_1] for the website.';
    const r = findQuote(hay, 'call me on [PHONE_1] for');
    expect(r?.repaired).toBe(false);
    expect(sliceOf(hay, r)).toBe('Call me on [PHONE_1] for');
  });

  it('searches only within the given span', () => {
    const hay = 'site one. site two.';
    const r = findQuote(hay, 'site', { start: 10, end: hay.length });
    expect(r).toEqual({ start: 10, end: 14, repaired: false });
    expect(findQuote(hay, 'one', { start: 10, end: hay.length })).toBeNull();
  });
});

describe('findValue', () => {
  it('finds the value inside the quote span', () => {
    const hay = 'We need a modern website.';
    const quote = findQuote(hay, 'need a modern website')!;
    expect(sliceOf(hay, findValue(hay, 'website', quote))).toBe('website');
  });

  it('returns null when the value is outside the quote span', () => {
    const hay = 'We need a modern website. Budget is 20k.';
    const quote = findQuote(hay, 'Budget is 20k')!;
    expect(findValue(hay, 'website', quote)).toBeNull();
  });

  it('does not match a value inside a longer word', () => {
    const hay = 'we need a website for the shop';
    expect(findValue(hay, 'site', whole(hay))).toBeNull();
  });

  it('skips an in-word occurrence and takes the later whole word', () => {
    const hay = 'a website and a site';
    expect(findValue(hay, 'site', whole(hay))).toEqual({ start: 16, end: 20 });
  });

  it('allows a value that starts or ends with a non-word char', () => {
    const hay = 'pay ₹50000 now';
    expect(sliceOf(hay, findValue(hay, '₹50000', whole(hay)))).toBe('₹50000');
  });

  it('falls back to synonyms', () => {
    const hay = 'ek simple site chahiye';
    const r = findValue(hay, 'website', whole(hay), ['site', 'वेबसाइट']);
    expect(sliceOf(hay, r)).toBe('site');
    expect(r).toEqual({ start: 10, end: 14 });
  });

  it('finds a Devanagari synonym', () => {
    const hay = 'मुझे एक वेबसाइट चाहिए';
    const r = findValue(hay, 'website', whole(hay), ['site', 'वेबसाइट']);
    expect(sliceOf(hay, r)).toBe('वेबसाइट');
  });

  it('does not match a Devanagari synonym inside a longer word', () => {
    const hay = 'मुझे वेबसाइटें चाहिए';
    expect(findValue(hay, 'website', whole(hay), ['वेबसाइट'])).toBeNull();
  });

  it('uses the hint to select the second occurrence', () => {
    const hay = 'site one and site two';
    const hint = { start: 13, end: 17 };
    const r = findValue(hay, 'site', whole(hay), undefined, hint);
    expect(r).toEqual(hint);
    expect(sliceOf(hay, r)).toBe('site');
  });

  it('ignores a hint whose text does not equal the value', () => {
    const hay = 'site one and site two';
    const r = findValue(hay, 'site', whole(hay), undefined, { start: 9, end: 12 });
    expect(r).toEqual({ start: 0, end: 4 });
  });

  it('ignores a hint outside the within span', () => {
    const hay = 'site one and site two';
    const r = findValue(hay, 'site', { start: 0, end: 8 }, undefined, { start: 13, end: 17 });
    expect(r).toEqual({ start: 0, end: 4 });
  });

  it('returns null for an empty value', () => {
    expect(findValue('abc', '  ', whole('abc'))).toBeNull();
  });
});
