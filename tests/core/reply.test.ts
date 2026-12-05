import { describe, expect, it } from 'vitest';
import { mergeReply, undoChange } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import type { DocId, FieldKey, LedgerItem, Norm, Status } from '../../src/core/types';

const AT = '2026-12-05T10:00:00.000Z';

/** A client item whose quote/value spans point into `quote` placed at offset `at`. */
function item(o: {
  doc?: DocId; field: FieldKey; status: Status; value?: string; quote?: string; norm?: Norm | null;
  reasonCode?: LedgerItem['reasonCode']; polarity?: 'required' | 'excluded'; at?: number;
}): LedgerItem {
  const doc = o.doc ?? 'request';
  if (o.status === 'missing') {
    return {
      id: `missing:${o.field}`, field: o.field, status: 'missing', reasonCode: 'not_mentioned', reason: 'Not mentioned.',
      value: null, norm: null, polarity: 'required', quote: null, quoteSpan: null, valueSpan: null, speaker: null,
      display: `${o.field}: To be confirmed`, foundBy: [], source: 'checklist',
      verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' }, questionIds: [], history: [{ at: AT, kind: 'created', to: 'missing', doc }],
    };
  }
  const quote = o.quote ?? o.value!;
  const base = o.at ?? 0;
  const vs = base + quote.indexOf(o.value!);
  return {
    id: `${doc}:${o.field}:${vs}`, field: o.field, status: o.status, reasonCode: o.reasonCode ?? (o.status === 'confirmed' ? 'explicit' : 'vague_term'),
    reason: 'r', value: o.value!, norm: o.norm ?? { kind: 'text', text: o.value!.toLowerCase() }, polarity: o.polarity ?? 'required',
    quote, quoteSpan: { doc, start: base, end: base + quote.length }, valueSpan: { doc, start: vs, end: vs + o.value!.length },
    speaker: 'client', display: `${o.field}: ${o.value}`, foundBy: ['rule'], source: 'client',
    verification: { layer1: 'pass', layer2: 'rules-only', layer3: [], level: 'rule-detected' }, questionIds: [], history: [{ at: AT, kind: 'created', to: o.status, doc }],
  };
}
const R = 'reply-1' as const;
const count = (n: number, unit = 'pages'): Norm => ({ kind: 'count', n, unit });

