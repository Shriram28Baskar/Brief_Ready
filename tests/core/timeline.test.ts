import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeReply, undoChange, type ReplyChange } from '../../src/core/ledger';
import { applyChanges, buildTimeline, canUndoChange, countStatuses, type TimelineReply } from '../../src/core/timeline';
import type { DocId, FieldKey, LedgerItem, Norm, Status } from '../../src/core/types';

const AT = '2026-12-12T10:00:00.000Z';
const FIELDS: FieldKey[] = ['size', 'budget', 'deadline', 'features', 'content_provider'];

function clientItem(doc: DocId, n: number, field: FieldKey, status: Exclude<Status, 'missing'>, value: string, norm: Norm | null, quote: string): LedgerItem {
  const vs = quote.indexOf(value);
  return {
    id: `${doc}:${field}:${n}`, field, status, reasonCode: status === 'confirmed' ? 'explicit' : 'vague_term', reason: 'r', value, norm,
    polarity: 'required', quote, quoteSpan: { doc, start: 0, end: quote.length }, valueSpan: { doc, start: vs, end: vs + value.length },
    speaker: 'client', display: `${field}: ${value}`, foundBy: ['rule'], source: 'client',
    verification: { layer1: 'pass', layer2: 'rules-only', layer3: [], level: 'rule-detected' }, questionIds: [], history: [{ at: AT, kind: 'created', to: status, doc }],
  };
}

function missingItem(field: FieldKey): LedgerItem {
  return {
    id: `missing:${field}`, field, status: 'missing', reasonCode: 'not_mentioned', reason: 'Not mentioned.', value: null, norm: null,
    polarity: 'required', quote: null, quoteSpan: null, valueSpan: null, speaker: null, display: `${field}: To be confirmed`,
    foundBy: [], source: 'checklist', verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' }, questionIds: [], history: [],
  };
}

const arbPoint = fc.record({
  field: fc.constantFrom(...FIELDS),
  status: fc.constantFrom('confirmed' as const, 'unclear' as const),
  n: fc.integer({ min: 1, max: 4 }),
  actually: fc.boolean(),
});
type Point = typeof arbPoint extends fc.Arbitrary<infer T> ? T : never;

/** A value and norm for a point: counts for size so conflicts and supersedes happen. */
function toItem(doc: DocId, k: number, p: Point): LedgerItem {
  const value = p.field === 'size' ? `${p.n} pages` : `zq${doc.length}${k}x${p.n}`;
  const norm: Norm | null = p.field === 'size' ? { kind: 'count', n: p.n, unit: 'pages' } : { kind: 'text', text: value };
  const quote = p.actually ? `actually make it ${value}` : `need ${value}`;
  return clientItem(doc, k, p.field, p.status, value, norm, quote);
}

const arbStart = fc.array(fc.option(arbPoint, { nil: undefined }), { minLength: FIELDS.length, maxLength: FIELDS.length })
  .map((ps) => ps.map((p, k) => (p ? toItem('request', k, { ...p, field: FIELDS[k] }) : missingItem(FIELDS[k]))));

const arbOps = fc.array(fc.record({
  reply: fc.array(arbPoint, { minLength: 1, maxLength: 4 }),
  undoPick: fc.array(fc.nat(), { maxLength: 3 }),
  undoAllEarlier: fc.option(fc.nat(), { nil: undefined }),
}), { minLength: 1, maxLength: 3 });

/** The keyed content of a ledger, order ignored. */
const byId = (items: readonly LedgerItem[]) => Object.fromEntries(items.map((i) => [i.id, i]));

interface Rec extends TimelineReply { changes: ReplyChange[]; undone: string[]; snapshot: LedgerItem[] }

