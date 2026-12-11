import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { segmentText } from '../../src/core/text/segment';
import { QUOTED_SPEAKER } from '../../src/core/types';

const NOW = new Date('2026-12-12T10:00:00Z');
/** The text of every segment, with Q: for quoted ones. */
const read = (text: string) => segmentText(text, 'request', { chat: false }).map((s) => (s.speaker === QUOTED_SPEAKER ? `Q:${s.text}` : s.text));

describe('email threads: quoted history is not the client\'s current words (I3.a)', () => {
  it('lines starting with ">" at any depth', () => {
    expect(read('Budget is ₹30,000 now.\n> Budget 20k\n>> old: 10k\nThanks')).toEqual(['Budget is ₹30,000 now.', 'Q:> Budget 20k', 'Q:>> old: 10k', 'Thanks']);
  });

  it('"On … wrote:" and everything after it, also when the header wraps', () => {
    expect(read('Yes, 5 pages.\n\nOn Mon, 9 Dec 2026 at 10:15, Priya Shah <[EMAIL_1]> wrote:\nNeed 8 pages\nbudget 20k')).toEqual([
      'Yes, 5 pages.', 'Q:On Mon, 9 Dec 2026 at 10:15, Priya Shah <[EMAIL_1]> wrote:', 'Q:Need 8 pages', 'Q:budget 20k']);
    expect(read('ok\nOn Mon, 9 Dec 2026 at 10:15, Priya Shah <\n[EMAIL_1]> wrote:\nNeed 8 pages')).toEqual([
      'ok', 'Q:On Mon, 9 Dec 2026 at 10:15, Priya Shah <', 'Q:[EMAIL_1]> wrote:', 'Q:Need 8 pages']);
  });

  it('forwarded and original-message blocks', () => {
    expect(read('See below.\n---------- Forwarded message ---------\nFrom: Ravi\nNeed an app')).toEqual(['See below.', 'Q:---------- Forwarded message ---------', 'Q:From: Ravi', 'Q:Need an app']);
    expect(read('Go ahead.\n-----Original Message-----\nbudget 20k')).toEqual(['Go ahead.', 'Q:-----Original Message-----', 'Q:budget 20k']);
    expect(read('Fine.\nBegin forwarded message:\nbudget 20k')).toEqual(['Fine.', 'Q:Begin forwarded message:', 'Q:budget 20k']);
  });

  it('Outlook headers (From / Sent / To / Subject)', () => {
    const t = 'Please make it 6 pages.\n\nFrom: Priya Shah\nSent: Monday, 9 December 2026 10:15\nTo: Ravi\nSubject: Website\n\nNeed 8 pages.';
    expect(read(t)[0]).toBe('Please make it 6 pages.');
    expect(read(t).slice(1).every((s) => s.startsWith('Q:'))).toBe(true);
  });

  it('a "From:" line alone is not a header ("From: our shop in Pune")', () => {
    expect(read('From: our shop in Pune we need a website.')).toEqual(['From: our shop in Pune we need a website.']);
  });

  it('signatures ("--") and mobile footers', () => {
    expect(read('5 pages please.\n--\nPriya Shah\nCEO, budget king')).toEqual(['5 pages please.', 'Q:--', 'Q:Priya Shah', 'Q:CEO, budget king']);
    expect(read('5 pages please.\nSent from my iPhone\n> budget 20k')).toEqual(['5 pages please.', 'Q:Sent from my iPhone', 'Q:> budget 20k']);
    expect(read('ok\nGet Outlook for Android')).toEqual(['ok', 'Q:Get Outlook for Android']);
  });

  it('a Hinglish body with an English header', () => {
    expect(read('Haan 5 pages theek hai.\nOn Tue, 10 Dec 2026, Priya wrote:\n8 pages chahiye')).toEqual(['Haan 5 pages theek hai.', 'Q:On Tue, 10 Dec 2026, Priya wrote:', 'Q:8 pages chahiye']);
  });

  it('"Regards, Name" is not treated as a signature (too risky: it would eat real content)', () => {
    expect(read('Need 5 pages.\nRegards,\nPriya, budget 20k')).toEqual(['Need 5 pages.', 'Regards,', 'Priya, budget 20k']);
  });

  it('in a chat, ">" is message text, not quoted history', () => {
    const chat = segmentText('12/12/2026, 10:00 - Priya: > that was old\n12/12/2026, 10:01 - Ravi: ok', 'request', { chat: true });
    expect(chat.map((s) => s.speaker)).toEqual(['Priya', 'Ravi']);
  });

  it('through the pipeline: only the current words confirm; the quoted value is rejected with a reason', async () => {
    const text = 'We need a website with 6 pages.\n\nOn Mon, 9 Dec 2026, Priya wrote:\n> Budget ₹20,000 and 8 pages';
    const r = await analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const sizes = r.items.filter((i) => i.field === 'size' && i.status !== 'missing');
    expect(sizes.map((i) => [i.value, i.status])).toEqual([['6 pages', 'confirmed']]);
    expect(r.items.find((i) => i.field === 'budget')?.status).toBe('missing');
    expect(r.rejections.some((x) => x.reason === 'From quoted history — not the client\'s current words' && x.value === '₹20,000')).toBe(true);
  });

  it('property: no Confirmed item\'s quote lies in a quoted segment', async () => {
    const current = ['Need a website with 5 pages', 'budget ₹30,000', 'by 20 Dec 2026', 'I will send the content'];
    const quoted = ['> budget ₹50,000', 'On Mon, 9 Dec 2026, Ravi wrote:\n8 pages by 5 Jan 2027', '-----Original Message-----\nbudget 90k', '--\nRavi, 2 revisions'];
    await fc.assert(fc.asyncProperty(fc.subarray(current, { minLength: 1 }), fc.constantFrom(...quoted), async (cur, q) => {
      const text = `${cur.join('. ')}.\n${q}`;
      const r = await analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
      const quotedSegs = r.segments.filter((s) => s.speaker === QUOTED_SPEAKER);
      expect(quotedSegs.length).toBeGreaterThan(0);
      for (const i of r.items.filter((x) => x.status === 'confirmed' && x.quoteSpan)) {
        for (const s of quotedSegs) expect(i.quoteSpan!.start >= s.span.start && i.quoteSpan!.end <= s.span.end).toBe(false);
      }
    }), { numRuns: 40 });
  });
});
