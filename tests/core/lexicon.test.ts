import { describe, expect, it } from 'vitest';
import {
  findLexiconHits,
  findTermHits,
  isBareReference,
  LEXICON,
  NEGATIONS,
  SUPERSEDE_MARKERS,
} from '../../src/core/lexicon';
import { tokenize, tokensBetween } from '../../src/core/text/tokens';

const hits = (text: string) => findLexiconHits(text).map((h) => ({ term: text.slice(h.start, h.end), category: h.entry.category }));

describe('lexicon data', () => {
  it('has English and Hinglish entries for every category in §6.4', () => {
    const cats = ['style', 'usability', 'urgency', 'relative_time', 'size', 'budget', 'reference', 'hedge', 'quality'];
    for (const c of cats) {
      expect(LEXICON.some((e) => e.category === c && e.lang === 'en'), `${c} en`).toBe(true);
      expect(LEXICON.some((e) => e.category === c && e.lang === 'hinglish'), `${c} hinglish`).toBe(true);
    }
  });
  it('has no duplicate terms', () => {
    const keys = LEXICON.map((e) => e.term.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('maps "modern" to design_style only (vague terms are field-gated)', () => {
    const modern = LEXICON.find((e) => e.term === 'modern');
    expect(modern?.fieldsAffected).toEqual(['design_style']);
  });
});

describe('findLexiconHits', () => {
  it('finds the flagship example terms', () => {
    expect(hits('Build a modern website quickly.')).toEqual([
      { term: 'modern', category: 'style' },
      { term: 'quickly', category: 'urgency' },
    ]);
  });
  it('is case-insensitive and returns source offsets', () => {
    const text = 'Need it ASAP!';
    const [h] = findLexiconHits(text);
    expect(text.slice(h.start, h.end)).toBe('ASAP');
    expect(h.entry.fieldsAffected).toEqual(['deadline']);
  });
  it('prefers the longest phrase at a position', () => {
    expect(hits('ek simple sa site')).toEqual([{ term: 'simple sa', category: 'style' }]);
    expect(hits('needs fast loading pages')).toEqual([{ term: 'fast loading', category: 'quality' }]);
  });
  it('matches Hinglish terms', () => {
    expect(hits('ek simple site chahiye, jaldi')).toEqual([
      { term: 'simple', category: 'style' },
      { term: 'jaldi', category: 'urgency' },
    ]);
    expect(hits('budget kam hai bhai')).toEqual([{ term: 'budget kam hai', category: 'budget' }]);
  });
  it('respects Unicode word boundaries (no match inside longer words)', () => {
    expect(hits('the soonest date')).toEqual([]);
    expect(hits('modernise it')).toEqual([]);
    expect(hits('मुझे जल्दी चाहिए')).toEqual([{ term: 'जल्दी', category: 'urgency' }]);
    expect(hits('जल्दीबाज़ी')).toEqual([]);
  });
  it('tolerates line breaks and hyphen variants inside phrases', () => {
    expect(hits('as soon\nas possible')).toEqual([{ term: 'as soon\nas possible', category: 'urgency' }]);
    expect(hits('a user friendly app')).toEqual([{ term: 'user friendly', category: 'usability' }]);
    expect(hits('a user-friendly app')).toEqual([{ term: 'user-friendly', category: 'usability' }]);
  });
  it('can search inside a range', () => {
    const text = 'modern site. quickly please';
    expect(findLexiconHits(text, 13, text.length).map((h) => h.entry.term)).toEqual(['quickly']);
  });
  it('finds relative time and hedges', () => {
    expect(hits('by next week maybe')).toEqual([
      { term: 'next week', category: 'relative_time' },
      { term: 'maybe', category: 'hedge' },
    ]);
  });
});

describe('marker lists', () => {
  it('finds negations and supersede markers with boundaries', () => {
    const text = 'no login, nahi chahiye blog. Actually make it 8 pages';
    expect(findTermHits(text, NEGATIONS).map((h) => text.slice(h.start, h.end))).toEqual(['no', 'nahi']);
    expect(findTermHits(text, SUPERSEDE_MARKERS).map((h) => text.slice(h.start, h.end))).toEqual(['Actually', 'make it']);
    expect(findTermHits('knowledge', NEGATIONS)).toEqual([]);
  });
  it('recognises bare references', () => {
    for (const v of ['this', 'It', 'the event', 'same as before', 'as discussed', 'the PDF', 'wahi', 'jaisa pehle']) {
      expect(isBareReference(v), v).toBe(true);
    }
    for (const v of ['website', 'the event website', '5 pages']) expect(isBareReference(v), v).toBe(false);
  });
});

describe('tokens', () => {
  it('tokenizes words, numbers, currency and Devanagari', () => {
    const text = 'Need ₹1,50,000 for वेबसाइट v2.5';
    expect(tokenize(text).map((t) => text.slice(t.start, t.end))).toEqual(['Need', '₹', '1,50,000', 'for', 'वेबसाइट', 'v2.5']);
  });
  it('counts tokens strictly between two spans', () => {
    const text = 'Build a modern website quickly.';
    const toks = tokenize(text);
    const modern = { start: 8, end: 14 };
    const website = { start: 15, end: 22 };
    const build = { start: 0, end: 5 };
    expect(tokensBetween(toks, modern, website)).toBe(0);
    expect(tokensBetween(toks, website, build)).toBe(2);
  });
});

describe('Round 3 code-mixed additions (Round 2 PDF §12)', () => {
  it('"bright and festive" makes the look Unclear with both words (held-out h07, declared)', async () => {
    const { analyze } = await import('../../src/core/pipeline');
    const r = await analyze({ text: 'Need a bright and festive poster for our Diwali sale.', doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-12T10:00:00Z') });
    const style = r.items.filter((i) => i.field === 'design_style' && i.status === 'unclear').map((i) => i.value);
    expect(style).toEqual(expect.arrayContaining(['bright', 'festive']));
  });

  it('finds Hinglish look, urgency, budget and hedge words', () => {
    expect(hits('logo ekdum jhakaas chahiye, fatafat')).toEqual([
      { term: 'jhakaas', category: 'style' }, { term: 'fatafat', category: 'urgency' },
    ]);
    expect(hits('thoda sasta ho to accha')).toContainEqual({ term: 'thoda sasta', category: 'budget' });
    expect(hits('budget abhi pata nahi')).toContainEqual({ term: 'pata nahi', category: 'hedge' });
    expect(hits('diwali se pehle chahiye')).toContainEqual({ term: 'diwali se pehle', category: 'relative_time' });
    expect(hits('बढ़िया डिज़ाइन, जल्द')).toEqual([{ term: 'बढ़िया', category: 'style' }, { term: 'जल्द', category: 'urgency' }]);
  });

  it('never fires inside a longer word or a name', () => {
    for (const t of ['master plan for Kalyan', 'Rangeela Studio', 'Mastani bakery', 'brightness slider', 'Festival Road shop']) {
      expect(hits(t).map((h) => h.term)).not.toEqual(expect.arrayContaining(['mast', 'kal', 'rangeen', 'bright', 'festive']));
    }
  });

  it('"cool" and "unique" only flag a nearby look value, never on their own', () => {
    expect(LEXICON.find((e) => e.term === 'cool')?.standalone).toBe(false);
    expect(LEXICON.find((e) => e.term === 'unique')?.standalone).toBe(false);
  });
});
