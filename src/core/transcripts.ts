/**
 * Screenshot and voice-note intake (Round 3 improvement 1, Round 2 PDF §12). Reading happens in the
 * browser (OCR / speech models run on the device); this module is the pure part: file checks,
 * clean-up, who-said-what for chat screenshots, and the "verify wording" gate. A transcript only
 * reaches the request once the user has ticked that they checked it, so the brief never holds
 * unverified transcribed text.
 */

import type { TranscriptSource } from './types';

export type { TranscriptSource };

export interface Transcript {
  id: string;
  source: TranscriptSource;
  fileName: string;
  text: string;
  verified: boolean;
  /** Mean OCR/ASR confidence 0–100 when the engine gives one. */
  confidence?: number;
  /** The text is "Client: … / Me: …" lines from a chat screenshot. */
  chat?: boolean;
}

export const TRANSCRIPT_TAG = 'Transcribed — verify wording';
const SOURCE_WORDS: Record<TranscriptSource, string> = { screenshot: 'screenshot', voice: 'voice note' };
/** Visible marker lines around transcribed text in the request, so its source survives edits, autosave and sessions. */
export const transcriptStart = (source: TranscriptSource) => `--- ${TRANSCRIPT_TAG} (${SOURCE_WORDS[source]}) ---`;
export const TRANSCRIPT_END = '--- End of transcription ---';
const START_LINE = /^[ \t]*--- Transcribed — verify wording \((screenshot|voice note)\) ---[ \t]*$/u;
const END_LINE = /^[ \t]*--- End of transcription ---[ \t]*$/u;

/**
 * Per line: 'marker' for our marker lines (never segments), the source for lines inside a
 * transcription, null otherwise. An unclosed start marker runs to the end of the text.
 */
export function transcriptLines(lineTexts: readonly string[]): ('marker' | TranscriptSource | null)[] {
  let open: TranscriptSource | null = null;
  return lineTexts.map((l) => {
    const m = START_LINE.exec(l);
    if (m) {
      open = m[1] === 'screenshot' ? 'screenshot' : 'voice';
      return 'marker';
    }
    if (END_LINE.test(l)) {
      open = null;
      return 'marker';
    }
    return open;
  });
}
export const ANALYSE_BLOCKED = 'Check the transcribed wording first: tick "I checked the wording" on each one.';
export const LOW_CONFIDENCE = 70;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
/** Longest voice note read, in seconds (WhatsApp voice notes are usually under 2 minutes). */
export const MAX_AUDIO_SECONDS = 300;
export const CHAT_CLIENT = 'Client';
export const CHAT_ME = 'Me';

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/gif']);
const AUDIO_EXT = /\.(opus|ogg|oga|m4a|mp3|wav|aac|webm|amr|3gp)$/iu;

export type MediaCheck = { ok: true } | { ok: false; message: string };

export function checkMediaFile(f: { name: string; type: string; size: number }, kind: TranscriptSource): MediaCheck {
  if (kind === 'screenshot') {
    if (!IMAGE_TYPES.has(f.type)) return { ok: false, message: `${f.name} is not a picture (PNG, JPG or WebP).` };
    if (f.size > MAX_IMAGE_BYTES) return { ok: false, message: `${f.name} is larger than 10 MB.` };
    return { ok: true };
  }
  if (!(f.type.startsWith('audio/') || f.type === 'video/webm' || (f.type === '' && AUDIO_EXT.test(f.name)) || (f.type === 'application/ogg'))) {
    return { ok: false, message: `${f.name} is not a voice note or audio file.` };
  }
  if (f.size > MAX_AUDIO_BYTES) return { ok: false, message: `${f.name} is larger than 25 MB.` };
  return { ok: true };
}

const HAS_WORD = /[\p{L}\p{N}]/u;

