import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  decodeFillPayload, encodeFillPayload, FILL_NOTICE, fillNotice, FILL_SPEAKER, formatFillReply, parseFillReply, type FillPayload,
} from '../../src/core/fill';
import { mergeReply } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import { segmentText } from '../../src/core/text/segment';

const NOW = new Date('2026-12-12T10:00:00Z');

const PAYLOAD: FillPayload = {
  v: 1, ref: 'K7Q2XA', lang: 'en', project: 'Website',
  confirmed: ['Deliverable: Website'],
  questions: [
    { n: 1, field: 'budget', text: 'What budget do you have in mind?', priority: 'P1' },
    { n: 2, field: 'size', text: 'How many pages do you need?', priority: 'P1' },
    { n: 3, field: 'deadline', text: 'By when do you need it live?', priority: 'P1' },
    { n: 4, field: 'content_provider', text: 'Who will provide the text and photos?', priority: 'P2' },
  ],
};

describe('client link payload', () => {
  it('round-trips through encode/decode', () => {
    expect(decodeFillPayload(encodeFillPayload(PAYLOAD))).toEqual({ ok: true, payload: PAYLOAD });
  });

  it('refuses tampered, oversized or wrong-version links', () => {
    const bad = (x: unknown) => expect(decodeFillPayload(typeof x === 'string' ? x : JSON.stringify(x))).toEqual({ ok: false, error: 'bad_link' });
    bad('not json');
    bad('');
    bad({ ...PAYLOAD, v: 2 });
    bad({ ...PAYLOAD, ref: 'x' });
    bad({ ...PAYLOAD, questions: [] });
    bad({ ...PAYLOAD, questions: Array.from({ length: 8 }, (_, k) => ({ ...PAYLOAD.questions[0], n: k + 1 })) });
    bad({ ...PAYLOAD, questions: [PAYLOAD.questions[0], PAYLOAD.questions[0]] });
    bad({ ...PAYLOAD, confirmed: ['two\nlines'] });
    bad({ ...PAYLOAD, extra: 'field' });
    bad({ ...PAYLOAD, questions: [{ ...PAYLOAD.questions[0], field: 'password' }] });
    bad('x'.repeat(70_000));
  });

  it('never throws on random input (property)', () => {
    fc.assert(fc.property(fc.string({ maxLength: 500 }), (s) => {
      expect(decodeFillPayload(s).ok).toBe(false);
    }));
  });
});

