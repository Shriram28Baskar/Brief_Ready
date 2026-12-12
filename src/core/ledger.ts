/**
 * User changes to ledger items (spec M8, §3.1 #5). Pure: inputs are never mutated.
 * Edits never change status, so user words are never shown as client-confirmed.
 * A downgrade takes its status from rules/status.ts, the only place status is decided.
 */
import { CONFLICT, DOWNGRADE_REASON, DOWNGRADED, reasonText } from './rules/status';
import { compareNorms, hasSupersedeMarker } from './rules/layer3';
import { CHECKLISTS } from './checklists';
import { SINGLE_VALUED, type DocId, type FieldKey, type HistoryEvent, type LedgerItem, type ProjectType, type Status } from './types';

export const MAX_USER_TEXT = 300;
export type EditResult = { ok: true; item: LedgerItem } | { ok: false; error: 'empty' | 'too_long' | 'not_allowed' };

export const isActive = (i: LedgerItem) => i.userState !== 'dismissed';

export function editItem(item: LedgerItem, text: string, at: string): EditResult {
  // One line: copied briefs and messages are line-based, and every line must carry its label.
  const userText = text.replace(/\s+/gu, ' ').trim();
  if (!userText) return { ok: false, error: 'empty' };
  if (userText.length > MAX_USER_TEXT) return { ok: false, error: 'too_long' };
  const userState = item.status === 'missing' ? 'added' : 'edited';
  return { ok: true, item: { ...item, userState, userText, history: [...item.history, { at, kind: 'edited', note: userText }] } };
}

export function dismissItem(item: LedgerItem, at: string): EditResult {
  return { ok: true, item: { ...item, userState: 'dismissed', history: [...item.history, { at, kind: 'dismissed' }] } };
}

export function downgradeItem(item: LedgerItem, at: string): EditResult {
  // An edited item is the user's words already; downgrading it would hide them.
  if (item.status !== 'confirmed' || item.userText !== undefined) return { ok: false, error: 'not_allowed' };
  return {
    ok: true,
    item: {
      ...item,
      status: DOWNGRADED.status,
      reasonCode: DOWNGRADED.reasonCode,
      reason: DOWNGRADE_REASON,
      userState: 'downgraded',
      history: [...item.history, { at, kind: 'status_changed', from: item.status, to: DOWNGRADED.status, note: 'downgraded by user' }],
    },
  };
}

/** Back to the analysed item; the history of what happened is kept. */
export function revertItem(current: LedgerItem, original: LedgerItem, at: string): LedgerItem {
  return { ...original, history: [...current.history, { at, kind: 'undone' }] };
}

/** Undoes only a dismissal: earlier edits and downgrades come back with the item. */
export function restoreItem(item: LedgerItem, at: string): LedgerItem {
  if (isActive(item)) return item;
  const rest = { ...item };
  delete rest.userState;
  const userState: LedgerItem['userState'] =
    item.userText !== undefined ? (item.status === 'missing' ? 'added' : 'edited')
    : item.reasonCode === DOWNGRADED.reasonCode && item.status === DOWNGRADED.status ? 'downgraded'
    : undefined;
  return { ...rest, ...(userState ? { userState } : {}), history: [...item.history, { at, kind: 'undone', note: 'restored' }] };
}

/**
 * Checklist fields the user emptied by dismissing the client's notes (not a dismissed Missing item,
 * which means "not needed"). The field is still unknown, so it stays To be confirmed and is asked.
 */
export function dismissedClientFields(items: readonly LedgerItem[], projectType: ProjectType): FieldKey[] {
  return CHECKLISTS[projectType].filter((f) => {
    const xs = items.filter((i) => i.field === f);
    return xs.length > 0 && xs.every((i) => !isActive(i) && i.status !== 'missing');
  });
}

// ---------- client-reply re-run (spec §7.5) ----------

export const REPLY_CHANGE_KINDS = ['confirmed_by_reply', 'status_changed', 'superseded', 'conflict', 'created', 'change_request'] as const;
/** `change_request`: after agreement, a reply asks for something outside the agreed scope (Round 3, I1.d). */
export type ReplyChangeKind = (typeof REPLY_CHANGE_KINDS)[number];