/** Trims lines, drops lines with no letters or digits, and collapses blank runs to one. */
export function cleanTranscript(raw: string): string {
  const lines = raw.normalize('NFC').replace(/\r\n?/gu, '\n').split('\n').map((l) => l.replace(/\s+/gu, ' ').trim());
  const out: string[] = [];
  for (const l of lines) {
    if (l === '' || !HAS_WORD.test(l)) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    out.push(l);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

/** Appends a checked transcript to the request box, separated by one blank line. */
export function insertTranscript(text: string, t: Transcript): string {
  const add = `${transcriptStart(t.source)}\n${t.text.trim()}\n${TRANSCRIPT_END}`;
  const head = text.trimEnd();
  return head ? `${head}\n\n${add}` : add;
}

export const unverified = (ts: readonly Transcript[]) => ts.filter((t) => !t.verified);

/** One OCR line with its box in image pixels. */
export interface OcrLine { text: string; x0: number; x1: number; y0: number; y1: number }

// "10:42 am ✓✓", "10.42", "22:05 √√", read times and ticks at the end of a bubble line.
const TRAILING_TIME = /\s*\d{1,2}[:.]\d{2}(?:\s*[ap]\.?\s?m\.?)?\s*[✓✔√v/]*\s*$/iu;

/**
 * Turns a chat screenshot's lines into "Client: … / Me: …" lines. Messages from the other person
 * start at the left edge of the text; your own are pushed right and end at its right edge; date
 * chips are centred. Positions are measured against the text's own extent, not the picture's, so
 * cropped or padded screenshots work. Returns null unless both sides are present, so an email or a
 * one-sided picture stays plain text.
 */
export function chatFromOcrLines(lines: readonly OcrLine[], width: number): string | null {
  if (!(width > 0)) return null;
  type Side = 'client' | 'me';
  const msgs: { side: Side; lines: string[]; y1: number; h: number }[] = [];
  const words = lines.filter((l) => HAS_WORD.test(l.text.replace(TRAILING_TIME, '')));
  if (words.length === 0) return null;
  const minX = Math.min(...words.map((l) => l.x0));
  const maxX = Math.max(...words.map((l) => l.x1));
  const span = maxX - minX;
  if (span < width * 0.3) return null; // one narrow column: nothing to tell apart
  for (const l of words) {
    const text = l.text.replace(TRAILING_TIME, '').replace(/\s+/gu, ' ').trim();
    const inset = (l.x0 - minX) / span;
    const gap = (maxX - l.x1) / span;
    let side: Side | null = null;
    if (inset < 0.08) side = 'client';
    else if (inset > 0.15 && gap < 0.08) side = 'me';
    if (!side) continue; // centred chips ("TODAY"), or a line we can't place
    const h = Math.max(1, l.y1 - l.y0);
    const last = msgs[msgs.length - 1];
    if (last && last.side === side && l.y0 - last.y1 < 0.6 * Math.max(h, last.h)) {
      last.lines.push(text);
      last.y1 = l.y1;
    } else msgs.push({ side, lines: [text], y1: l.y1, h });
  }
  if (!msgs.some((m) => m.side === 'client') || !msgs.some((m) => m.side === 'me')) return null;

  // Group chats: an incoming bubble may start with its sender's name. Used only when two or more
  // different names appear, so "Hi Rohan" at the top of a one-to-one chat is never taken as a name.
  const nameOf = (m: (typeof msgs)[number]) => (m.side === 'client' && m.lines.length > 1 ? senderName(m.lines[0]) : null);
  const names = new Set(msgs.map(nameOf).filter((n): n is string => n !== null));
  const grouped = names.size >= 2;
  let current = CHAT_CLIENT;
  return msgs.map((m) => {
    if (m.side === 'me') return `${CHAT_ME}: ${m.lines.join(' ')}`;
    const name = grouped ? nameOf(m) : null;
    if (name) current = name;
    return `${grouped ? current : CHAT_CLIENT}: ${(name ? m.lines.slice(1) : m.lines).join(' ')}`;
  }).join('\n');
}

const GREETINGS = new Set(['hi', 'hello', 'hey', 'dear', 'ok', 'okay', 'thanks', 'thank', 'yes', 'no', 'sure', 'good', 'great', 'namaste', 'please', 'sir', 'madam', 'bhai']);
const NAME_WORD = '(?:[\\p{Lu}][\\p{L}\\p{M}.\'’-]*|[\\p{sc=Deva}]+)';
const NAME_LINE = new RegExp(`^(?:~\\s*)?(${NAME_WORD}(?:\\s+${NAME_WORD}){0,2})$`, 'u');

/** A WhatsApp sender line: one to three capitalised (or Devanagari) words, optionally after "~", not a greeting. */
function senderName(line: string): string | null {
  const m = NAME_LINE.exec(line.trim());
  if (!m || m[1].length > 30) return null;
  return GREETINGS.has(m[1].split(/\s+/u)[0].toLowerCase()) ? null : m[1];
}

/** The sender with most messages other than "Me" (first to appear on a tie); "Client" when none. */
function likelyClient(text: string): string {
  const counts = new Map<string, number>();
  for (const line of text.split('\n')) {
    const m = /^([^:\n]{1,30}):\s/u.exec(line);
    if (m && m[1] !== CHAT_ME) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  }
  let best = CHAT_CLIENT;
  let most = 0;
  for (const [name, n] of counts) if (n > most) [best, most] = [name, n];
  return best;
}

/**
 * What adding a checked transcript does to the request. A chat screenshot switches the box to chat
 * mode with "Client" selected, unless the box already holds other (non-chat) text: then only the
 * client's lines are added, as plain text, so your own messages can never count as theirs.
 */
export function addTranscript(box: { text: string; chat: boolean }, t: Transcript): { text: string; chat?: boolean; clientSpeaker?: string; droppedMine: number } {
  if (!t.chat) return { text: insertTranscript(box.text, t), droppedMine: 0 };
  const client = likelyClient(t.text);
  if (box.text.trim() === '' || box.chat) {
    return { text: insertTranscript(box.text, t), chat: true, clientSpeaker: client, droppedMine: 0 };
  }
  const mine = new RegExp(`^${CHAT_ME}:`, 'u');
  const theirs = new RegExp(`^${client.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}:\\s*`, 'u');
  const lines = t.text.split('\n');
  const kept = lines.filter((l) => !mine.test(l)).map((l) => l.replace(theirs, ''));
  return { text: insertTranscript(box.text, { ...t, text: kept.join('\n') }), droppedMine: lines.length - kept.length };
}
