/**
 * User changes to ledger items (spec M8, §3.1 #5). Pure: inputs are never mutated.
 * Edits never change status, so user words are never shown as client-confirmed.
 * A downgrade takes its status from rules/status.ts, the only place status is decided.
 */
import { DOWNGRADE_REASON, DOWNGRADED } from './rules/status';
import type { LedgerItem } from './types';

export const MAX_USER_TEXT = 300;
export type EditResult = { ok: true; item: LedgerItem } | { ok: false; error: 'empty' | 'too_long' | 'not_allowed' };

export const isActive = (i: LedgerItem) => i.userState !== 'dismissed';

export function editItem(item: LedgerItem, text: string, at: string): EditResult {
  const userText = text.trim();
  if (!userText) return { ok: false, error: 'empty' };
  if (userText.length > MAX_USER_TEXT) return { ok: false, error: 'too_long' };
  const userState = item.status === 'missing' ? 'added' : 'edited';
  return { ok: true, item: { ...item, userState, userText, history: [...item.history, { at, kind: 'edited', note: userText }] } };
}

export function dismissItem(item: LedgerItem, at: string): EditResult {
  return { ok: true, item: { ...item, userState: 'dismissed', history: [...item.history, { at, kind: 'dismissed' }] } };
}

export function downgradeItem(item: LedgerItem, at: string): EditResult {
  if (item.status !== 'confirmed') return { ok: false, error: 'not_allowed' };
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
