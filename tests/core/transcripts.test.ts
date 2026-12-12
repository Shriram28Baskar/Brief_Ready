import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addTranscript, ANALYSE_BLOCKED, chatFromOcrLines, TRANSCRIPT_END, transcriptStart, checkMediaFile, cleanTranscript, insertTranscript, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES,
  TRANSCRIPT_TAG, unverified, type OcrLine, type Transcript,
} from '../../src/core/transcripts';
import { isChatLike } from '../../src/core/text/segment';

const T = (over: Partial<Transcript> = {}): Transcript => ({ id: 't1', source: 'screenshot', fileName: 'a.png', text: 'Need a logo', verified: false, ...over });

describe('transcripts', () => {
  it('fixed copy', () => {
    expect(TRANSCRIPT_TAG).toBe('Transcribed — verify wording');
    expect(ANALYSE_BLOCKED).toBe('Check the transcribed wording first: tick "I checked the wording" on each one.');
  });

  const W = (t: string) => `${transcriptStart('screenshot')}\n${t}\n${TRANSCRIPT_END}`;
  it('appends with exactly one blank line, and into an empty box without one', () => {
    expect(insertTranscript('', T())).toBe(W('Need a logo'));
    expect(insertTranscript('Hi\n\n\n', T())).toBe(`Hi\n\n${W('Need a logo')}`);
    expect(insertTranscript('Hi', T({ text: '  Need a logo \n' }))).toBe(`Hi\n\n${W('Need a logo')}`);
  });

  it('property: the box keeps what it had and gains the transcript verbatim inside markers', () => {
    fc.assert(fc.property(fc.string(), fc.string({ minLength: 1 }).filter((s) => s.trim() !== ''), (box, text) => {
      const out = insertTranscript(box, T({ text }));
      expect(out.startsWith(box.trimEnd())).toBe(true);
      expect(out.endsWith(`${text.trim()}\n${TRANSCRIPT_END}`)).toBe(true);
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
  const W = (t: string) => `${transcriptStart('screenshot')}\n${t}\n${TRANSCRIPT_END}`;
  const chatT = T({ chat: true, text: 'Client: need a logo\nMe: budget?\nClient: 8000 rupees' });
  it('plain text is appended', () => {
    expect(addTranscript({ text: 'Hi', chat: false }, T())).toEqual({ text: `Hi\n\n${W('Need a logo')}`, droppedMine: 0 });
  });
  it('a chat screenshot into an empty box turns chat on with Client selected', () => {
    expect(addTranscript({ text: '', chat: false }, chatT)).toEqual({ text: W(chatT.text), chat: true, clientSpeaker: 'Client', droppedMine: 0 });
  });
  it('into a box with other text, only the client lines are added, without the label', () => {
    expect(addTranscript({ text: 'Email: we need a site', chat: false }, chatT)).toEqual({
      text: `Email: we need a site\n\n${W('need a logo\n8000 rupees')}`, droppedMine: 1,
    });
  });
});

describe('provenance: transcribed text keeps its tag through the analysis', () => {
  it('addTranscript wraps the text in visible marker lines', () => {
    expect(addTranscript({ text: 'Hi', chat: false }, T({ source: 'voice', text: 'Budget 8000 rupees' })).text)
      .toBe(`Hi\n\n${transcriptStart('voice')}\nBudget 8000 rupees\n${TRANSCRIPT_END}`);
    expect(transcriptStart('screenshot')).toBe('--- Transcribed — verify wording (screenshot) ---');
  });

  it('segments inside markers are flagged; marker lines are never segments', async () => {
    const { segmentText } = await import('../../src/core/text/segment');
    const text = addTranscript({ text: 'We need a logo.', chat: false }, T({ source: 'voice', text: 'Budget 8000 rupees.' })).text + '\n\nBy Friday.';
    const segs = segmentText(text, 'request', { chat: false });
    expect(segs.map((s) => [s.text, s.transcribed ?? null])).toEqual([
      ['We need a logo.', null], ['Budget 8000 rupees.', 'voice'], ['By Friday.', null],
    ]);
  });

  it('works in chat mode, and an unclosed marker runs to the end', async () => {
    const { segmentText } = await import('../../src/core/text/segment');
    const text = `${transcriptStart('screenshot')}\nClient: need a logo\nMe: budget?\nClient: 8000 rupees`;
    const segs = segmentText(text, 'request', { chat: true });
    expect(segs.map((s) => [s.speaker, s.transcribed])).toEqual([['Client', 'screenshot'], ['Me', 'screenshot'], ['Client', 'screenshot']]);
  });

  it('a Confirmed point from a transcript carries the source; typed points do not', async () => {
    const { analyze } = await import('../../src/core/pipeline');
    const text = addTranscript({ text: 'Need a 5 page website.', chat: false }, T({ source: 'voice', text: 'Budget is Rs 25,000.' })).text;
    const r = await analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-12') });
    const by = (f: string) => r.items.find((i) => i.field === f && i.status !== 'missing');
    expect(by('budget')?.transcribed).toBe('voice');
    expect(by('size')?.transcribed).toBeUndefined();
  });
});

describe('provenance in the brief', () => {
  it('a transcribed client line says where it came from; typed lines do not', async () => {
    const { analyze } = await import('../../src/core/pipeline');
    const { buildBrief, formatBrief } = await import('../../src/core/brief');
    const text = addTranscript({ text: 'Need a 5 page website.', chat: false }, T({ source: 'voice', text: 'Budget is Rs 25,000.' })).text;
    const r = await analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-12') });
    const out = formatBrief(buildBrief(r.items, r.projectType, r.questions), 'plain', '');
    expect(out).toMatch(/Budget: .*\(client: "Budget is Rs 25,000\.?", transcribed from a voice note\)/u);
    expect(out).not.toMatch(/5 page.*transcribed/u);
  });
});

describe('group-chat screenshots: sender names', () => {
  const W = 1000;
  const L = (text: string, x0: number, x1: number, y0: number): OcrLine => ({ text, x0, x1, y0, y1: y0 + 30 });
  const group: OcrLine[] = [
    L('Priya Shah', 40, 260, 60), L('Need a logo for the cafe 10:01', 40, 600, 95),
    L('~ Rahul', 40, 200, 160), L('Budget is 8000 rupees 10:02', 40, 560, 195),
    L('and by Friday please 10:02', 40, 520, 250),
    L('Noted! 10:03', 700, 960, 320),
    L('Priya Shah', 40, 260, 390), L('Something bright 10:04', 40, 480, 425),
  ];

  it('uses the names when two or more senders appear; a sender\'s follow-up bubble keeps their name', () => {
    expect(chatFromOcrLines(group, W)).toBe([
      'Priya Shah: Need a logo for the cafe',
      'Rahul: Budget is 8000 rupees',
      'Rahul: and by Friday please',
      'Me: Noted!',
      'Priya Shah: Something bright',
    ].join('\n'));
  });

  it('a one-to-one chat whose bubble starts "Hi Rohan" is not read as a name', () => {
    const one: OcrLine[] = [L('Hi Rohan', 40, 240, 60), L('need a logo 10:01', 40, 500, 95), L('Sure 10:02', 700, 960, 160), L('Budget 8000 10:03', 40, 400, 230)];
    expect(chatFromOcrLines(one, W)).toBe('Client: Hi Rohan need a logo\nMe: Sure\nClient: Budget 8000');
  });

  it('adding a group chat selects the sender with most messages (first on a tie) as the client; the user can change it', () => {
    const t = T({ chat: true, text: chatFromOcrLines(group, W)! });
    expect(addTranscript({ text: '', chat: false }, t)).toMatchObject({ chat: true, clientSpeaker: 'Priya Shah' });
  });
});
