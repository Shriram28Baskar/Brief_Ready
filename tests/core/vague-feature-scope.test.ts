/**
 * Freelancer feedback (docs/USER_FEEDBACK.md §1, web developer): "all necessary features"
 * says nothing a freelancer can price, so it must be flagged like "all features".
 */
import { describe, expect, it } from 'vitest';
import { findLexiconHits } from '../../src/core/lexicon';
import { analyze, type AnalyzeInput } from '../../src/core/pipeline';

const NOW = new Date('2026-12-05T10:00:00Z');
const input = (text: string): AnalyzeInput => ({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
const sizeHits = (text: string) =>
  findLexiconHits(text).filter((h) => h.entry.category === 'size').map((h) => text.slice(h.start, h.end));

describe('vague feature scope', () => {
  it.each([
    'all necessary features',
    'all the necessary features',
    'all the features',
    'all required features',
    'all the required features',
    'all needed features',
    'all essential features',
    'all basic features',
    'all standard features',
    'all the usual features',
  ])('"%s" is a vague size/features term', (phrase) => {
    expect(sizeHits(`Website with ${phrase}, please.`)).toEqual([phrase]);
  });

  it('a phrase affects size and features only, never the deliverable', () => {
    const hit = findLexiconHits('all necessary features')[0];
    expect(hit.entry.fieldsAffected).toEqual(['size', 'features']);
  });

  it('a specific feature list is not flagged', () => {
    expect(sizeHits('Website with login, payments and a blog.')).toEqual([]);
  });

  it('the web developer\'s example is Unclear exactly like "all features"; the website stays Confirmed', async () => {
    const shape = async (phrase: string) => {
      const r = await analyze(input(`I need a professional website with ${phrase}.`));
      const vague = r.items.filter((i) => i.value === phrase);
      expect(vague, phrase).toHaveLength(1);
      expect(r.items.find((i) => i.field === 'deliverable')).toMatchObject({ status: 'confirmed', value: 'website' });
      return { field: vague[0].field, status: vague[0].status, reason: vague[0].reason?.replace(phrase, '<phrase>') };
    };
    const known = await shape('all features');
    expect(known.status).toBe('unclear');
    expect(await shape('all necessary features')).toEqual(known);
  });
});
