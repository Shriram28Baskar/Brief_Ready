/**
 * "Open a WhatsApp export (.txt)" (Round 3, I3.b). The file is read in this browser and never
 * uploaded: like pasted text, only its masked form is sent when the user presses Analyse.
 * A chat longer than the input limit keeps its most recent messages, cut where a message starts.
 */
import { MAX_INPUT_CHARS } from '@/core/limits';
import { isWhatsAppChat, messageStarts } from '@/core/text/segment';

export const CHAT_FILE_MAX_BYTES = 5 * 1024 * 1024;

export interface ChatFile { name: string; type: string; size: number; text: () => Promise<string> }
export type ChatImport = { ok: true; text: string; trimmedFrom: string | null } | { ok: false; message: string };

export const CHAT_IMPORT_ERRORS = {
  zip: 'This is a .zip file. In WhatsApp choose Export chat → Without media, then open the .txt file.',
  notText: 'Open the chat’s .txt file (WhatsApp → Export chat → Without media).',
  tooBig: 'This file is too large to open here (over 5 MB). Export a shorter chat, or paste the recent messages.',
  notChat: 'This file doesn’t look like a WhatsApp chat export. You can paste its text instead.',
  unreadable: 'This file could not be read. Try exporting the chat again.',
} as const;

export async function readChatExport(file: ChatFile): Promise<ChatImport> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.zip') || file.type === 'application/zip') return { ok: false, message: CHAT_IMPORT_ERRORS.zip };
  if (!name.endsWith('.txt') && file.type !== 'text/plain') return { ok: false, message: CHAT_IMPORT_ERRORS.notText };
  if (file.size > CHAT_FILE_MAX_BYTES) return { ok: false, message: CHAT_IMPORT_ERRORS.tooBig };
  let text: string;
  try {
    text = (await file.text()).replace(/^\uFEFF/u, '');
  } catch {
    return { ok: false, message: CHAT_IMPORT_ERRORS.unreadable };
  }
  if (!isWhatsAppChat(text)) return { ok: false, message: CHAT_IMPORT_ERRORS.notChat };
  if (text.length <= MAX_INPUT_CHARS) return { ok: true, text, trimmedFrom: null };
  // The most recent messages that fit: the first message start within the last MAX_INPUT_CHARS.
  const cut = messageStarts(text).find((s) => text.length - s <= MAX_INPUT_CHARS);
  if (cut === undefined) return { ok: false, message: CHAT_IMPORT_ERRORS.tooBig };
  const recent = text.slice(cut);
  return { ok: true, text: recent, trimmedFrom: recent.split(/\s+-\s+|\]\s*/u)[0].replace(/^\u200E?\[?/u, '') };
}
