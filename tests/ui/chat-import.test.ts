import { describe, expect, it } from 'vitest';
import { MAX_INPUT_CHARS } from '../../src/core/limits';
import { messageStarts } from '../../src/core/text/segment';
import { CHAT_FILE_MAX_BYTES, readChatExport } from '../../src/ui/chat-import';

const line = (i: number, who = 'Priya', msg = 'need a website with 5 pages') => `12/12/2026, 10:${String(i % 60).padStart(2, '0')} - ${who}: ${msg} ${i}`;
const file = (text: string, name = 'WhatsApp Chat with Priya.txt', type = 'text/plain') => new File([text], name, { type });

describe('messageStarts', () => {
  it('offsets of lines that start a WhatsApp message (people and system lines), not continuation lines', () => {
    const t = `${line(1)}\nsecond line of it\n${line(2, 'Ravi')}\n12/12/2026, 10:05 - Messages are end-to-end encrypted.`;
    expect(messageStarts(t)).toEqual([0, t.indexOf('12/12/2026, 10:02'), t.indexOf('12/12/2026, 10:05 - Messages')]);
  });
});

describe('Open a WhatsApp export (I3.b): read on this device, text only, size-capped', () => {
  it('a short export opens as it is, as a chat', async () => {
    const t = `\uFEFF${line(1)}\n${line(2, 'Ravi', 'ok')}`;
    expect(await readChatExport(file(t))).toEqual({ ok: true, text: t.slice(1), trimmedFrom: null });
  });

  it('a long export keeps the most recent messages that fit, cut at a message start, and says from when', async () => {
    const lines = Array.from({ length: 400 }, (_, i) => line(i));
    const t = lines.join('\n');
    const r = await readChatExport(file(t));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text.length).toBeLessThanOrEqual(MAX_INPUT_CHARS);
    expect(t.endsWith(r.text)).toBe(true);
    expect(messageStarts(t)).toContain(t.length - r.text.length);
    expect(r.trimmedFrom).toBe(r.text.split(' - ')[0]);
  });

  it('a .zip export is refused with the way to get a .txt', async () => {
    expect(await readChatExport(file('PK…', 'WhatsApp Chat with Priya.zip', 'application/zip'))).toEqual({
      ok: false, message: 'This is a .zip file. In WhatsApp choose Export chat → Without media, then open the .txt file.',
    });
  });

  it('other files, very large files and text that is not a chat are refused', async () => {
    expect(await readChatExport(file('{}', 'session.json', 'application/json'))).toMatchObject({ ok: false, message: 'Open the chat’s .txt file (WhatsApp → Export chat → Without media).' });
    const big = { name: 'big.txt', type: 'text/plain', size: CHAT_FILE_MAX_BYTES + 1, text: () => Promise.resolve('') };
    expect(await readChatExport(big)).toMatchObject({ ok: false, message: 'This file is too large to open here (over 5 MB). Export a shorter chat, or paste the recent messages.' });
    expect(await readChatExport(file('Hello, need a website. Budget 20k.'))).toMatchObject({ ok: false, message: 'This file doesn’t look like a WhatsApp chat export. You can paste its text instead.' });
  });
});
