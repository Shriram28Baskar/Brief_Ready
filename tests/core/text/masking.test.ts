import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  findProtectedSpans,
  maskText,
  toOriginalOffset,
  toOriginalSpan,
} from '../../../src/core/text/masking';
import type { MaskEntry } from '../../../src/core/text/masking';

/** Rebuilds the original by swapping each placeholder back for its source token. */
function unmask(original: string, masked: string, entries: MaskEntry[]): string {
  let out = '';
  let cursor = 0;
  for (const e of [...entries].sort((a, b) => a.maskedStart - b.maskedStart)) {
    out += masked.slice(cursor, e.maskedStart) + original.slice(e.origStart, e.origEnd);
    cursor = e.maskedEnd;
  }
  return out + masked.slice(cursor);
}

describe('maskText: PII', () => {
  it('masks an email with [EMAIL_1]', () => {
    const r = maskText('Mail me at riya.k@example.co.in please.');
    expect(r.masked).toBe('Mail me at [EMAIL_1] please.');
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ kind: 'EMAIL', placeholder: '[EMAIL_1]', origStart: 11, origEnd: 31 });
  });

  it('masks http(s) and www links, excluding trailing punctuation', () => {
    const r = maskText('See https://example.com/menu?a=1, and www.foo.in/about.');
    expect(r.masked).toBe('See [LINK_1], and [LINK_2].');
    expect(r.entries.map((e) => e.placeholder)).toEqual(['[LINK_1]', '[LINK_2]']);
  });

  it('does not mask bare domains', () => {
    const text = 'Built with Next.js, like mybakery.com does.';
    expect(maskText(text)).toEqual({ masked: text, entries: [] });
  });

  it.each(['+91 98765 43210', '+91-9876543210', '09876543210', '9876543210', '98765 43210'])(
    'masks phone %s as [PHONE_1]',
    (phone) => {
      const r = maskText(`Call me on ${phone} today`);
      expect(r.masked).toBe('Call me on [PHONE_1] today');
      expect(r.entries[0]).toMatchObject({ kind: 'PHONE', origStart: 11, origEnd: 11 + phone.length });
    },
  );

  it('masks generic 8-15 digit numbers with an optional +', () => {
    expect(maskText('office 022-2345-6789 ok').masked).toBe('office [PHONE_1] ok');
    expect(maskText('intl +44 20 7946 0958 ok').masked).toBe('intl [PHONE_1] ok');
  });

  it('numbers placeholders per kind in text order', () => {
    const r = maskText('a@b.com 9876543210 c@d.org https://x.io 9123456789');
    expect(r.masked).toBe('[EMAIL_1] [PHONE_1] [EMAIL_2] [LINK_1] [PHONE_2]');
  });

  it('returns the text unchanged and no entries when there is no PII', () => {
    const text = 'Need a modern site with 5 pages by 20 Dec, budget ₹1,50,000.';
    expect(maskText(text)).toEqual({ masked: text, entries: [] });
  });

  it('records masked offsets that slice to the placeholder', () => {
    const r = maskText('x a@b.com y 9876543210 z');
    for (const e of r.entries) expect(r.masked.slice(e.maskedStart, e.maskedEnd)).toBe(e.placeholder);
  });
});

describe('maskText: protected money, dates and counts', () => {
  it.each([
    '₹1,50,000',
    'Rs 25000',
    'Rs. 25,000',
    'INR 150000',
    'USD 2500',
    '1,50,00,000',
    'budget ₹1,50,00,000',
    'budget 15000000 rupees',
    '20/12/2026',
    '2026-12-20',
    '20-12-26',
    'call me 20/12/2026',
    'need 12 pages',
    '20th December 2026',
  ])('leaves %s unchanged', (text) => {
    expect(maskText(text)).toEqual({ masked: text, entries: [] });
  });

  it('still masks a phone next to protected values', () => {
    const r = maskText('₹1,50,000 by 20/12/2026, call 9876543210');
    expect(r.masked).toBe('₹1,50,000 by 20/12/2026, call [PHONE_1]');
  });

  it('does not read a prefix currency as a postfix one for the number before it', () => {
    expect(maskText('+91 98765 43210 Rs 25000').masked).toBe('[PHONE_1] Rs 25000');
  });

  it('does not read phone digits before a unit word as a count', () => {
    expect(maskText('+91 98765 43210 logo').masked).toBe('[PHONE_1] logo');
  });

  it('masks a whole link even if a value seems to run past its end', () => {
    expect(maskText('https://example.com/a?b=1 logo').masked).toBe('[LINK_1] logo');
    expect(maskText('see www.x.in/2026-12-20 ok').masked).toBe('see [LINK_1] ok');
  });
});