describe('mergeReply — spec §7.5 transitions', () => {
  it('Missing + confirmed reply item → Confirmed with the reply quote (confirmed_by_reply)', () => {
    const prior = [item({ field: 'size', status: 'missing' })];
    const reply = [item({ doc: R, field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ status: 'confirmed', value: '5 pages', quoteSpan: { doc: R } });
    expect(items[0].history.at(-1)).toMatchObject({ kind: 'confirmed_by_reply', from: 'missing', to: 'confirmed', doc: R });
    expect(changes).toMatchObject([{ kind: 'confirmed_by_reply', field: 'size', from: 'missing', to: 'confirmed' }]);
  });

  it('Unclear + confirmed → Confirmed; the old item is kept in history', () => {
    const prior = [item({ field: 'deadline', status: 'unclear', value: 'quickly', quote: 'Build it quickly.' })];
    const reply = [item({ doc: R, field: 'deadline', status: 'confirmed', value: '20 Dec', norm: { kind: 'date', iso: '2026-12-20' } })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => [i.status, i.value])).toEqual([['confirmed', '20 Dec']]);
    expect(items[0].history.some((h) => h.kind === 'confirmed_by_reply' && h.from === 'unclear' && h.note?.includes('"quickly"'))).toBe(true);
    expect(changes[0]).toMatchObject({ kind: 'confirmed_by_reply', from: 'unclear', to: 'confirmed' });
  });

  it('Unclear + unclear → Unclear with the new quote and reason (status_changed)', () => {
    const prior = [item({ field: 'deadline', status: 'unclear', value: 'quickly' })];
    const reply = [item({ doc: R, field: 'deadline', status: 'unclear', value: 'next week', reasonCode: 'relative_date' })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => [i.status, i.value, i.reasonCode])).toEqual([['unclear', 'next week', 'relative_date']]);
    expect(changes[0]).toMatchObject({ kind: 'status_changed', from: 'unclear', to: 'unclear' });
  });

  it('Confirmed + different value with a supersede marker → new Confirmed, old superseded', () => {
    const prior = [item({ field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) })];
    const reply = [item({ doc: R, field: 'size', status: 'confirmed', value: '8 pages', quote: 'actually make it 8 pages', norm: count(8) })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => [i.status, i.value])).toEqual([['confirmed', '8 pages']]);
    expect(items[0].history.at(-1)).toMatchObject({ kind: 'superseded', doc: R });
    expect(changes[0]).toMatchObject({ kind: 'superseded', from: 'confirmed', to: 'confirmed' });
  });

  it('Confirmed + different value, no marker → both Unclear conflict', () => {
    const prior = [item({ field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) })];
    const reply = [item({ doc: R, field: 'size', status: 'confirmed', value: '8 pages', quote: 'we need 8 pages', norm: count(8) })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => [i.status, i.reasonCode, i.value])).toEqual([['unclear', 'conflict', '5 pages'], ['unclear', 'conflict', '8 pages']]);
    expect(items[0].history.at(-1)).toMatchObject({ kind: 'status_changed', from: 'confirmed', to: 'unclear' });
    expect(changes[0]).toMatchObject({ kind: 'conflict', from: 'confirmed', to: 'unclear' });
  });

  it('no reply item for a field → unchanged', () => {
    const prior = [item({ field: 'design_style', status: 'unclear', value: 'modern' }), item({ field: 'budget', status: 'missing' })];
    const reply = [item({ doc: R, field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.slice(0, 2)).toEqual(prior);
    expect(changes.map((c) => c.field)).toEqual(['size']);
  });

  it('list field with no prior item + confirmed → new item (created)', () => {
    const prior = [item({ field: 'features', status: 'confirmed', value: 'contact form' })];
    const reply = [item({ doc: R, field: 'features', status: 'confirmed', value: 'blog' }), item({ doc: R, field: 'platform', status: 'confirmed', value: 'Android' })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => i.value)).toEqual(['contact form', 'blog', 'Android']);
    expect(changes.map((c) => [c.kind, c.field])).toEqual([['created', 'features'], ['created', 'platform']]);
  });

  it('same value again is not a change; reply Missing items are ignored', () => {
    const prior = [item({ field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) })];
    const reply = [item({ doc: R, field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) }), item({ doc: R, field: 'budget', status: 'missing' })];
    const { items, changes } = mergeReply(prior, reply, R, AT);
    expect(items).toEqual(prior);
    expect(changes).toEqual([]);
  });

  it('a reply "Not wanted" item is added, never replaces a Missing field', () => {
    const prior = [item({ field: 'features', status: 'missing' })];
    const reply = [item({ doc: R, field: 'features', status: 'confirmed', value: 'login', polarity: 'excluded' })];
    const { items } = mergeReply(prior, reply, R, AT);
    expect(items.map((i) => [i.status, i.polarity])).toEqual([['missing', 'required'], ['confirmed', 'excluded']]);
  });
});

describe('undo', () => {
  const prior = [item({ field: 'size', status: 'missing' }), item({ field: 'deadline', status: 'unclear', value: 'quickly' })];
  const reply = [
    item({ doc: R, field: 'size', status: 'confirmed', value: '5 pages', norm: count(5) }),
    item({ doc: R, field: 'deadline', status: 'confirmed', value: '20 Dec', norm: { kind: 'date', iso: '2026-12-20' }, at: 20 }),
  ];

  it('undoChange restores the before items of that change only', () => {
    const { items, changes } = mergeReply(prior, reply, R, AT);
    const undone = undoChange(items, changes[0]);
    expect(undone.map((i) => [i.field, i.status])).toEqual([['size', 'missing'], ['deadline', 'confirmed']]);
    expect(undone[0]).toEqual(prior[0]);
  });

  it('undoing every change (in any order) gives back the prior ledger', () => {
    const { items, changes } = mergeReply(prior, reply, R, AT);
    const all = [...changes].reverse().reduce((xs, c) => undoChange(xs, c), items);
    expect(all).toEqual(prior);
    const forward = changes.reduce((xs, c) => undoChange(xs, c), items);
    expect(forward).toEqual(prior);
  });
});

describe('example D (spec §11), rules only', () => {
  it('reply fills size, content, deadline and budget; "modern" stays Unclear', async () => {
    const now = new Date('2026-12-05T00:00:00.000Z');
    const req = await analyze({ text: 'Build a modern website quickly.', doc: 'request', projectType: 'auto', chat: false, now });
    const rep = await analyze({ text: '5 pages, I will send the content, need it by 20 Dec, budget ₹25,000', doc: R, projectType: req.projectType, chat: false, now });
    const { items, changes } = mergeReply(req.items, rep.items, R, AT);
    const status = (f: FieldKey) => items.filter((i) => i.field === f).map((i) => i.status);
    expect(status('size')).toEqual(['confirmed']);
    expect(status('content_provider')).toEqual(['confirmed']);
    expect(status('deadline')).toEqual(['confirmed']);
    expect(status('budget')).toEqual(['confirmed']);
    expect(status('design_style')).toEqual(['unclear']);
    expect(changes.filter((c) => c.kind === 'confirmed_by_reply')).toHaveLength(4);
  });
});
