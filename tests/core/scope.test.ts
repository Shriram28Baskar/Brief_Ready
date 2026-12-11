import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeReply, type ReplyChange } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import {
  acceptChange, agreedScope, agreementBanner, buildChangeReply, buildSignOff, undoAccept,
} from '../../src/core/scope';
import type { DocId } from '../../src/core/types';
import { arbLedger } from './arb-ledger';

const NOW = new Date('2026-12-12T10:00:00Z');
const AT = NOW.toISOString();
const REQUEST = 'Need a website with 5 pages for my bakery by 20 Dec 2026, budget ₹25,000. No logo needed.';
const items = async (text: string, doc: DocId = 'request') => (await analyze({ text, doc, projectType: 'auto', chat: false, now: NOW })).items;

describe('Ask the client to confirm (I1.a)', () => {
  it('WhatsApp, English: confirmed points, not included, still to agree, and the YES line', async () => {
    const xs = await items(REQUEST);
    const msg = buildSignOff(xs, 'website', 'whatsapp', 'en');
    expect(msg.split('\n')[0]).toBe('Hi! Before I start, here is what I have from your messages:');
    expect(msg).toContain('• Deliverable: Website');
    expect(msg).toContain('• Pages: 5 pages');
    expect(msg).toContain('• Budget: ₹25,000');
    expect(msg).toContain('Not included:\n• Not wanted: logo');
    expect(msg).toMatch(/Still to agree: .*Features/u);
    expect(msg.trim().split('\n').at(-1)).toBe('Please reply YES if this is right, or tell me what to change.');
  });

  it('Email and Hinglish forms', async () => {
    const xs = await items(REQUEST);
    const email = buildSignOff(xs, 'website', 'email', 'en');
    expect(email.split('\n')[0]).toBe('Subject: Confirming the scope before I start');
    expect(email).toContain('- Pages: 5 pages');
    expect(email.trim().endsWith('[Your name]')).toBe(true);
    const hi = buildSignOff(xs, 'website', 'whatsapp', 'hinglish');
    expect(hi.split('\n')[0]).toBe('Hi! Kaam shuru karne se pehle, aapke messages se maine yeh samjha hai:');
    expect(hi).toContain('Abhi tay karna baaki hai:');
    expect(hi).toContain('YES');
  });

  it('labels the user\'s own words, and says so when nothing is confirmed yet', async () => {
    const xs = (await items('Build a modern website quickly.')).map((i) =>
      i.field === 'budget' ? { ...i, userState: 'added' as const, userText: 'Rs 30,000' } : i);
    const msg = buildSignOff(xs, 'website', 'plain', 'en');
    expect(msg).toContain('- Budget: Rs 30,000 (added by me)');
    const none = buildSignOff((await items('Hello there, some project details later')).filter((i) => i.status === 'missing'), 'general', 'plain', 'en');
    expect(none).toContain('- Nothing confirmed yet');
    expect(none).toMatch(/Still to agree: Deliverable/u);
  });

  it('property: only template text, Confirmed client words and labelled user text', () => {
    fc.assert(fc.property(arbLedger, ({ items: xs, type }) => {
      for (const f of ['whatsapp', 'email', 'plain'] as const) {
        for (const lang of ['en', 'hinglish'] as const) {
          for (const line of buildSignOff(xs, type, f, lang).split('\n')) {
            for (const i of xs) {
              const allowed = i.status === 'confirmed' && i.userState !== 'dismissed' && i.userText === undefined;
              if (!allowed) expect(line).not.toContain(`zq${i.id.slice(1)}x`);
              if (i.userText && line.includes(i.userText)) {
                expect(line).toMatch(/\((added by me|maine joda)\)/u);
                expect(i.userState).not.toBe('dismissed');
              }
            }
            expect(line.replace(/zq\d+x|ut\d+y/gu, '')).not.toMatch(/zq|ut\d/u);
          }
        }
      }
    }), { numRuns: 200 });
  }, 20_000);
});

async function agreedWithChanges(reply: string) {
  const prior = await items(REQUEST);
  const baseline = agreedScope(prior);
  const { changes } = mergeReply(prior, await items(reply, 'reply-1'), 'reply-1', AT, { baseline });
  return { prior, baseline, changes: changes.filter((c) => c.kind === 'change_request') };
}