describe('findProtectedSpans', () => {
  const kinds = (t: string) => findProtectedSpans(t).map((s) => [t.slice(s.start, s.end), s.kind]);

  it('finds money in all supported forms', () => {
    expect(kinds('₹1,50,000')).toEqual([['₹1,50,000', 'money']]);
    expect(kinds('Rs 25000')).toEqual([['Rs 25000', 'money']]);
    expect(kinds('Rs. 2.5 lakh')).toEqual([['Rs. 2.5 lakh', 'money']]);
    expect(kinds('$500')).toEqual([['$500', 'money']]);
    expect(kinds('USD 1,200.50')).toEqual([['USD 1,200.50', 'money']]);
    expect(kinds('5000 rupees')).toEqual([['5000 rupees', 'money']]);
    expect(kinds('about 20k')).toEqual([['20k', 'money']]);
    expect(kinds('2 crore')).toEqual([['2 crore', 'money']]);
    expect(kinds('1.5 lac')).toEqual([['1.5 lac', 'money']]);
    expect(kinds('50 thousand')).toEqual([['50 thousand', 'money']]);
    expect(kinds('1,50,00,000')).toEqual([['1,50,00,000', 'money']]);
  });

  it('protects overseas-client amounts too', () => {
    expect(kinds('€2,500')).toEqual([['€2,500', 'money']]);
    expect(kinds('£1200')).toEqual([['£1200', 'money']]);
    expect(kinds('AED 15,000')).toEqual([['AED 15,000', 'money']]);
    expect(kinds('800 euros')).toEqual([['800 euros', 'money']]);
    expect(maskText('budget EUR 12000000 total').masked).toBe('budget EUR 12000000 total');
  });

  it('finds dates in all §6.3 formats', () => {
    for (const d of ['20 Dec', '20th December 2026', 'Dec 20', 'December 20th', '20/12/2026', '20-12-26', '2026-12-20']) {
      expect(kinds(`by ${d} ok`)).toEqual([[d, 'date']]);
    }
  });

  it('finds counts with digits, English and Hinglish numerals', () => {
    expect(kinds('5 pages')).toEqual([['5 pages', 'count']]);
    expect(kinds('three revisions')).toEqual([['three revisions', 'count']]);
    expect(kinds('do logos')).toEqual([['do logos', 'count']]);
    expect(kinds('10 screens')).toEqual([['10 screens', 'count']]);
  });

  it('respects Unicode word boundaries', () => {
    expect(findProtectedSpans('ABC5 pages')).toEqual([]);
    expect(findProtectedSpans('pre20k')).toEqual([]);
  });

  it('returns sorted, non-overlapping spans', () => {
    const spans = findProtectedSpans('₹20k for 5 pages by 20 Dec');
    expect(spans.map((s) => s.kind)).toEqual(['money', 'count', 'date']);
    for (let i = 1; i < spans.length; i++) expect(spans[i]!.start).toBeGreaterThanOrEqual(spans[i - 1]!.end);
  });
});

