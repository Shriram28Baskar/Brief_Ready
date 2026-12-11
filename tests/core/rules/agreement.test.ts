import { describe, expect, it } from 'vitest';
import { detectAgreement } from '../../../src/core/rules/agreement';
import { segmentText } from '../../../src/core/text/segment';

const check = (text: string, chat = false, client = 'client') => detectAgreement(segmentText(text, 'reply-1', { chat }), client);

describe('detectAgreement (I1.b): only a plain, unconditional client "yes"', () => {
  it.each([
    'yes', 'Yes, go ahead', 'ok', 'Okay, done', 'haan theek hai', 'thik hai', 'Sounds good!', 'Confirmed.', '👍', '✅ go ahead',
    'Yes, this is right. Please start.', 'ha theek hai bhai', 'agreed', 'Perfect, go ahead',
  ])('agreed: %s', (text) => {
    const r = check(text);
    expect(r.kind).toBe('agreed');
  });

  it.each([
    'yes but add a blog', 'ok but the logo should be blue', 'haan lekin ek page aur', 'maybe', 'ok?', 'yes, will confirm tomorrow',
    'yes also add Hindi version same price na?', 'Yes. Actually make it 8 pages.', 'ok let me check with my partner', 'yes if the price is 20k',
    'shayad theek hai', 'yes except the blog', 'ok, one more thing: add a gallery',
    'Yes, I have gone through the whole list you sent and everything looks broadly right to me, I will come back to you on the colours later this week',
    'haan bas ek cheez add kar do', 'not yet', 'No, not ok',
  ])('unsure: %s', (text) => {
    expect(check(text).kind).not.toBe('agreed');
  });

  it.each(['what about hosting', 'Here is the logo file', 'the budget is 25000'])('none: %s', (text) => {
    expect(check(text)).toEqual({ kind: 'none' });
  });

  it('the yes is the client segment, sliced from the reply', () => {
    const text = 'haan theek hai, go ahead';
    const r = check(text);
    expect(r.kind === 'agreed' && text.slice(r.segment.span.start, r.segment.span.end)).toBe(text);
  });

  it('a freelancer "ok" in a chat never counts as the client agreeing', () => {
    const chat = '12/12/2026, 10:00 - Ravi: ok\n12/12/2026, 10:01 - Priya: can we add a blog?';
    expect(check(chat, true, 'Priya').kind).not.toBe('agreed');
    const onlyFreelancer = '12/12/2026, 10:00 - Ravi: ok sounds good\n12/12/2026, 10:01 - Ravi: will start';
    expect(check(onlyFreelancer, true, 'Priya')).toEqual({ kind: 'none' });
  });

  it('the client agreeing in a chat counts; the freelancer lines around it do not block it', () => {
    const chat = '12/12/2026, 10:00 - Ravi: does this look right?\n12/12/2026, 10:01 - Priya: yes go ahead';
    const r = check(chat, true, 'Priya');
    expect(r.kind).toBe('agreed');
    expect(r.kind === 'agreed' && r.segment.speaker).toBe('Priya');
  });
});

describe('detectAgreement — words that are not a yes on their own', () => {
  it.each(['Sharma ji here, call me', 'that is fine print', 'Sharma ji'])('none: %s', (text) => {
    expect(check(text).kind).toBe('none');
  });
});
