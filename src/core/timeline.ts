/**
 * Request → Reply 1 → Reply 2 timeline with diffs (Round 3 improvement 2, Round 2 PDF §12).
 * Built only from what the reply merge recorded (each change's before/after items), so the
 * timeline can never say something the ledger did not do. Pure TypeScript.
 *
 * Undo rule that keeps the timeline consistent: a single change can be undone only in the latest
 * reply; an earlier reply is undone as a whole ("Undo all"), which also removes the replies after
 * it. Then every step's result is exactly the next step's starting ledger.
 */
import type { ReplyChange, ReplyChangeKind } from './ledger';
import type { DocId, FieldKey, LedgerItem, Status } from './types';

export interface TimelineState { status: Status; value: string | null; display: string }

export interface TimelineDiff {
  changeId: string;
  field: FieldKey;
  kind: ReplyChangeKind;
  /** The point as it was before this reply; null when the reply added a new point. */
  before: TimelineState | null;
  after: TimelineState;
  undone: boolean;
}

export interface TimelineStep {
  doc: DocId;
  label: string;
  /** Status counts of the active client and checklist items once this step is applied. */
  counts: Record<Status, number>;
  diffs: TimelineDiff[];
}

/** The parts of a merged reply the timeline reads (structurally a subset of the UI's ReplyRecord). */
export interface TimelineReply {
  doc: DocId;
  changes: readonly ReplyChange[];
  undone: readonly string[];
  /** The ledger just before this reply was merged. */
  snapshot: readonly LedgerItem[];
}

const state = (i: LedgerItem): TimelineState => ({ status: i.status, value: i.value, display: i.display });

export function countStatuses(items: readonly LedgerItem[]): Record<Status, number> {
  const out: Record<Status, number> = { confirmed: 0, unclear: 0, missing: 0 };
  for (const i of items) if (i.userState !== 'dismissed') out[i.status] += 1;
  return out;
}

export const stepLabel = (doc: DocId) => (doc === 'request' ? 'Request' : `Reply ${doc.slice('reply-'.length)}`);

/** The before/after of one change as the timeline shows it. */
export function diffOf(c: ReplyChange, undone: boolean): TimelineDiff {
  // A conflict lists the earlier items and then the reply's own item; the reply's item is the "after".
  const before = c.before.find((b) => b.field === c.field) ?? c.before[0];
  return { changeId: c.id, field: c.field, kind: c.kind, before: before ? state(before) : null, after: state(c.after.at(-1)!), undone };
}

/**
 * Applies one reply's changes to the ledger it started from, skipping undone ones: the earlier
 * items of a change go, its new items take their place. Change requests (I1.d) never touch the
 * ledger until accepted, so they are skipped here; acceptance is tracked by the agreement.
 */
export function applyChanges(start: readonly LedgerItem[], changes: readonly ReplyChange[], undone: readonly string[]): LedgerItem[] {
  let items = [...start];
  for (const c of changes) {
    if (undone.includes(c.id) || c.kind === 'change_request') continue;
    const afterIds = new Set(c.after.map((a) => a.id));
    const beforeIds = new Set(c.before.map((b) => b.id));
    const at = items.findIndex((i) => beforeIds.has(i.id));
    const kept = items.filter((i) => !beforeIds.has(i.id) && !afterIds.has(i.id));
    const insertAt = at < 0 ? kept.length : Math.min(at, kept.length);
    items = [...kept.slice(0, insertAt), ...c.after, ...kept.slice(insertAt)];
  }
  return items;
}

/** One step per document: the request, then each reply in order, with its diffs. */
export function buildTimeline(replies: readonly TimelineReply[], current: readonly LedgerItem[]): TimelineStep[] {
  // The request step ends where Reply 1 started (or is the current ledger when there is no reply).
  const steps: TimelineStep[] = [{ doc: 'request', label: stepLabel('request'), counts: countStatuses(replies[0]?.snapshot ?? current), diffs: [] }];
  replies.forEach((r, k) => {
    const after = k + 1 < replies.length ? replies[k + 1].snapshot : current;
    steps.push({
      doc: r.doc,
      label: stepLabel(r.doc),
      counts: countStatuses(after),
      diffs: r.changes.map((c) => diffOf(c, r.undone.includes(c.id))),
    });
  });
  return steps;
}

/** A single change can be undone only in the latest reply (see the file comment). */
export function canUndoChange(replies: readonly { doc: DocId }[], doc: DocId): boolean {
  return replies.length > 0 && replies.at(-1)!.doc === doc;
}