describe('toOriginalOffset / toOriginalSpan', () => {
  // original: 'call 9876543210 now' ; masked: 'call [PHONE_1] now'
  const r = maskText('call 9876543210 now');
  const { entries } = r;

  it('sets up the fixture as expected', () => {
    expect(r.masked).toBe('call [PHONE_1] now');
  });

  it('keeps offsets before a placeholder', () => {
    expect(toOriginalOffset(entries, 2, 'start')).toBe(2);
    expect(toOriginalSpan(entries, { start: 0, end: 4 })).toEqual({ start: 0, end: 4 });
  });

  it('shifts offsets after a placeholder by the length delta', () => {
    // masked 'now' at 15..18 ; original 'now' at 16..19
    expect(toOriginalSpan(entries, { start: 15, end: 18 })).toEqual({ start: 16, end: 19 });
  });

  it('maps placeholder boundaries to original boundaries', () => {
    expect(toOriginalOffset(entries, 5, 'start')).toBe(5);
    expect(toOriginalOffset(entries, 5, 'end')).toBe(5);
    expect(toOriginalOffset(entries, 14, 'start')).toBe(15);
    expect(toOriginalOffset(entries, 14, 'end')).toBe(15);
  });

  it('maps an offset strictly inside a placeholder by edge', () => {
    expect(toOriginalOffset(entries, 8, 'start')).toBe(5);
    expect(toOriginalOffset(entries, 8, 'end')).toBe(15);
  });

  it('maps a span covering a placeholder to the full original token', () => {
    expect(toOriginalSpan(entries, { start: 0, end: 18 })).toEqual({ start: 0, end: 19 });
    expect(toOriginalSpan(entries, { start: 5, end: 14 })).toEqual({ start: 5, end: 15 });
  });

  it('handles adjacent placeholders and no entries', () => {
    const adj = maskText('a@b.com,https://x.io');
    expect(adj.masked).toBe('[EMAIL_1],[LINK_1]');
    expect(toOriginalSpan(adj.entries, { start: 10, end: 18 })).toEqual({ start: 8, end: 20 });
    expect(toOriginalOffset([], 7, 'end')).toBe(7);
  });
});

describe('maskText round trip (property)', () => {
  const SAFE = ['need', '5 pages', '₹1,50,000', '20/12/2026', 'site', 'Rs 25000', '2026-12-20', 'by', 'Next.js', 'logo'];
  const PII = ['riya@example.com', 'https://example.com/a?b=1', 'www.shop.in', '+91 98765 43210', '09876543210'];
  const token = fc.oneof(
    fc.constantFrom(...SAFE).map((t) => ({ t, pii: false })),
    fc.constantFrom(...PII).map((t) => ({ t, pii: true })),
  );
  const sep = fc.constantFrom(' ', ', ', '\n', ' - ');

  it('masks exactly the PII tokens and restores the original', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(token, sep), { minLength: 1, maxLength: 12 }), (parts) => {
        const original = parts.map(([tok, s]) => tok.t + s).join('');
        const { masked, entries } = maskText(original);
        const piiTokens = parts.filter(([tok]) => tok.pii).map(([tok]) => tok.t);

        expect(entries.map((e) => original.slice(e.origStart, e.origEnd))).toEqual(piiTokens);
        for (const e of entries) {
          expect(masked.slice(e.maskedStart, e.maskedEnd)).toBe(e.placeholder);
          expect(toOriginalSpan(entries, { start: e.maskedStart, end: e.maskedEnd })).toEqual({
            start: e.origStart,
            end: e.origEnd,
          });
        }
        expect(unmask(original, masked, entries)).toBe(original);
      }),
      { numRuns: 1000 },
    );
  });
});

describe('maskText — phones cannot hide behind money or count spans (security review)', () => {
  it.each([
    ['+91 98765 43210 rs', '98765'],
    ['call 9876543210 rupees', '9876543210'],
    ['+91-98765-43210 INR', '43210'],
    ['my no +44 20 7946 0958 usd', '7946'],
  ])('%s is masked', (text, digits) => {
    const { masked, entries } = maskText(text);
    expect(masked).toContain('[PHONE_1]');
    expect(masked).not.toContain(digits);
    expect(entries.filter((e) => e.kind === 'PHONE')).toHaveLength(1);
  });
  it('masks bracketed area codes', () => {
    expect(maskText('office (022) 2345 6789').masked).toBe('office [PHONE_1]');
  });
  it('still keeps real money, dates and dotted dates intact', () => {
    for (const t of ['budget Rs 25000', '₹1,50,000 by 20/12/2026', 'launch 20.12.2026', 'Rs 98765 only']) {
      expect(maskText(t).masked).toBe(t);
    }
  });
});

describe('maskText — one phone grammar (security review 2)', () => {
  it.each([
    ['+1(555)1234567', '1234567'],
    ['(+91 98765 43210)', '43210'],
    ['+44 (20) 7946 0958 usd', '7946'],
    ['Name(9876543210)', '9876543210'],
    ['call:9876543210.', '9876543210'],
  ])('%s is masked', (text, digits) => {
    const { masked } = maskText(text);
    expect(masked).toContain('[PHONE_1]');
    expect(masked).not.toContain(digits);
  });
});
