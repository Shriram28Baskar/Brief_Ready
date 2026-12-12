import { APICallError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { createGatewayProposer, createGatewayVerifier, DEFAULT_BACKUP, DEFAULT_PRIMARY, gatewayCallOptions } from '../../src/ai/gateway';
import { aiDeps, liveAi, ZdrRequiredError } from '../../src/ai/providers';
import type { FixtureStore } from '../../src/ai/replay';
import { analyze } from '../../src/core/pipeline';
import { segmentText } from '../../src/core/text/segment';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const reply = (text: string) => ({ content: [{ type: 'text' as const, text }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [] });
const answers = (...texts: string[]) => {
  let i = 0;
  return new MockLanguageModelV4({ doGenerate: async () => reply(texts[Math.min(i++, texts.length - 1)]) });
};
const failing = (e: unknown) => new MockLanguageModelV4({ doGenerate: async () => { throw e; } });

const TEXT = 'Build a modern website quickly.';
const req = () => ({ doc: 'request' as const, segments: segmentText(TEXT, 'request', { chat: false }) });
const GOOD = JSON.stringify({ items: [{ field: 'deliverable', segmentId: 'S1', quote: TEXT, value: 'website' }], projectTypeGuess: 'website' });
const NOW = new Date('2026-12-12');
const emptyStore: FixtureStore = { read: () => null, write: () => {} };

describe('gateway proposer (zero retention + schema-verified backup)', () => {
  it('primary answers: engine gemini, zero retention and minimal thinking on the call', async () => {
    const primary = answers(GOOD);
    const backup = answers(GOOD);
    const p = createGatewayProposer({ primary: { id: DEFAULT_PRIMARY, model: primary }, backup: { id: DEFAULT_BACKUP, model: backup } });
    const out = await p.propose(req());
    expect(out.items[0].value).toBe('website');
    expect([p.engine, p.model]).toEqual(['gemini', DEFAULT_PRIMARY]);
    expect(primary.doGenerateCalls[0].providerOptions).toEqual({ gateway: { zeroDataRetention: true }, google: { thinkingConfig: { thinkingLevel: 'minimal' } } });
    expect(primary.doGenerateCalls[0].temperature).toBeUndefined();
    expect(backup.doGenerateCalls).toHaveLength(0);
  });

  it('primary busy → backup answers with the same schema, also zero retention; engine claude', async () => {
    const busy = new APICallError({ message: 'rate limited', url: 'x', requestBodyValues: {}, statusCode: 429, isRetryable: false });
    const backup = answers(GOOD);
    const p = createGatewayProposer({ primary: { id: DEFAULT_PRIMARY, model: failing(busy) }, backup: { id: DEFAULT_BACKUP, model: backup } });
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW }, { proposer: p });
    expect([r.engine, r.model]).toEqual(['claude', DEFAULT_BACKUP]);
    expect(r.items.find((i) => i.field === 'deliverable')?.status).toBe('confirmed');
    expect(backup.doGenerateCalls[0].providerOptions).toEqual({ gateway: { zeroDataRetention: true } });
  });

  it('primary output fails the schema twice → backup is used', async () => {
    const backup = answers(GOOD);
    const p = createGatewayProposer({ primary: { id: DEFAULT_PRIMARY, model: answers('not json', '{"status":"confirmed"}') }, backup: { id: DEFAULT_BACKUP, model: backup } });
    await p.propose(req());
    expect(p.engine).toBe('claude');
  });

  it('both fail (backup returns invalid JSON) → rules-only with the fallback notice; AI never sets status', async () => {
    const p = createGatewayProposer({ primary: { id: DEFAULT_PRIMARY, model: failing(new Error('down')) }, backup: { id: DEFAULT_BACKUP, model: answers('{"items":[{"field":"budget","status":"confirmed"}]}') } });
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW }, { proposer: p });
    expect(r.engine).toBe('rules-only');
    expect(r.notices.join(' ')).toMatch(/rules/iu);
  });

  it('no backup configured: the primary error surfaces', async () => {
    const p = createGatewayProposer({ primary: { id: DEFAULT_PRIMARY, model: failing(new Error('down')) }, backup: null });
    await expect(p.propose(req())).rejects.toThrow('down');
  });

  it('verifier falls back the same way', async () => {
    const backup = answers(JSON.stringify({ verdicts: [] }));
    const v = createGatewayVerifier({ primary: { id: DEFAULT_PRIMARY, model: failing(new Error('down')) }, backup: { id: DEFAULT_BACKUP, model: backup } });
    await v.verify({ items: [] });
    expect(backup.doGenerateCalls).toHaveLength(1);
  });

  it('non-Gemini ids get only the zero-retention option', () => {
    expect(gatewayCallOptions('anthropic/claude-haiku-5.5')).toEqual({ gateway: { zeroDataRetention: true } });
  });
});

describe('provider selection', () => {
  it('AI_PROVIDER=gateway uses the gateway models; samples still replay by the bare Gemini id', () => {
    const live = liveAi({ AI_PROVIDER: 'gateway' });
    expect(live.proposer.model).toBe(DEFAULT_PRIMARY);
    expect(live.replayModel).toBe('gemini-3.5-flash-lite');
    expect(liveAi({ AI_PROVIDER: 'gateway', AI_PRIMARY_MODEL: 'google/gemini-x' }).proposer.model).toBe('google/gemini-x');
  });

  it('AI_REQUIRE_ZDR=1 without the gateway refuses live calls → rules-only', async () => {
    const live = liveAi({ AI_REQUIRE_ZDR: '1', GEMINI_API_KEY: 'k' });
    await expect(live.proposer.propose(req())).rejects.toBeInstanceOf(ZdrRequiredError);
    const deps = aiDeps({ AI_REQUIRE_ZDR: '1', GEMINI_API_KEY: 'k' }, emptyStore);
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: NOW }, deps);
    expect(r.engine).toBe('rules-only');
  });
});
