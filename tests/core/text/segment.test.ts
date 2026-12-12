import { describe, expect, it } from 'vitest';
import { detectChatSpeakers, isChatLike, isWhatsAppChat, segmentText } from '../../../src/core/text/segment';
import type { DocId, Segment } from '../../../src/core/types';

/** Segments a text and asserts the span invariant for every segment. */
function seg(text: string, opts = { chat: false }, doc: DocId = 'request'): Segment[] {
  const out = segmentText(text, doc, opts);
  for (const s of out) {
    expect(s.text).toBe(text.slice(s.span.start, s.span.end));
    expect(s.text).toBe(s.text.trim());
    expect(s.text.length).toBeGreaterThan(0);
    expect(s.doc).toBe(doc);
    expect(s.span.doc).toBe(doc);
  }
  return out;
}

const texts = (segs: Segment[]) => segs.map((s) => s.text);
const speakers = (segs: Segment[]) => segs.map((s) => s.speaker);

describe('segmentText — plain text', () => {
  it('one line → one client segment S1', () => {
    const out = seg('Build a modern website quickly.');
    expect(out).toEqual([
      {
        id: 'S1',
        doc: 'request',
        speaker: 'client',
        span: { doc: 'request', start: 0, end: 31 },
        text: 'Build a modern website quickly.',
      },
    ]);
  });

  it('splits a paragraph into sentences, keeping punctuation', () => {
    const out = seg('Hi there!  I need a site. Can you help?? Thanks');
    expect(texts(out)).toEqual(['Hi there!', 'I need a site.', 'Can you help??', 'Thanks']);
    expect(out.map((s) => s.id)).toEqual(['S1', 'S2', 'S3', 'S4']);
    expect(new Set(speakers(out))).toEqual(new Set(['client']));
  });

  it('splits lines, skips blank lines and trims', () => {
    const out = seg('  Need 5 pages  \r\n\n   \nDeadline is 20/12/2026\nBudget ₹15k.');
    expect(texts(out)).toEqual(['Need 5 pages', 'Deadline is 20/12/2026', 'Budget ₹15k.']);
    expect(out.map((s) => s.id)).toEqual(['S1', 'S2', 'S3']);
  });

  it('splits Hindi text at ।', () => {
    const out = seg('मुझे एक वेबसाइट चाहिए। जल्दी बनाओ।');
    expect(texts(out)).toEqual(['मुझे एक वेबसाइट चाहिए।', 'जल्दी बनाओ।']);
  });

  it('does not split after Rs.', () => {
    expect(texts(seg('Rs. 500 is fine. Thanks'))).toEqual(['Rs. 500 is fine.', 'Thanks']);
  });

  it('does not split after other abbreviations', () => {
    expect(texts(seg('Use a CMS e.g. WordPress. Talk to Mr. Shah i.e. the owner. Logo vs. no logo.'))).toEqual([
      'Use a CMS e.g. WordPress.',
      'Talk to Mr. Shah i.e. the owner.',
      'Logo vs. no logo.',
    ]);
    expect(texts(seg('Call Dr. Rao about item No. 5 approx. tomorrow.'))).toEqual([
      'Call Dr. Rao about item No. 5 approx. tomorrow.',
    ]);
  });

  it('does not split inside tokens or decimals', () => {
    expect(texts(seg('Use Next.js and v2.5 please.'))).toEqual(['Use Next.js and v2.5 please.']);
    expect(texts(seg('See www.site.com for 2.5 ideas'))).toEqual(['See www.site.com for 2.5 ideas']);
  });

  it('chat: false ignores chat-looking lines', () => {
    const out = seg('Priya: need a site\nMe: sure');
    expect(texts(out)).toEqual(['Priya: need a site', 'Me: sure']);
    expect(speakers(out)).toEqual(['client', 'client']);
  });

  it('empty or whitespace-only text → no segments', () => {
    expect(seg('')).toEqual([]);
    expect(seg('  \n\t ')).toEqual([]);
  });
});

describe('segmentText — reply docs', () => {
  it('uses R{n}-S ids', () => {
    const out = seg('Yes, 5 pages. Budget 20k.', { chat: false }, 'reply-1');
    expect(out.map((s) => s.id)).toEqual(['R1-S1', 'R1-S2']);
    const out3 = seg('Ok.', { chat: false }, 'reply-3');
    expect(out3.map((s) => s.id)).toEqual(['R3-S1']);
  });
});

