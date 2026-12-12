import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addTranscript, ANALYSE_BLOCKED, chatFromOcrLines, checkMediaFile, cleanTranscript, insertTranscript, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES,
  TRANSCRIPT_TAG, unverified, type OcrLine, type Transcript,
} from '../../src/core/transcripts';
import { isChatLike } from '../../src/core/text/segment';

const T = (over: Partial<Transcript> = {}): Transcript => ({ id: 't1', source: 'screenshot', fileName: 'a.png', text: 'Need a logo', verified: false, ...over });

describe('transcripts', () => {
  it('fixed copy', () => {
    expect(TRANSCRIPT_TAG).toBe('Transcribed — verify wording');
    expect(ANALYSE_BLOCKED).toBe('Check the transcribed wording first: tick "I checked the wording" on each one.');
  });

  it('appends with exactly one blank line, and into an empty box without one', () => {
    expect(insertTranscript('', T())).toBe('Need a logo');
    expect(insertTranscript('Hi\n\n\n', T())).toBe('Hi\n\nNeed a logo');
    expect(insertTranscript('Hi', T({ text: '  Need a logo \n' }))).toBe('Hi\n\nNeed a logo');
  });

  it('property: the box keeps what it had and gains the transcript verbatim', () => {
    fc.assert(fc.property(fc.string(), fc.string({ minLength: 1 }).filter((s) => s.trim() !== ''), (box, text) => {
      const out = insertTranscript(box, T({ text }));
      expect(out.startsWith(box.trimEnd())).toBe(true);
      expect(out.endsWith(text.trim())).toBe(true);
    }));
  });

  it('unverified lists only unticked ones', () => {
    expect(unverified([T(), T({ id: 't2', verified: true })]).map((t) => t.id)).toEqual(['t1']);
  });

  it('cleanTranscript trims lines, drops symbol-only lines and runs of blanks', () => {
    expect(cleanTranscript('  Need a logo  \n\n\n\n| — |\n✓✓\nby Friday\r\n')).toBe('Need a logo\n\nby Friday');
    expect(cleanTranscript('जल्दी चाहिए')).toBe('जल्दी चाहिए');
  });

  it('checks file type and size before reading', () => {
    expect(checkMediaFile({ name: 'a.png', type: 'image/png', size: 10 }, 'screenshot')).toEqual({ ok: true });
    expect(checkMediaFile({ name: 'a.pdf', type: 'application/pdf', size: 10 }, 'screenshot')).toMatchObject({ ok: false });
    expect(checkMediaFile({ name: 'a.png', type: 'image/png', size: MAX_IMAGE_BYTES + 1 }, 'screenshot')).toMatchObject({ ok: false });
    expect(checkMediaFile({ name: 'n.opus', type: 'audio/ogg', size: 10 }, 'voice')).toEqual({ ok: true });
    expect(checkMediaFile({ name: 'n.opus', type: '', size: 10 }, 'voice')).toEqual({ ok: true }); // WhatsApp .opus often has no type
    expect(checkMediaFile({ name: 'n.m4a', type: 'audio/mp4', size: MAX_AUDIO_BYTES + 1 }, 'voice')).toMatchObject({ ok: false });
    expect(checkMediaFile({ name: 'x.exe', type: '', size: 10 }, 'voice')).toMatchObject({ ok: false });
  });
});

describe('chatFromOcrLines (chat screenshot → who said what)', () => {
  const W = 1000;
  // Incoming bubbles hug the left edge; outgoing ones are pushed right; system chips are centred.
  const L = (text: string, x0: number, x1: number, y0: number): OcrLine => ({ text, x0, x1, y0, y1: y0 + 30 });
  const shot: OcrLine[] = [
    L('TODAY', 440, 560, 10),
    L('Hi, need a logo for my bakery 10:41 am', 40, 700, 60),
    L('something bright', 40, 400, 95),
    L('Sure! What is the budget? 10:42 am ✓✓', 420, 960, 160),
    L('Budget 8000 rupees 10:43 am', 40, 520, 230),
    L('Great, by when? 10:43 am √√', 520, 960, 300),
  ];

  it('labels the left side Client and the right side Me, joins wrapped lines, strips times', () => {
    expect(chatFromOcrLines(shot, W)).toBe([
      'Client: Hi, need a logo for my bakery something bright',
      'Me: Sure! What is the budget?',
      'Client: Budget 8000 rupees',
      'Me: Great, by when?',
    ].join('\n'));
  });

  it('the result is read as a chat with Client as a speaker', () => {
    expect(isChatLike(chatFromOcrLines(shot, W)!)).toBe(true);
  });

  it('works on a padded or cropped picture: positions are relative to the text', () => {
    const padded = shot.map((l) => ({ ...l, x0: l.x0 * 0.5 + 10, x1: l.x1 * 0.5 + 10 }));
    expect(chatFromOcrLines(padded, 1400)).toBe(chatFromOcrLines(shot, W));
  });

  it('returns null when the screenshot is not two-sided (an email, a single bubble column)', () => {
    expect(chatFromOcrLines(shot.filter((l) => l.x0 < 300), W)).toBeNull();
    expect(chatFromOcrLines([L('Dear Ravi,', 40, 300, 10), L('We need a website', 40, 900, 50)], W)).toBeNull();
    expect(chatFromOcrLines([], W)).toBeNull();
    expect(chatFromOcrLines(shot, 0)).toBeNull();
  });
});

describe('addTranscript', () => {
  const chatT = T({ chat: true, text: 'Client: need a logo\nMe: budget?\nClient: 8000 rupees' });
  it('plain text is appended', () => {
    expect(addTranscript({ text: 'Hi', chat: false }, T())).toEqual({ text: 'Hi\n\nNeed a logo', droppedMine: 0 });
  });
  it('a chat screenshot into an empty box turns chat on with Client selected', () => {
    expect(addTranscript({ text: '', chat: false }, chatT)).toEqual({ text: chatT.text, chat: true, clientSpeaker: 'Client', droppedMine: 0 });
  });
  it('into a box with other text, only the client lines are added, without the label', () => {
    expect(addTranscript({ text: 'Email: we need a site', chat: false }, chatT)).toEqual({
      text: 'Email: we need a site\n\nneed a logo\n8000 rupees', droppedMine: 1,
    });
  });
});
