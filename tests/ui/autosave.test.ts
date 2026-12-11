import { describe, expect, it } from 'vitest';
import {
  AUTOSAVE_KEY, AUTOSAVE_SETTING_KEY, autosaveEnabled, clearSaved, loadSaved, MAX_AGE_MS, savedAgo, saveSession, setAutosave, type StorageLike,
} from '../../src/ui/autosave';
import { runAnalysis } from '../../src/ui/run-analysis';
import { serializeSession, SESSION_VERSION, type Session } from '../../src/ui/session';

const now = new Date('2026-12-12T10:00:00Z');
const noFetch = (() => Promise.reject(new Error('offline'))) as typeof fetch;

class MemoryStore implements StorageLike {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

async function session(savedAt = now): Promise<Session> {
  const text = 'Need a website with 5 pages by 20 Dec, budget ₹40,000.';
  const run = await runAnalysis({ text, projectType: 'auto', chat: false, simulateAiDown: true }, { fetch: noFetch, now: () => now });
  return {
    app: 'briefready', version: SESSION_VERSION, savedAt: savedAt.toISOString(), text, chat: false, run, notes: '',
    ledger: { items: run.result.items, replies: [], choices: [] }, agreement: { state: 'draft' },
  };
}

describe('autosave on this device (I3.d)', () => {
  it('saves and loads a session', async () => {
    const store = new MemoryStore();
    const s = await session();
    expect(saveSession(store, s)).toEqual({ ok: true });
    expect(loadSaved(store, now)).toEqual({ kind: 'ok', session: s });
  });

  it('says none when nothing is saved', () => {
    expect(loadSaved(new MemoryStore(), now)).toEqual({ kind: 'none' });
  });

  it('expires work older than 7 days and deletes it', async () => {
    const store = new MemoryStore();
    saveSession(store, await session(new Date(now.getTime() - MAX_AGE_MS - 60_000)));
    expect(loadSaved(store, now)).toEqual({ kind: 'expired' });
    expect(store.getItem(AUTOSAVE_KEY)).toBeNull();
  });

  it('keeps work saved 6 days ago', async () => {
    const store = new MemoryStore();
    saveSession(store, await session(new Date(now.getTime() - 6 * 24 * 3600_000)));
    expect(loadSaved(store, now).kind).toBe('ok');
  });

  it('reports corrupt data and deletes it', () => {
    const store = new MemoryStore();
    store.setItem(AUTOSAVE_KEY, '{not json');
    expect(loadSaved(store, now)).toEqual({ kind: 'error', error: 'corrupt' });
    expect(store.getItem(AUTOSAVE_KEY)).toBeNull();
  });

  it('reports work from a newer version without deleting it', async () => {
    const store = new MemoryStore();
    const raw = JSON.parse(serializeSession(await session()));
    raw.version = SESSION_VERSION + 1;
    store.setItem(AUTOSAVE_KEY, JSON.stringify(raw));
    expect(loadSaved(store, now)).toEqual({ kind: 'error', error: 'newer' });
    expect(store.getItem(AUTOSAVE_KEY)).not.toBeNull();
  });

  it('reports a full storage quota', async () => {
    const store = new MemoryStore();
    store.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    expect(saveSession(store, await session())).toEqual({ ok: false, error: 'quota' });
  });

  it('reports storage that cannot be used (private mode, blocked)', async () => {
    const store = new MemoryStore();
    store.getItem = () => { throw new DOMException('denied', 'SecurityError'); };
    store.setItem = () => { throw new DOMException('denied', 'SecurityError'); };
    expect(loadSaved(store, now)).toEqual({ kind: 'error', error: 'unavailable' });
    expect(saveSession(store, await session())).toEqual({ ok: false, error: 'unavailable' });
    expect(autosaveEnabled(store)).toBe(false);
  });

  it('is on by default; switching it off deletes the saved work and stops saving', async () => {
    const store = new MemoryStore();
    expect(autosaveEnabled(store)).toBe(true);
    saveSession(store, await session());
    setAutosave(store, false);
    expect(store.getItem(AUTOSAVE_SETTING_KEY)).toBe('off');
    expect(store.getItem(AUTOSAVE_KEY)).toBeNull();
    expect(autosaveEnabled(store)).toBe(false);
    setAutosave(store, true);
    expect(autosaveEnabled(store)).toBe(true);
  });

  it('deletes saved work on request', async () => {
    const store = new MemoryStore();
    saveSession(store, await session());
    expect(clearSaved(store)).toBe(true);
    expect(loadSaved(store, now)).toEqual({ kind: 'none' });
  });
});

describe('savedAgo', () => {
  it.each([
    [10_000, 'just now'],
    [60_000, '1 minute ago'],
    [5 * 60_000, '5 minutes ago'],
    [3 * 3600_000, '3 hours ago'],
    [26 * 3600_000, 'yesterday'],
    [3 * 24 * 3600_000, '3 days ago'],
  ])('%i ms → %s', (ms, words) => {
    expect(savedAgo(new Date(now.getTime() - ms).toISOString(), now)).toBe(words);
  });
});