describe('segmentText — chat formats', () => {
  it('bracketed WhatsApp format with two speakers and a continuation line', () => {
    const text = [
      '[12/11/24, 10:15:32] Priya Sharma: Hi, need a website for my bakery. 5 pages.',
      'Also a menu page',
      '[12/11/24, 10:16:01] Ravi: I can do it for ₹15k',
      '[12/11/2024, 10:17] Priya Sharma: budget is 20k',
    ].join('\n');
    const out = seg(text, { chat: true });
    expect(texts(out)).toEqual([
      'Hi, need a website for my bakery.',
      '5 pages.',
      'Also a menu page',
      'I can do it for ₹15k',
      'budget is 20k',
    ]);
    expect(speakers(out)).toEqual(['Priya Sharma', 'Priya Sharma', 'Priya Sharma', 'Ravi', 'Priya Sharma']);
    expect(out.map((s) => s.id)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
  });

  it('bracketed WhatsApp format with AM/PM and narrow no-break space', () => {
    const text = '[1/2/24, 9:05:10 PM] Asha: need a logo\n[1/2/24, 9:06 am] Dev: ok';
    const out = seg(text, { chat: true });
    expect(texts(out)).toEqual(['need a logo', 'ok']);
    expect(speakers(out)).toEqual(['Asha', 'Dev']);
  });

  it('dash WhatsApp format with two speakers and a continuation line', () => {
    const text = [
      '12/11/2024, 10:15 - Priya: Need an app. Android only.',
      'iOS later maybe',
      '12/11/24, 10:16 pm - Freelancer Ravi: Sounds good',
    ].join('\n');
    const out = seg(text, { chat: true });
    expect(texts(out)).toEqual(['Need an app.', 'Android only.', 'iOS later maybe', 'Sounds good']);
    expect(speakers(out)).toEqual(['Priya', 'Priya', 'Priya', 'Freelancer Ravi']);
  });

  it('generic Name: lines when at least two match', () => {
    const text = 'Priya: I need a site. Quickly!\nMe: What budget?\nPriya: 20k';
    const out = seg(text, { chat: true });
    expect(texts(out)).toEqual(['I need a site.', 'Quickly!', 'What budget?', '20k']);
    expect(speakers(out)).toEqual(['Priya', 'Priya', 'Me', 'Priya']);
  });

  it('lines before the first chat line belong to client', () => {
    const text = 'Forwarded chat\nPriya: need a site\nMe: ok';
    const out = seg(text, { chat: true });
    expect(speakers(out)).toEqual(['client', 'Priya', 'Me']);
  });

  it('a single generic Name: line is not chat → client, full line kept', () => {
    const out = seg('Note: something important here', { chat: true });
    expect(texts(out)).toEqual(['Note: something important here']);
    expect(speakers(out)).toEqual(['client']);
  });

  it('chat: true but no chat lines → client', () => {
    const out = seg('Need a website. Fast.', { chat: true });
    expect(speakers(out)).toEqual(['client', 'client']);
  });

  it('chat segments in a reply doc get reply ids', () => {
    const out = seg('Priya: yes\nMe: great', { chat: true }, 'reply-2');
    expect(out.map((s) => s.id)).toEqual(['R2-S1', 'R2-S2']);
  });
});

describe('detectChatSpeakers', () => {
  it('returns distinct names in order of first appearance (bracketed)', () => {
    const text = '[12/11/24, 10:15:32] Priya: hi\n[12/11/24, 10:16:01] Ravi: hello\n[12/11/24, 10:17:00] Priya: ok';
    expect(detectChatSpeakers(text)).toEqual(['Priya', 'Ravi']);
  });

  it('returns names for the dash format', () => {
    expect(detectChatSpeakers('12/11/2024, 10:15 - Priya: hi\n12/11/2024, 10:16 - Ravi: ok')).toEqual([
      'Priya',
      'Ravi',
    ]);
  });

  it('a single WhatsApp line is enough', () => {
    expect(detectChatSpeakers('12/11/2024, 10:15 - Priya: hi\nmore text')).toEqual(['Priya']);
  });

  it('returns names for generic lines when ≥ 2 match', () => {
    expect(detectChatSpeakers('Priya: hi\nMe: hello\nPriya: ok')).toEqual(['Priya', 'Me']);
  });

  it('returns [] for plain text or a single generic line', () => {
    expect(detectChatSpeakers('Build a modern website quickly.')).toEqual([]);
    expect(detectChatSpeakers('Note: something')).toEqual([]);
    expect(detectChatSpeakers('')).toEqual([]);
  });

  it('does not treat URLs or long labels as names', () => {
    expect(detectChatSpeakers('https://a.com\nhttps://b.com')).toEqual([]);
    expect(detectChatSpeakers('This is a long label here: x\nAnother long label too: y')).toEqual([]);
  });
});

describe('segmentText — WhatsApp system lines', () => {
  it('gives timestamped lines without a sender the speaker "system", never the previous speaker', () => {
    const text = [
      '12/11/24, 10:00 - Messages and calls are end-to-end encrypted.',
      '12/11/24, 10:01 - Priya: Need a website by 20/12/2026',
      '12/11/24, 10:02 - Rahul joined using this group\'s invite link',
    ].join('\n');
    const segs = segmentText(text, 'request', { chat: true });
    expect(segs.map((s) => [s.speaker, s.text])).toEqual([
      ['system', 'Messages and calls are end-to-end encrypted.'],
      ['Priya', 'Need a website by 20/12/2026'],
      ['system', "Rahul joined using this group's invite link"],
    ]);
    for (const s of segs) expect(text.slice(s.span.start, s.span.end)).toBe(s.text);
    expect(detectChatSpeakers(text)).toEqual(['Priya']);
  });
});

describe('isWhatsAppChat (auto-detects a pasted WhatsApp export)', () => {
  it('is true for the bracketed export format', () => {
    expect(isWhatsAppChat('[05/12/26, 11:02:10] Nisha: need a website\n[05/12/26, 11:03:45] Karan: ₹30,000')).toBe(true);
  });

  it('is true for the dash export format, even with one speaker', () => {
    expect(isWhatsAppChat('12/11/2024, 10:15 - Priya: need a logo by Friday')).toBe(true);
  });

  it('is false for "Field: value" lines, which only look like a generic chat', () => {
    expect(isWhatsAppChat('Budget: 20k\nDeadline: 20 Dec\nPages: 5')).toBe(false);
  });

  it('is false for generic "Name: message" lines (the user ticks the box for those)', () => {
    expect(isWhatsAppChat('Priya: need a site\nRavi: ok, 15k')).toBe(false);
  });

  it('is false for plain text and for an export with only system lines', () => {
    expect(isWhatsAppChat('Build a modern website quickly.')).toBe(false);
    expect(isWhatsAppChat('[05/12/26, 11:00:00] Messages and calls are end-to-end encrypted.')).toBe(false);
  });
});

describe('isChatLike (safe auto-detection of "Name: message" chats, F5)', () => {
  it('is true for a WhatsApp export', () => {
    expect(isChatLike('[05/12/26, 11:02:10] Nisha: need a website\n[05/12/26, 11:03:45] Karan: ₹30,000')).toBe(true);
  });

  it('is true for a back-and-forth between two people', () => {
    expect(isChatLike('Priya: need a site for my bakery\nMe: sure, what budget?\nPriya: around 20k')).toBe(true);
    expect(isChatLike('Rahul Sharma: hi\nAnita: hello, tell me\nRahul Sharma: need a logo\nAnita: ok')).toBe(true);
  });

  it('is false for a request written as labelled lines, even when there are many', () => {
    expect(isChatLike('Budget: 20k\nDeadline: 20 Dec\nPages: 5')).toBe(false);
    expect(isChatLike('Project: bakery site\nFeatures: menu, contact form\nDesign: modern\nBudget: 20k\nTimeline: 2 weeks')).toBe(false);
  });

  it('is false for labels that are not in the stop list but never repeat (no conversation)', () => {
    expect(isChatLike('Colours: blue and white\nFonts: serif\nLogo: we have one')).toBe(false);
  });

  it('is false for one speaker, two lines, or mostly prose', () => {
    expect(isChatLike('Priya: need a site\nPriya: by Friday\nPriya: 20k')).toBe(false);
    expect(isChatLike('Priya: need a site\nRavi: ok, 15k')).toBe(false);
    expect(isChatLike('Hi,\nWe run a bakery and need a website.\nIt should show the menu.\nAlso a contact form.\nPriya: menu\nRavi: ok\nPriya: thanks')).toBe(false);
  });

  it('is false for plain text and email greetings', () => {
    expect(isChatLike('Build a modern website quickly.')).toBe(false);
    expect(isChatLike('Hi: \nDear: Sir\nRegards: Priya\nHi: again')).toBe(false);
  });
});
