/**
 * Work saved on this device (Round 3, I3.d). The current session is kept in this browser's
 * localStorage so a reload, a closed tab or a client who replies hours later loses nothing.
 * It never leaves the device. Every storage failure is returned, never swallowed: the caller
 * shows a one-line notice and the app keeps working.
 *
 * Pure over a Storage-like port, so it is tested without a browser.
 */
import { parseSession, serializeSession, SESSION_ERRORS, type Session } from './session';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

import { AUTOSAVE_KEY, AUTOSAVE_SETTING_KEY } from './autosave-keys';

export { AUTOSAVE_KEY, AUTOSAVE_SETTING_KEY };
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const SAVE_NOTICES = {
  quota: 'This browser’s storage is full, so your work is not being saved on this device. Use Save session to keep a file.',
  unavailable: 'This browser won’t let BriefReady save (private mode or blocked storage), so your work is not saved on this device.',
  corrupt: 'Saved work on this device could not be read, so it was deleted.',
  newer: 'Saved work on this device is from a newer version of BriefReady, so it was left as it is.',
  otherTab: 'Another tab saved newer work on this device. Changes you make here will replace it.',
} as const;

export type SaveResult = { ok: true } | { ok: false; error: 'quota' | 'unavailable' };
export type LoadResult =
  | { kind: 'none' }
  | { kind: 'ok'; session: Session }
  | { kind: 'expired' }
  | { kind: 'error'; error: 'corrupt' | 'unavailable' | 'newer' };

const isQuota = (e: unknown) =>
  e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');

export function saveSession(store: StorageLike, session: Session): SaveResult {
  try {
    store.setItem(AUTOSAVE_KEY, serializeSession(session));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: isQuota(e) ? 'quota' : 'unavailable' };
  }
}

function remove(store: StorageLike, key: string): boolean {
  try {
    store.removeItem(key);
    return true;
  } catch {
    // Storage that cannot be read cannot be cleared either; there is nothing left to delete.
    return false;
  }
}

export function loadSaved(store: StorageLike, now: Date): LoadResult {
  let raw: string | null;
  try {
    raw = store.getItem(AUTOSAVE_KEY);
  } catch {
    return { kind: 'error', error: 'unavailable' };
  }
  if (raw === null) return { kind: 'none' };
  const parsed = parseSession(raw);
  if (!parsed.ok) {
    if (parsed.error === SESSION_ERRORS.newer) return { kind: 'error', error: 'newer' };
    remove(store, AUTOSAVE_KEY);
    return { kind: 'error', error: 'corrupt' };
  }
  const age = now.getTime() - new Date(parsed.session.savedAt).getTime();
  if (!(age <= MAX_AGE_MS)) {
    remove(store, AUTOSAVE_KEY);
    return { kind: 'expired' };
  }
  return { kind: 'ok', session: parsed.session };
}

export function clearSaved(store: StorageLike): boolean {
  return remove(store, AUTOSAVE_KEY);
}

export function autosaveEnabled(store: StorageLike): boolean {
  try {
    return store.getItem(AUTOSAVE_SETTING_KEY) !== 'off';
  } catch {
    return false;
  }
}

/** Switching saving off also deletes what was saved. */
export function setAutosave(store: StorageLike, on: boolean): SaveResult {
  try {
    if (on) store.removeItem(AUTOSAVE_SETTING_KEY);
    else {
      store.setItem(AUTOSAVE_SETTING_KEY, 'off');
      store.removeItem(AUTOSAVE_KEY);
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: isQuota(e) ? 'quota' : 'unavailable' };
  }
}

/** A storage that refuses everything: what BriefReady sees when the browser blocks storage. */
const BLOCKED: StorageLike = {
  getItem: () => { throw new DOMException('Storage is blocked', 'SecurityError'); },
  setItem: () => { throw new DOMException('Storage is blocked', 'SecurityError'); },
  removeItem: () => { throw new DOMException('Storage is blocked', 'SecurityError'); },
};

/** `window.localStorage` itself throws in some private modes; then every call reports 'unavailable'. */
export function browserStorage(): StorageLike {
  try {
    return window.localStorage ?? BLOCKED;
  } catch {
    return BLOCKED;
  }
}

/** "5 minutes ago", in plain words, for the Resume card. */
export function savedAgo(savedAt: string, now: Date): string {
  const min = Math.floor((now.getTime() - new Date(savedAt).getTime()) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