export interface ReplyChange {
  id: string;
  kind: ReplyChangeKind;
  field: FieldKey;
  doc: DocId;
  from: Status | null;
  to: Status;
  /** Ledger items as they were before the change; Undo puts them back. */
  before: LedgerItem[];
  /** Items as they are after the change; Undo removes them (by id). */
  after: LedgerItem[];
}

const fold = (s: string | null) => (s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
const addEvent = (i: LedgerItem, e: HistoryEvent): LedgerItem => ({ ...i, history: [...i.history, e] });

export const AFTER_AGREEMENT = 'Added after agreement';
export const CHANGE_REQUEST_NOTE = 'Change request: not in the agreed scope';

export interface MergeOptions {
  /**
   * The agreed scope (Round 3, I1.d). When set, a reply value for a field the agreement covers,
   * or any new "Not wanted", is recorded as a `change_request` and NOT merged: the agreed items
   * never change without "Accept into scope". Fields that were open at agreement merge as usual.
   */
  baseline?: readonly LedgerItem[];
}

/** The reply item says the same as an agreed item (same words, same template line, or same parsed value). */
const sameAsAgreed = (b: LedgerItem, r: LedgerItem) =>
  fold(b.value) === fold(r.value) || b.display === r.display || (!!b.norm && !!r.norm && compareNorms(b.norm, r.norm) === 'same');

/**
 * Merges the client items of an analysed reply into the ledger, field by field, following the
 * transition table in spec §7.5. Pure and deterministic; statuses come from the reply's own
 * analysis or from rules/status.ts (conflict). Reply Missing items are ignored.
 */
export function mergeReply(
  prior: readonly LedgerItem[], reply: readonly LedgerItem[], doc: DocId, at: string, opts: MergeOptions = {},
): { items: LedgerItem[]; changes: ReplyChange[] } {
  const items = [...prior];
  const changes: ReplyChange[] = [];
  const record = (kind: ReplyChangeKind, r: LedgerItem, from: Status | null, to: Status, before: LedgerItem[], after: LedgerItem[]) => {
    // Two values for one field in the same reply ("5 pages … 8 pages"): the second change works on
    // the first one's item. Fold them into one change, so each change undoes on its own and the
    // timeline stays consistent (Round 3 improvement 2).
    const earlier = changes.find((c) => c.kind !== 'change_request' && kind !== 'change_request' && c.after.some((a) => before.some((b) => b.id === a.id)));
    if (earlier) {
      const consumed = new Set(before.map((b) => b.id));
      const keptBefore = earlier.before;
      Object.assign(earlier, {
        kind, to,
        before: [...keptBefore, ...before.filter((b) => !earlier.after.some((a) => a.id === b.id) && !keptBefore.some((k) => k.id === b.id))],
        after: [...earlier.after.filter((a) => !consumed.has(a.id) && !after.some((x) => x.id === a.id)), ...after],
      });
      return;
    }
    changes.push({ id: `${doc}:change-${changes.length + 1}`, kind, field: r.field, doc, from, to, before, after });
  };
  const replaceAll = (olds: readonly LedgerItem[], next: LedgerItem) => {
    const at0 = items.indexOf(olds[0]);
    for (const o of olds) items.splice(items.indexOf(o), 1);
    items.splice(at0, 0, next);
  };

  // After agreement, every event on a merged item says so.
  const withEvent = (i: LedgerItem, e: HistoryEvent): LedgerItem =>
    addEvent(i, opts.baseline ? { ...e, note: e.note ? `${e.note} · ${AFTER_AGREEMENT}` : AFTER_AGREEMENT } : e);

  for (const r of reply) {
    if (r.status === 'missing' || r.source !== 'client') continue;
    const same = items.filter((i) => i.field === r.field && i.polarity === r.polarity);

    if (opts.baseline) {
      const agreed = opts.baseline.filter((b) => b.field === r.field && b.polarity === r.polarity);
      if (agreed.length > 0 || r.polarity === 'excluded') {
        if (agreed.some((b) => sameAsAgreed(b, r)) || same.some((i) => sameAsAgreed(i, r))) continue;
        if (changes.some((c) => c.kind === 'change_request' && c.after.some((a) => a.field === r.field && sameAsAgreed(a, r)))) continue;
        record('change_request', r, null, r.status, [], [addEvent(r, { at, kind: 'created', to: r.status, doc, note: CHANGE_REQUEST_NOTE })]);
        continue;
      }
    }

    if (r.polarity === 'excluded') {
      if (same.some((i) => fold(i.value) === fold(r.value))) continue;
      const next = withEvent(r, { at, kind: 'created', to: r.status, doc });
      items.push(next);
      record('created', r, null, r.status, [], [next]);
      continue;
    }

    const missing = same.filter((i) => i.status === 'missing');
    const unclear = same.filter((i) => i.status === 'unclear' && i.source !== 'user' && i.quoteSpan?.doc !== doc);
    const confirmed = same.filter((i) => i.status === 'confirmed');

    if (missing.length > 0 || unclear.length > 0) {
      const olds = missing.length > 0 ? missing : unclear;
      const from = olds[0].status;
      const kind = r.status === 'confirmed' ? 'confirmed_by_reply' : 'status_changed';
      const was = unclear.length > 0 && missing.length === 0 ? unclear.map((u) => `"${u.value}"`).join(', ') : null;
      const next = withEvent(r, { at, kind, from, to: r.status, doc, ...(was ? { note: `Replaces Unclear ${was}` } : {}) });
      replaceAll(olds, next);
      record(kind, r, from, r.status, [...olds], [next]);
      continue;
    }

    if (confirmed.some((c) => fold(c.value) === fold(r.value))) continue;
    const relations = SINGLE_VALUED.includes(r.field) && r.norm
      ? confirmed.map((c) => [c, c.norm ? compareNorms(c.norm, r.norm!) : 'unrelated'] as const)
      : [];
    if (relations.some(([, rel]) => rel === 'same')) continue;
    const differing = relations.filter(([, rel]) => rel === 'different').map(([c]) => c);

    if (differing.length > 0 && r.status === 'confirmed') {
      const offset = r.valueSpan && r.quoteSpan ? r.valueSpan.start - r.quoteSpan.start : 0;
      if (r.quote && hasSupersedeMarker(r.quote, offset)) {
        const note = `Replaced ${differing.map((d) => `"${d.value}"`).join(', ')}`;
        const next = withEvent(r, { at, kind: 'superseded', from: 'confirmed', to: 'confirmed', doc, note });
        replaceAll(differing, next);
        record('superseded', r, 'confirmed', 'confirmed', [...differing], [next]);
      } else {
        const toConflict = (i: LedgerItem, note: string) => withEvent(
          { ...i, status: CONFLICT.status, reasonCode: CONFLICT.reasonCode, reason: reasonText(CONFLICT.reasonCode, null) },
          { at, kind: 'status_changed', from: i.status, to: CONFLICT.status, doc, note },
        );
        const olds = differing.map((d) => toConflict(d, `The reply says "${r.value}"`));
        const next = toConflict(r, `Earlier: ${differing.map((d) => `"${d.value}"`).join(', ')}`);
        olds.forEach((o, k) => items.splice(items.indexOf(differing[k]), 1, o));
        items.splice(items.indexOf(olds.at(-1)!) + 1, 0, next);
        record('conflict', r, 'confirmed', CONFLICT.status, [...differing], [...olds, next]);
      }
      continue;
    }

    const next = withEvent(r, { at, kind: 'created', to: r.status, doc });
    items.push(next);
    record('created', r, null, r.status, [], [next]);
  }
  return { items, changes };
}

/** Undoes one reply change: its new items go, its earlier items come back in their place. */
export function undoChange(items: readonly LedgerItem[], change: ReplyChange): LedgerItem[] {
  const afterIds = new Set(change.after.map((i) => i.id));
  const out: LedgerItem[] = [];
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    for (const b of change.before) if (!out.some((o) => o.id === b.id) && !items.some((i) => i.id === b.id && !afterIds.has(i.id))) out.push(b);
  };
  for (const i of items) {
    if (afterIds.has(i.id)) restore();
    else out.push(i);
  }
  restore();
  return out;
}
