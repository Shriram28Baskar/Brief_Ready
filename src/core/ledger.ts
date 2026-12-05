/**
 * User changes to ledger items (spec M8, §3.1 #5). Pure: inputs are never mutated.
 * Edits never change status, so user words are never shown as client-confirmed.
 * A downgrade takes its status from rules/status.ts, the only place status is decided.
 */
import { DOWNGRADE_REASON, DOWNGRADED } from './rules/status';
import { CHECKLISTS } from './checklists';
import type { FieldKey, LedgerItem, ProjectType } from './types';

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
