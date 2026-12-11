import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeReply } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import type { DocId, LedgerItem } from '../../src/core/types';

const NOW = new Date('2026-12-12T10:00:00Z');
const AT = NOW.toISOString();
const REQUEST = 'Need a website with 5 pages for my bakery by 20 Dec 2026, budget ₹25,000. I will send the content.';

async function items(text: string, doc: DocId = 'request'): Promise<LedgerItem[]> {
  return (await analyze({ text, doc, projectType: 'auto', chat: false, now: NOW })).items;
}
const baselineOf = (xs: readonly LedgerItem[]) => xs.filter((i) => i.status === 'confirmed');

describe('mergeReply after agreement (I1.d): later "small changes" are caught, not merged', () => {
  it('a new deliverable is a change request; the agreed items do not change', async () => {
    const prior = await items(REQUEST);
    const baseline = baselineOf(prior);
    const { items: after, changes } = mergeReply(prior, await items('Also need a logo, same price na', 'reply-1'), 'reply-1', AT, { baseline });
    const cr = changes.filter((c) => c.kind === 'change_request');
    expect(cr.map((c) => c.field)).toContain('deliverable');
    expect(cr.find((c) => c.field === 'deliverable')!.after[0].value).toBe('logo');
    expect(after).toEqual(prior);
  });

  it('a different budget is a change request, not a conflict', async () => {
    const prior = await items(REQUEST);
    const { items: after, changes } = mergeReply(prior, await items('Budget is ₹30,000 now', 'reply-1'), 'reply-1', AT, { baseline: baselineOf(prior) });
    expect(changes.map((c) => c.kind)).toEqual(['change_request']);
    expect(changes[0].field).toBe('budget');
    expect(after).toEqual(prior);
  });

  it('restating an agreed value changes nothing', async () => {
    const prior = await items(REQUEST);
    const { items: after, changes } = mergeReply(prior, await items('Yes 5 pages and ₹25,000 is right', 'reply-1'), 'reply-1', AT, { baseline: baselineOf(prior) });
    expect(changes).toEqual([]);
    expect(after).toEqual(prior);
  });

  it('answering a point that was open at agreement is merged as usual, labelled "Added after agreement"', async () => {
    const prior = await items(REQUEST);
    expect(prior.find((i) => i.field === 'revisions')?.status).toBe('missing');
    const { items: after, changes } = mergeReply(prior, await items('2 revisions please', 'reply-1'), 'reply-1', AT, { baseline: baselineOf(prior) });
    expect(changes.map((c) => c.kind)).toEqual(['confirmed_by_reply']);
    const rev = after.find((i) => i.field === 'revisions')!;
    expect(rev.status).toBe('confirmed');
    expect(rev.history.at(-1)?.note).toBe('Added after agreement');
  });

  it('a new "Not wanted" after agreement is a change request', async () => {
    const prior = await items(REQUEST);
    const { changes } = mergeReply(prior, await items('No logo needed', 'reply-1'), 'reply-1', AT, { baseline: baselineOf(prior) });
    expect(changes.some((c) => c.kind === 'change_request')).toBe(true);
  });

  it('without a baseline, the same reply merges as in Round 2', async () => {
    const prior = await items(REQUEST);
    const { changes } = mergeReply(prior, await items('Budget is ₹30,000 now', 'reply-1'), 'reply-1', AT);
    expect(changes.map((c) => c.kind)).toEqual(['conflict']);
  });

  it('property: after agreement no reply changes a baseline item (only Accept into scope can)', async () => {
    const prior = await items(REQUEST);
    const baseline = baselineOf(prior);
    const phrases = [
      'also add a blog', 'budget ₹40,000', 'make it 8 pages', 'need it by 5 Jan 2027', 'no login', 'actually 3 pages',
      'logo and video too', 'yes', 'content from you', 'Rs 10,000 only', 'WordPress please', 'by 25 Dec 2026',
    ];
    await fc.assert(fc.asyncProperty(fc.subarray(phrases, { minLength: 1 }), async (picked) => {
      const reply = await items(picked.join('. '), 'reply-1');
      const { items: after } = mergeReply(prior, reply, 'reply-1', AT, { baseline });
      for (const b of baseline) expect(after.find((i) => i.id === b.id)).toEqual(b);
    }), { numRuns: 60 });
  });
});