describe('filled reply', () => {
  it('has the exact format; unanswered questions are left out; answers are one line', () => {
    expect(formatFillReply(PAYLOAD, { 1: '  ₹25,000 ', 3: 'by 20 Dec\n2026', 4: '' })).toBe([
      'BriefReady reply · ref K7Q2XA · answered 2 of 4',
      'Q1 · Budget: What budget do you have in mind?',
      'A1: ₹25,000',
      'Q3 · Deadline: By when do you need it live?',
      'A3: by 20 Dec 2026',
    ].join('\n'));
  });

  it('parses answers with CRLF, blank lines and an edited question text', () => {
    const text = 'BriefReady reply · ref K7Q2XA\r\n\r\nQ2 · Size: how many pages (edited)?\r\nA2:   5 pages  \r\n';
    const r = parseFillReply(text)!;
    expect(r.ref).toBe('K7Q2XA');
    expect(r.answers).toHaveLength(1);
    expect(r.answers[0]).toMatchObject({ n: 2, field: 'size' });
    expect(text.slice(r.answers[0].start, r.answers[0].end)).toBe('5 pages');
    expect(parseFillReply('Hi, 5 pages please')).toBeNull();
  });

  it('our header and question lines are never the client\'s words', () => {
    const text = formatFillReply(PAYLOAD, { 1: '₹25,000', 2: '5 pages' });
    const segs = segmentText(text, 'reply-1', { chat: false });
    const ours = segs.filter((s) => s.speaker === FILL_SPEAKER).map((s) => s.text).join(' ');
    expect(ours).toContain('BriefReady reply');
    expect(ours).toContain('What budget do you have in mind?');
    for (const s of segs.filter((x) => x.speaker === 'client')) {
      expect(s.text).not.toMatch(/^Q\d|budget do you have/u);
    }
  });

  it('end to end: answers confirm their fields; the precise rule value wins; vague answers stay Unclear', async () => {
    const request = await analyze({ text: 'Build a modern website quickly.', doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const text = formatFillReply(PAYLOAD, { 1: 'I can pay ₹25,000 for this', 2: '5 pages', 3: 'jaldi', 4: 'We will send all the text and photos' });
    const reply = await analyze({ text, doc: 'reply-1', projectType: 'website', chat: false, now: NOW });
    expect(reply.notices).toContain(fillNotice({ asked: 4, answered: 4, confirmed: 3 }));
    expect(fillNotice({ asked: 4, answered: 4, confirmed: 3 })).toBe('Read as answers from your client link: your client answered 4 of 4 questions; 3 are now Confirmed. Check each one below.');
    const byField = (f: string) => reply.items.filter((i) => i.field === f && i.source === 'client');
    expect(byField('budget').map((i) => [i.status, i.value])).toEqual([['confirmed', '₹25,000']]);
    expect(byField('size').map((i) => [i.status, i.value])).toEqual([['confirmed', '5 pages']]);
    expect(byField('deadline').map((i) => [i.status, i.reasonCode])).toEqual([['unclear', 'vague_term']]);
    expect(byField('content_provider').map((i) => i.status)).toEqual(['confirmed']);
    // No client item quotes our question text.
    for (const i of reply.items) expect(i.quote ?? '').not.toMatch(/do you|How many|By when|Who will/u);
    const merged = mergeReply(request.items, reply.items, 'reply-1', NOW.toISOString());
    const statuses = Object.fromEntries(merged.items.filter((i) => ['budget', 'size', 'content_provider'].includes(i.field)).map((i) => [i.field, i.status]));
    expect(statuses).toEqual({ budget: 'confirmed', size: 'confirmed', content_provider: 'confirmed' });
  });

  it('a question label the client changed is still read, just without the field match', async () => {
    const text = 'BriefReady reply · ref K7Q2XA\nQ4 · Something else: Who will provide the text?\nA4: We will send all the text';
    expect(parseFillReply(text)!.answers).toEqual([]);
    const reply = await analyze({ text, doc: 'reply-1', projectType: 'website', chat: false, now: NOW });
    expect(reply.items.some((i) => i.quote?.includes('Who will provide'))).toBe(false);
  });
});

describe('client link: resolution count', () => {
  it('the header carries how many were answered; old headers without it still parse', () => {
    expect(parseFillReply(formatFillReply(PAYLOAD, { 2: '5 pages' }))).toMatchObject({ ref: 'K7Q2XA', asked: 4 });
    expect(parseFillReply('BriefReady reply · ref K7Q2XA\nQ2 · Size: pages?\nA2: 5 pages')).toMatchObject({ ref: 'K7Q2XA', asked: null });
  });

  it('wording: singular, none Confirmed, and an old reply without the count', () => {
    expect(fillNotice({ asked: 3, answered: 1, confirmed: 1 })).toBe('Read as answers from your client link: your client answered 1 of 3 questions; 1 is now Confirmed. Check each one below.');
    expect(fillNotice({ asked: 2, answered: 2, confirmed: 0 })).toBe('Read as answers from your client link: your client answered 2 of 2 questions; none is Confirmed yet. Check each one below.');
    expect(fillNotice({ asked: null, answered: 2, confirmed: 1 })).toBe('Read as answers from your client link: your client answered 2 questions; 1 is now Confirmed. Check each one below.');
  });

  it('a "Not sure yet" answer counts as answered but never as Confirmed', async () => {
    const text = formatFillReply(PAYLOAD, { 1: '₹25,000', 3: 'Not sure yet' });
    const reply = await analyze({ text, doc: 'reply-1', projectType: 'website', chat: false, now: NOW });
    expect(reply.notices).toContain(fillNotice({ asked: 4, answered: 2, confirmed: 1 }));
  });
});
