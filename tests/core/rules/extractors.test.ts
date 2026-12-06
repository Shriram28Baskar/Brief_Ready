import { describe, expect, it } from 'vitest';
import { extractRuleCandidates } from '../../../src/core/rules/extractors';
import { segmentText } from '../../../src/core/text/segment';

const NOW = new Date('2026-12-05T10:00:00Z');

function extract(text: string, chat = false) {
  const segs = segmentText(text, 'request', { chat });
  return extractRuleCandidates(segs, NOW).map((c) => ({
    field: c.field,
    value: c.value,
    lexicon: c.lexicon ?? false,
    hinted: c.valueHint ? text.slice(c.valueHint.start, c.valueHint.end) : null,
  }));
}
const pairs = (text: string) => extract(text).map((c) => `${c.field}=${c.value}`);

describe('extractRuleCandidates', () => {
  it('flagship example A', () => {
    expect(pairs('Build a modern website quickly.')).toEqual(['deliverable=website', 'design_style=modern', 'deadline=quickly']);
  });

  it('Hinglish example B', () => {
    expect(pairs('ek simple site chahiye, jaldi')).toEqual(['deliverable=site', 'design_style=simple', 'deadline=jaldi']);
  });

  it('every candidate carries the rule flag, the segment as quote and an exact value hint', () => {
    const text = 'Hi. We need a site, then a second site later.';
    const segs = segmentText(text, 'request', { chat: false });
    const cands = extractRuleCandidates(segs, NOW).filter((c) => c.field === 'deliverable');
    expect(cands).toHaveLength(2);
    for (const c of cands) {
      expect(c.foundBy).toEqual(['rule']);
      expect(c.quote).toBe(segs.find((s) => s.id === c.segmentId)!.text);
      expect(text.slice(c.valueHint!.start, c.valueHint!.end)).toBe(c.value);
    }
    expect(cands[0].valueHint!.start).not.toBe(cands[1].valueHint!.start);
  });

  it('deliverables: longest noun wins and canonical forms are recognised', () => {
    expect(pairs('An e-commerce website for shoes')).toEqual(['deliverable=e-commerce website']);
    expect(pairs('Need a mobile app and 3 logos')).toEqual(['deliverable=mobile app', 'deliverable=logos', 'size=3 logos']);
    expect(pairs('Set up CI/CD and test automation')).toEqual(['deliverable=CI/CD', 'deliverable=test automation']);
  });

  it('deliverables: skip nouns that are something the client provides or an app store', () => {
    expect(pairs('I will provide the logo')).toEqual(['content_provider=I will provide the logo']);
    expect(pairs('Publish on the app store')).toEqual([]);
  });

  it('counts → size, revisions/rounds → revisions', () => {
    expect(pairs('5 pages with 2 revisions')).toEqual(['size=5 pages', 'revisions=2 revisions']);
    expect(pairs('teen screens')).toEqual(['size=teen screens']);
  });

  it('absolute dates → deadline', () => {
    expect(pairs('Launch by 20/12/2026')).toEqual(['deadline=20/12/2026']);
    expect(pairs('Deadline Dec 20')).toEqual(['deadline=Dec 20']);
  });

  it('money → budget, including bare amounts after "budget"', () => {
    expect(pairs('Budget ₹25,000')).toEqual(['budget=₹25,000']);
    expect(pairs('budget is 20k')).toEqual(['budget=20k']);
    expect(pairs('our budget is 15000')).toEqual(['budget=15000']);
    expect(pairs('Pay 2 lakh')).toEqual(['budget=2 lakh']);
  });

  it('platforms and tools', () => {
    expect(pairs('Build it in WordPress and post on Instagram')).toEqual(['technical_setup=WordPress', 'platform=Instagram']);
    expect(pairs('Use React Native for Android and iOS')).toEqual(['technical_setup=React Native', 'platform=Android', 'platform=iOS']);
  });

  it('responsibilities', () => {
    expect(pairs('Content I will send by Friday')).toContain('content_provider=Content I will send');
    expect(pairs('You handle hosting')).toEqual(['responsibilities=You handle hosting']);
    expect(pairs('main de dunga content')).toEqual(['content_provider=main de dunga content']);
  });

  it('responsibility with 1–2 modifier words before the content noun (review #1)', () => {
    expect(pairs("I'll provide the product images.")).toEqual(["content_provider=I'll provide the product images"]);
    expect(pairs('I’ll provide the product images')).toEqual(['content_provider=I’ll provide the product images']);
    expect(pairs('We will send our brand logo')).toEqual(['content_provider=We will send our brand logo']);
    expect(pairs('I can share website copy')).toEqual(['content_provider=I can share website copy']);
    expect(pairs('we will send all final product photos')).toEqual(['content_provider=we will send all final product photos']);
  });

  it('modifiers are words, not prepositions or a third word ("give a discount on images" is not content)', () => {
    expect(pairs('we can give a discount on images')).not.toContainEqual(expect.stringMatching(/^content_provider/));
    expect(pairs('I will send feedback about images')).not.toContainEqual(expect.stringMatching(/^content_provider/));
  });

  it('lexicon candidates use the first affected field; hedges, references and non-standalone terms are skipped', () => {
    expect(extract('Make it user-friendly maybe')).toEqual([
      { field: 'features', value: 'user-friendly', lexicon: true, hinted: 'user-friendly' },
    ]);
    expect(pairs('for my small bakery, something like this')).toEqual([]);
    expect(pairs('by next week')).toEqual(['deadline=next week']);
  });

  it('extracts from every speaker (Layer 1 rejects non-client lines later)', () => {
    const chat = 'Rahul: I can do it for ₹15k\nPriya: budget is 20k';
    const segs = segmentText(chat, 'request', { chat: true });
    const cands = extractRuleCandidates(segs, NOW);
    expect(cands.map((c) => [segs.find((s) => s.id === c.segmentId)!.speaker, c.field, c.value])).toEqual([
      ['Rahul', 'budget', '₹15k'],
      ['Priya', 'budget', '20k'],
    ]);
  });
});