describe('change requests are answered politely (I1.e)', () => {
  it('English and Hinglish reply with the client\'s own words and the agreement date', async () => {
    const { changes } = await agreedWithChanges('Also need a video for Instagram.');
    expect(changes.length).toBeGreaterThan(0);
    const en = buildChangeReply(changes, '12 Dec', 'en');
    expect(en).toBe('Happy to help with "Also need a video for Instagram." It wasn’t in the scope we agreed on 12 Dec, so it’s extra work. Shall I send a price and time for it, or swap it for something already planned?');
    const hi = buildChangeReply(changes, '12 Dec', 'hinglish');
    expect(hi).toContain('"Also need a video for Instagram."');
    expect(hi).toContain('12 Dec');
  });

  it('property: the reply holds only template text and change-request quotes', () => {
    const arbChanges = arbLedger.map(({ items: xs }) => xs.filter((i) => i.status !== 'missing').map((i, k): ReplyChange => ({
      id: `reply-1:change-${k}`, kind: 'change_request', field: i.field, doc: 'reply-1', from: null, to: i.status, before: [], after: [i],
    })));
    fc.assert(fc.property(arbChanges, (changes) => {
      const text = buildChangeReply(changes, '12 Dec', 'en') + buildChangeReply(changes, '12 Dec', 'hinglish');
      expect(text.replace(/said zq\d+x here/gu, '')).not.toMatch(/zq|ut\d/u);
    }), { numRuns: 200 });
  });
});

describe('Accept into scope, and Undo (I1.d)', () => {
  it('a new deliverable joins the ledger and the agreed scope; Undo puts both back', async () => {
    const { prior, baseline, changes } = await agreedWithChanges('Also need a video for Instagram.');
    const cr = changes.find((c) => c.field === 'deliverable')!;
    const a = acceptChange(prior, baseline, cr, AT);
    const added = a.items.find((i) => i.value === 'video')!;
    expect(added.history.some((h) => h.kind === 'accepted_into_scope')).toBe(true);
    expect(a.baseline.some((b) => b.id === added.id)).toBe(true);
    const u = undoAccept(a.items, a.baseline, a.record);
    expect(u.items).toEqual(prior);
    expect(u.baseline).toEqual(baseline);
  });

  it('a different budget replaces the agreed one (no conflict); Undo restores it', async () => {
    const { prior, baseline, changes } = await agreedWithChanges('Budget is ₹30,000 now');
    const a = acceptChange(prior, baseline, changes[0], AT);
    const budgets = a.items.filter((i) => i.field === 'budget');
    expect(budgets.map((b) => [b.value, b.status])).toEqual([['₹30,000', 'confirmed']]);
    expect(a.baseline.filter((b) => b.field === 'budget').map((b) => b.value)).toEqual(['₹30,000']);
    const u = undoAccept(a.items, a.baseline, a.record);
    expect(u.items).toEqual(prior);
    expect(u.baseline).toEqual(baseline);
  });

  it('agreedScope is the Confirmed client facts and the user\'s labelled lines, not Unclear or dismissed items', async () => {
    const xs = await items('Build a modern website quickly with 5 pages.');
    const scope = agreedScope(xs);
    expect(scope.every((i) => i.status === 'confirmed' || i.userText !== undefined)).toBe(true);
    expect(scope.map((i) => i.field).sort()).toEqual(['deliverable', 'size']);
  });
});

describe('agreementBanner', () => {
  it.each([
    [{ state: 'draft' as const }, 'Draft — not agreed scope'],
    [{ state: 'sent' as const, sentAt: AT }, 'Draft — sent to the client to confirm on 12 Dec'],
    [{ state: 'agreed' as const, by: 'client' as const, agreedAt: AT, agreedQuote: 'haan theek hai' }, 'Agreed with the client on 12 Dec (client: "haan theek hai")'],
    [{ state: 'agreed' as const, by: 'user' as const, agreedAt: AT }, 'Marked agreed by you on 12 Dec'],
  ])('%o', (a, text) => {
    expect(agreementBanner(a, '12 Dec')).toBe(text);
  });
});
