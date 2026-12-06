/**
 * Review of a live run on a clothing-brand request (2026-12-06): five logic/UX issues.
 */
import { describe, expect, it } from 'vitest';
import { analyze, type AnalyzeInput } from '../../src/core/pipeline';
import type { Proposer, Verifier } from '../../src/core/ports';
import { buildQuestions } from '../../src/core/questions';
import { flag } from '../../src/core/rules/flags';
import { reasonText } from '../../src/core/rules/status';
import type { AnalysisResult, LedgerItem } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');
const TEXT =
  "Hi, I need a modern website for my clothing brand. Need around 5-6 pages, budget is flexible, and I want it done ASAP. I'll provide the product images.";
const input = (text: string): AnalyzeInput => ({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
const one = (r: AnalysisResult, field: string): LedgerItem => {
  const xs = r.items.filter((i) => i.field === field);
  expect(xs, field).toHaveLength(1);
  return xs[0];
};
const proposer = (items: { field: string; segmentId: string; quote: string; value: string }[]): Proposer => ({
  engine: 'gemini', model: 'test',
  propose: async () => ({ projectTypeGuess: null, items: items as never }),
});
const verifier = (verdict: 'supported' | 'partial' | 'unsupported'): Verifier => ({
  verify: async ({ items }) => ({ verdicts: items.map((i) => ({ id: i.id, verdict, reason: 'test' })) }),
});

describe('#1 content provider: the phrase, never a bare pronoun', () => {
  it('rules alone confirm the whole responsibility phrase', async () => {
    const r = await analyze(input(TEXT));
    expect(one(r, 'content_provider')).toMatchObject({
      status: 'confirmed', value: "I'll provide the product images", display: "Content: I'll provide the product images",
    });
  });

  it('an AI value that is only a pronoun is rejected, with a reason, and never becomes "Content: I"', async () => {
    const r = await analyze(input('Need a website. I will handle everything myself.'), {
      proposer: proposer([{ field: 'content_provider', segmentId: 'S2', quote: 'I will handle everything myself.', value: 'I' }]),
    });
    expect(r.items.find((i) => i.field === 'content_provider')?.status).toBe('missing');
    expect(r.rejections).toContainEqual(expect.objectContaining({ field: 'content_provider', value: 'I', layer: 1, reason: 'Value is only a pronoun; it does not state the fact' }));
  });

  it('with the AI proposing "I" for the reported text, the rule phrase still wins', async () => {
    const r = await analyze(input(TEXT), {
      proposer: proposer([{ field: 'content_provider', segmentId: 'S4', quote: "I'll provide the product images.", value: 'I' }]),
    });
    expect(one(r, 'content_provider').value).toBe("I'll provide the product images");
  });
});

describe('#2 count ranges and merge levels', () => {
  it('"Need 5-6 pages" (no "around") is Unclear as a range, not Confirmed as 6 pages', async () => {
    const r = await analyze(input('Need a website with 5-6 pages.'));
    expect(one(r, 'size')).toMatchObject({ status: 'unclear', reasonCode: 'hedged', value: '5-6 pages', reason: '"5-6 pages" is a range. Ask for the exact number.' });
  });

  it('the reported text: size is the range, Unclear', async () => {
    const r = await analyze(input(TEXT));
    expect(one(r, 'size')).toMatchObject({ status: 'unclear', value: '5-6 pages' });
  });

  it('an AI value wider than the rule match is checked as AI, not stamped rule-detected', async () => {
    const text = 'Need a website redesign for our gym.';
    const ai = proposer([{ field: 'deliverable', segmentId: 'S1', quote: text, value: 'website redesign' }]);
    const r = await analyze(input(text), { proposer: ai, verifier: verifier('supported') });
    expect(one(r, 'deliverable')).toMatchObject({ value: 'website redesign', foundBy: ['rule', 'ai'] });
    expect(one(r, 'deliverable').verification).toMatchObject({ layer2: 'supported', level: 'ai-verified' });
  });

  it('without a verifier the wider AI value is rule-checked (skipped), not rule-detected', async () => {
    const text = 'Need a website redesign for our gym.';
    const r = await analyze(input(text), { proposer: proposer([{ field: 'deliverable', segmentId: 'S1', quote: text, value: 'website redesign' }]) });
    expect(one(r, 'deliverable').verification).toMatchObject({ layer2: 'skipped', level: 'rule-checked' });
  });

  it('if the verifier rejects the wider AI value, the rule match stands and the AI value goes to the trust panel', async () => {
    const text = 'Need a website redesign for our gym.';
    const ai = proposer([{ field: 'deliverable', segmentId: 'S1', quote: text, value: 'website redesign' }]);
    const r = await analyze(input(text), { proposer: ai, verifier: verifier('unsupported') });
    expect(one(r, 'deliverable')).toMatchObject({ status: 'confirmed', value: 'website', display: 'Deliverable: Website' });
    expect(one(r, 'deliverable').verification).toMatchObject({ layer2: 'rules-only', level: 'rule-detected' });
    expect(r.rejections).toContainEqual(expect.objectContaining({ field: 'deliverable', value: 'website redesign', layer: 2 }));
  });

  it('an exact rule + AI match stays rule-detected', async () => {
    const text = 'Need a website for our gym.';
    const r = await analyze(input(text), { proposer: proposer([{ field: 'deliverable', segmentId: 'S1', quote: text, value: 'website' }]), verifier: verifier('supported') });
    expect(one(r, 'deliverable').verification).toMatchObject({ layer2: 'rules-only', level: 'rule-detected' });
  });
});

describe('#3 reason wording per field, in the client’s casing', () => {
  it('reported text: ASAP, flexible, modern', async () => {
    const r = await analyze(input(TEXT));
    expect(one(r, 'deadline').reason).toBe('"ASAP" gives no exact date. Ask when they need it.');
    expect(one(r, 'budget').reason).toBe('"flexible" gives no budget figure or currency. Ask for a range.');
    expect(one(r, 'design_style').reason).toBe('"modern" is subjective. Ask what it means to them.');
    expect(one(r, 'deadline').verification.layer3).toContain('vague:ASAP');
  });

  it('size/feature quantity words ask for a number or a list', () => {
    expect(reasonText('vague_term', flag('vague_term', 'vague:few'), undefined, 'size')).toBe('"few" gives no exact number. Ask how many.');
    expect(reasonText('vague_term', flag('vague_term', 'vague:all features'), undefined, 'features')).toBe('"all features" does not say which ones. Ask for a list.');
  });

  it('without a field the wording is unchanged', () => {
    expect(reasonText('vague_term', flag('vague_term', 'vague:modern'))).toBe('"modern" is subjective. Ask what it means to them.');
  });
});

describe('#4 technical setup outranks references for the last slot', () => {
  it('reported text: Technical setup is among the 7 questions, References is not', async () => {
    const r = await analyze(input(TEXT));
    const fields = r.questions.map((q) => q.field);
    expect(fields).toHaveLength(7);
    expect(fields).toContain('technical_setup');
    expect(fields).not.toContain('references');
  });
});

describe('#5 retail/brand website: sharper features prompt, no new facts', () => {
  it('Missing features asks about an online store vs a showcase site', async () => {
    const r = await analyze(input(TEXT));
    expect(one(r, 'features')).toMatchObject({ status: 'missing', reason: 'Not mentioned. Ask for online store with cart and payments, or a site that only shows products.' });
    const q = buildQuestions(r.items, r.projectType).find((x) => x.field === 'features')!;
    expect(q.text.en).toBe('Do you need an online store with cart and payments, or a site that only shows your products?');
    expect(q.text.hinglish).toBe('Online store chahiye, cart aur payments ke saath, ya sirf products dikhane wali site?');
  });

  it('a non-retail website keeps the generic prompt', async () => {
    const r = await analyze(input('Build a modern website quickly.'));
    expect(one(r, 'features').reason).toBe('Not mentioned. Ask for forms, SEO, languages.');
    expect(buildQuestions(r.items, r.projectType).find((x) => x.field === 'features')!.text.en).toBe('Which features are a must-have?');
  });

  it('a retail word said by the freelancer does not count', async () => {
    const text = '[03/12/26, 10:01:05] Meera: Need a website for my yoga classes\n[03/12/26, 10:02:11] Arjun: I also build online shops';
    const r = await analyze({ ...input(text), chat: true, clientSpeaker: 'Meera' });
    expect(one(r, 'features').reason).toBe('Not mentioned. Ask for forms, SEO, languages.');
  });
});
