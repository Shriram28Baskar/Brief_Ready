/**
 * Android "Share to BriefReady" (Round 3, I3.c), page side. public/sw.js answers the share on the
 * device and keeps what was shared in Cache Storage; the page takes it once, deletes it, and puts
 * it in the paste box. Nothing is sent until the user presses Analyse.
 */
import { isWhatsAppChat } from '@/core/text/segment';
import { CHAT_IMPORT_ERRORS, readChatExport } from './chat-import';

export const SHARE_STORE = 'briefready-share';
export const SHARE_KEY = '/__shared';

export const SHARE_MESSAGES = {
  opened: 'Opened what you shared. Nothing has been sent yet — check it, then press Analyse.',
  openedChat: 'Opened the shared chat. Nothing has been sent yet — check who the client is, then press Analyse.',
  zip: CHAT_IMPORT_ERRORS.zip,
  tooBig: CHAT_IMPORT_ERRORS.tooBig,
  empty: 'Nothing readable was shared. Copy the text and paste it here instead.',
  failed: 'The shared text could not be opened. Copy it and paste it here instead.',
  unavailable: 'Sharing to BriefReady isn’t ready on this phone yet. Copy the text and paste it here instead.',
} as const;

export type FromShare = { ok: true; text: string; chat: boolean; message: string } | { ok: false; message: string };

const str = (v: unknown): v is string => typeof v === 'string';

export async function fromShare(raw: unknown): Promise<FromShare> {
  if (!raw || typeof raw !== 'object') return { ok: false, message: SHARE_MESSAGES.failed };
  const s = raw as Record<string, unknown>;
  if (![s.title, s.text, s.url].every(str)) return { ok: false, message: SHARE_MESSAGES.failed };
  if (s.fileError === 'zip') return { ok: false, message: SHARE_MESSAGES.zip };
  if (s.fileError === 'too_big') return { ok: false, message: SHARE_MESSAGES.tooBig };
  if (str(s.fileText)) {
    const fileText = s.fileText;
    const r = await readChatExport({ name: str(s.fileName) ? s.fileName : 'shared.txt', type: 'text/plain', size: fileText.length, text: () => Promise.resolve(fileText) });
    if (r.ok) return { ok: true, text: r.text, chat: true, message: SHARE_MESSAGES.openedChat };
    if (fileText.trim()) return { ok: true, text: fileText, chat: false, message: SHARE_MESSAGES.opened };
  }
  const text = (s.text as string).trim() ? (s.text as string) : (s.url as string);
  if (!text.trim()) return { ok: false, message: SHARE_MESSAGES.empty };
  const chat = isWhatsAppChat(text);
  return { ok: true, text, chat, message: chat ? SHARE_MESSAGES.openedChat : SHARE_MESSAGES.opened };
}

/** Takes (and deletes) what the service worker stored; null when there is nothing. */
export async function takeShared(): Promise<unknown> {
  if (typeof caches === 'undefined') return null;
  const cache = await caches.open(SHARE_STORE);
  const res = await cache.match(SHARE_KEY);
  if (!res) return null;
  await cache.delete(SHARE_KEY);
  return res.json();
}

/** Registers the share worker, or removes it when the kill switch is on. */
export async function syncShareWorker(enabled: boolean): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (enabled) {
    await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    return;
  }
  for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
}
