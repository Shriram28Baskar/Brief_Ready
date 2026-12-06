import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import type { Proposer, Verifier } from '../../src/core/ports';
import { howChecked } from '../../src/core/trace';
import type { LedgerItem } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');
const run = (text: string, deps = {}) => analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW }, deps);
const A = await run('Build a modern website quickly.');
const byField = (items: LedgerItem[], f: string) => items.find((i) => i.field === f)!;

describe('howChecked (spec S6)', () => {
  it('a rule-detected Confirmed item: speaker, finder, source, support, context, status', () => {
    const steps = howChecked(byField(A.items, 'deliverable'));
    expect(steps.map((s) => s.label)).toEqual(['Speaker', 'Found by', 'Layer 1 · source', 'Layer 2 · support', 'Layer 3 · context', 'Status']);
    expect(steps[0].result).toBe('client — set by code from the text, never by the AI');
    expect(steps[1].result).toBe('A rule');
    expect(steps[2]).toMatchObject({ ok: true, result: 'Quote found word for word; the value is inside it' });
    expect(steps[3].result).toBe('Not needed: an exact rule pattern');
    expect(steps[4]).toMatchObject({ ok: true, result: 'No vague, hedged or conflicting wording' });
    expect(steps[5]).toMatchObject({ result: 'Confirmed — Stated directly by the client.' });
  });

  it('an Unclear item names the client words that made it unclear', () => {
    const steps = howChecked(byField(A.items, 'design_style'));
    const ctx = steps.find((s) => s.label === 'Layer 3 · context')!;
    expect(ctx).toMatchObject({ ok: false });
    expect(ctx.result).toContain('Vague word: “modern”');
    expect(steps.at(-1)!.result.startsWith('Unclear — ')).toBe(true);
  });

  it('a count range is named as a range', async () => {
    const r = await run('Need a website with 5-6 pages.');
    const ctx = howChecked(byField(r.items, 'size')).find((s) => s.label === 'Layer 3 · context')!;
    expect(ctx.result).toContain('Range: “5-6 pages”');
  });

  it('a Missing item explains it comes from the checklist, with no client steps', () => {
    const steps = howChecked(byField(A.items, 'budget'));
    expect(steps.map((s) => s.label)).toEqual(['Checklist', 'Status']);
    expect(steps[0].result).toBe('On the checklist for this project type; the request never mentions it');
  });

  it('an AI-verified item says the AI only pointed, and never echoes the verifier’s words', async () => {
    const proposer: Proposer = {
      engine: 'gemini', model: 'test',
      propose: async () => ({ projectTypeGuess: null, items: [{ field: 'features', segmentId: 'S1', quote: 'Website with a contact form.', value: 'contact form' }] }),
    };
    const verifier: Verifier = { verify: async (req) => ({ verdicts: req.items.map((i) => ({ id: i.id, verdict: 'partial' as const, reason: 'SECRET AI WORDS' })) }) };
    const r = await run('Website with a contact form.', { proposer, verifier });
    const steps = howChecked(byField(r.items, 'features'));
    expect(steps[1].result).toBe('The AI (it can only point at words in the text)');
    expect(steps[3].result).toBe('AI verifier: partly supported');
    expect(JSON.stringify(steps)).not.toContain('SECRET AI WORDS');
  });

  it('the user’s own changes are listed as theirs', () => {
    const d = { ...byField(A.items, 'deliverable'), userState: 'edited' as const, userText: 'Landing page' };
    expect(howChecked(d).at(-1)).toMatchObject({ label: 'Your change', result: 'Edited by you — shown as your words, never as the client’s' });
  });
});
