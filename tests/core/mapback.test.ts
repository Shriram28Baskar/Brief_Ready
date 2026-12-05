import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mapBack, unmask } from '../../src/core/mapback';
import { analyze } from '../../src/core/pipeline';
import { maskText } from '../../src/core/text/masking';
import type { AnalysisResult } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');

async function run(original: string, chat = false) {
  const mask = maskText(original);
  const masked = await analyze({ text: mask.masked, doc: 'request', projectType: 'auto', chat, now: NOW });
  return { mask, masked, mapped: mapBack(masked, { request: { original, mask } }) };
}

function expectSlicedFromOriginal(r: AnalysisResult, original: string) {
  for (const s of r.segments) expect(original.slice(s.span.start, s.span.end)).toBe(s.text);
  for (const i of r.items) {
    if (i.valueSpan) expect(original.slice(i.valueSpan.start, i.valueSpan.end)).toBe(i.value);
    if (i.quoteSpan) expect(original.slice(i.quoteSpan.start, i.quoteSpan.end)).toBe(i.quote);
  }
}

describe('mapBack — masked offsets → original offsets', () => {
  it('re-slices quotes and values from the original text', async () => {
    const original = 'Call +91 98765 43210 or mail priya@example.com. Need 5 pages by 20 Dec, budget ₹40,000.';
    const { mapped, masked } = await run(original);
    expect(masked.segments[0].text).toContain('[PHONE_1]');
    expectSlicedFromOriginal(mapped, original);
    const size = mapped.items.find((i) => i.field === 'size')!;
    expect(size.value).toBe('5 pages');
    expect(size.quote).toBe('Need 5 pages by 20 Dec, budget ₹40,000.');
  });

  it('restores placeholders inside quotes', async () => {
    const original = 'Need a website, see www.example.com for 5 pages';
    const { mapped } = await run(original);
    const size = mapped.items.find((i) => i.field === 'size')!;
    expect(size.quote).toBe(original);
    expect(JSON.stringify(mapped)).not.toMatch(/\[(LINK|PHONE|EMAIL)_\d+\]/u);
  });

  it('leaves a result without masks unchanged', async () => {
    const original = 'Build a modern website quickly.';
    const { mapped, masked } = await run(original);
    expect(mapped).toEqual(masked);
  });

  it('only maps spans of the documents it is given', async () => {
    const original = 'Call 9876543210. Need 5 pages';
    const { masked, mask } = await run(original);
    const untouched = mapBack(masked, { 'reply-1': { original, mask } });
    expect(untouched).toEqual(masked);
  });

  it('unmask() replaces every placeholder with the original text', () => {
    const original = 'a@b.com and 9876543210';
    const mask = maskText(original);
    expect(unmask(mask.masked, { original, mask })).toBe(original);
    expect(unmask('said [EMAIL_1]', { original, mask })).toBe('said a@b.com');
    expect(unmask('no placeholders', { original, mask })).toBe('no placeholders');
  });

  it('property: every span slices exactly from the original, whatever PII is mixed in', async () => {
    const pii = fc.constantFrom('9876543210', '+91 98765 43210', 'a.b@mail.co', 'https://x.io/p?q=1', 'www.site.in', '(022) 2345 6789', '');
    const phrase = fc.constantFrom(
      'Need a website.', 'Need 5 pages.', 'budget ₹25,000', 'by 20 Dec 2026', 'no logo needed', 'make it modern', 'Actually make it 8 pages.', 'call me',
    );
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(phrase, pii), { minLength: 1, maxLength: 6 }), async (parts) => {
        const original = parts.map(([p, x]) => `${p} ${x}`).join(' ');
        const { mapped } = await run(original);
        expectSlicedFromOriginal(mapped, original);
        expect(JSON.stringify(mapped.items)).not.toMatch(/\[(LINK|PHONE|EMAIL)_\d+\]/u);
      }),
      { numRuns: 200 },
    );
  });
});
