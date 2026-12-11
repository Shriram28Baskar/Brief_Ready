import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../../src/ui/samples';
import { SHARE_MESSAGES, fromShare } from '../../src/ui/share-receive';

const CHAT = SAMPLES.find((s) => s.label === 'WhatsApp chat')!.text;
const base = { version: 'share-v1', title: '', text: '', url: '', fileName: null, fileText: null, fileError: null };

describe('fromShare (I3.c): what an Android share puts in the paste box', () => {
  it('shared text opens as a plain request', async () => {
    expect(await fromShare({ ...base, text: 'Need a logo, budget 5k' })).toEqual({ ok: true, text: 'Need a logo, budget 5k', chat: false, message: SHARE_MESSAGES.opened });
  });
  it('shared WhatsApp messages open as a chat', async () => {
    expect(await fromShare({ ...base, text: CHAT })).toMatchObject({ ok: true, text: CHAT, chat: true });
  });
  it('a shared chat export file is read like Open a WhatsApp export', async () => {
    expect(await fromShare({ ...base, fileName: 'WhatsApp Chat with Priya.txt', fileText: CHAT })).toMatchObject({ ok: true, text: CHAT, chat: true });
  });
  it('a link alone is used only when nothing else was shared; title is not added to the text', async () => {
    expect(await fromShare({ ...base, title: 'Email', url: 'https://example.com/brief' })).toMatchObject({ ok: true, text: 'https://example.com/brief' });
    expect(await fromShare({ ...base, title: 'Email', text: 'Hello, need an app' })).toMatchObject({ text: 'Hello, need an app' });
  });
  it('zip, too large, empty and unknown shapes are refused with a reason', async () => {
    expect(await fromShare({ ...base, fileName: 'chat.zip', fileError: 'zip' })).toEqual({ ok: false, message: SHARE_MESSAGES.zip });
    expect(await fromShare({ ...base, fileName: 'chat.txt', fileError: 'too_big' })).toEqual({ ok: false, message: SHARE_MESSAGES.tooBig });
    expect(await fromShare(base)).toEqual({ ok: false, message: SHARE_MESSAGES.empty });
    expect(await fromShare({ text: 42 })).toEqual({ ok: false, message: SHARE_MESSAGES.failed });
    expect(await fromShare(null)).toEqual({ ok: false, message: SHARE_MESSAGES.failed });
  });
});