describe('timeline: Request → Reply 1 → Reply 2 with diffs', () => {
  it('every step ends exactly where the next one starts, with any undos (property)', () => {
    fc.assert(fc.property(arbStart, arbOps, (start, ops) => {
      let current = start;
      let replies: Rec[] = [];
      let nextDoc = 1;
      for (const op of ops) {
        const doc = `reply-${nextDoc++}` as DocId;
        const { items, changes } = mergeReply(current, op.reply.map((p, k) => toItem(doc, k, p)), doc, AT);
        replies.push({ doc, changes, undone: [], snapshot: current });
        current = items;
        // Single undos only in the latest reply (canUndoChange), in any order.
        for (const pick of op.undoPick) {
          const last = replies.at(-1)!;
          expect(canUndoChange(replies, last.doc)).toBe(true);
          const open = last.changes.filter((c) => !last.undone.includes(c.id));
          if (open.length === 0) break;
          const c = open[pick % open.length];
          current = undoChange(current, c);
          last.undone.push(c.id);
        }
        // Sometimes "Undo all" of an earlier reply: back to its snapshot, later replies dropped.
        if (op.undoAllEarlier !== undefined && replies.length > 1) {
          const k = op.undoAllEarlier % replies.length;
          current = replies[k].snapshot;
          replies = replies.slice(0, k);
        }
      }

      replies.forEach((r, k) => {
        const end = k + 1 < replies.length ? replies[k + 1].snapshot : current;
        expect(byId(applyChanges(r.snapshot, r.changes, r.undone))).toEqual(byId(end));
      });

      const steps = buildTimeline(replies, current);
      expect(steps.map((s) => s.doc)).toEqual(['request', ...replies.map((r) => r.doc)]);
      expect(steps.at(-1)!.counts).toEqual(countStatuses(current));
      steps.slice(1).forEach((s, k) => {
        expect(s.diffs.map((d) => d.changeId)).toEqual(replies[k].changes.map((c) => c.id));
        s.diffs.forEach((d, j) => {
          const c = replies[k].changes[j];
          expect(d.after.value).toBe(c.after.at(-1)!.value);
          expect(d.after.status).toBe(c.after.at(-1)!.status);
          expect(d.undone).toBe(replies[k].undone.includes(c.id));
          if (d.before) expect(c.before.some((b) => b.value === d.before!.value && b.status === d.before!.status)).toBe(true);
          else expect(c.before).toEqual([]);
        });
      });
    }), { numRuns: 400 });
  });

  it('undoing every change of the latest reply, in any order, equals "Undo all" (property)', () => {
    fc.assert(fc.property(arbStart, fc.array(arbPoint, { minLength: 1, maxLength: 5 }), fc.array(fc.nat(), { minLength: 5, maxLength: 5 }), (start, points, order) => {
      const { items, changes } = mergeReply(start, points.map((p, k) => toItem('reply-1', k, p)), 'reply-1', AT);
      let current = items;
      const left = [...changes];
      for (const o of order) {
        if (left.length === 0) break;
        current = undoChange(current, left.splice(o % left.length, 1)[0]);
      }
      for (const c of left) current = undoChange(current, c);
      expect(byId(current)).toEqual(byId(start));
    }), { numRuns: 400 });
  });

  it('example D: Missing → Confirmed ×4 shows four diffs with before Missing and the client words after', () => {
    const start = (['size', 'content_provider', 'deadline', 'budget'] as FieldKey[]).map(missingItem);
    const reply = [
      clientItem('reply-1', 1, 'size', 'confirmed', '5 pages', { kind: 'count', n: 5, unit: 'pages' }, '5 pages'),
      clientItem('reply-1', 2, 'content_provider', 'confirmed', 'content I will send', null, 'content I will send'),
      clientItem('reply-1', 3, 'deadline', 'confirmed', '20 Dec', { kind: 'date', iso: '2026-12-20' }, 'need it by 20 Dec'),
      clientItem('reply-1', 4, 'budget', 'confirmed', '₹25,000', { kind: 'money', amount: 25000, currency: 'INR' }, 'budget ₹25,000'),
    ];
    const { items, changes } = mergeReply(start, reply, 'reply-1', AT);
    const steps = buildTimeline([{ doc: 'reply-1', changes, undone: [], snapshot: start }], items);
    expect(steps.map((s) => s.label)).toEqual(['Request', 'Reply 1']);
    expect(steps[0].counts).toEqual({ confirmed: 0, unclear: 0, missing: 4 });
    expect(steps[1].counts).toEqual({ confirmed: 4, unclear: 0, missing: 0 });
    expect(steps[1].diffs.map((d) => [d.field, d.before?.status, d.before?.value, d.after.status, d.after.value])).toEqual([
      ['size', 'missing', null, 'confirmed', '5 pages'],
      ['content_provider', 'missing', null, 'confirmed', 'content I will send'],
      ['deadline', 'missing', null, 'confirmed', '20 Dec'],
      ['budget', 'missing', null, 'confirmed', '₹25,000'],
    ]);
  });

  it('a single change can be undone only in the latest reply', () => {
    const replies = [{ doc: 'reply-1' as DocId }, { doc: 'reply-2' as DocId }];
    expect(canUndoChange(replies, 'reply-2')).toBe(true);
    expect(canUndoChange(replies, 'reply-1')).toBe(false);
    expect(canUndoChange([], 'reply-1')).toBe(false);
  });
});
