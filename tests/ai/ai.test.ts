import { APICallError, RetryError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { classifyAiError, createGeminiProposer, createGeminiVerifier } from '../../src/ai/gemini';
import { AiBusyError, AiTimeoutError } from '../../src/core/ports';
import { PROPOSER_VERSION, renderProposerPrompt } from '../../src/ai/prompts';
import { aiDeps, aiMode } from '../../src/ai/providers';
import {
  fixtureKey, MissingFixtureError, proposerKey, recordingProposer, replayFirstProposer, replayProposer,
  replayVerifier, type Fixture, type FixtureStore,
} from '../../src/ai/replay';
import type { Proposer, ProposerRequest } from '../../src/core/ports';
import { analyze } from '../../src/core/pipeline';
import { segmentText } from '../../src/core/text/segment';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const reply = (text: string) => ({
  content: [{ type: 'text' as const, text }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [],
});
const mock = (...texts: string[]) => {
  let i = 0;
  return new MockLanguageModelV4({ doGenerate: async () => reply(texts[Math.min(i++, texts.length - 1)]) });
};

const TEXT = 'Build a modern website quickly.';
const req = (): ProposerRequest => ({ doc: 'request', segments: segmentText(TEXT, 'request', { chat: false }) });
const GOOD = JSON.stringify({ items: [{ field: 'deliverable', segmentId: 'S1', quote: TEXT, value: 'website' }], projectTypeGuess: 'website' });

const memStore = (): FixtureStore & { data: Map<string, Fixture> } => {
  const data = new Map<string, Fixture>();
  return { data, read: (k) => data.get(k) ?? null, write: (k, f) => void data.set(k, f) };
};

describe('Gemini proposer', () => {
  it('returns schema-valid output, with thinkingLevel minimal and no temperature', async () => {
    const model = mock(GOOD);
    const out = await createGeminiProposer({ model, modelId: 'm' }).propose(req());
    expect(out.items[0].value).toBe('website');
    const call = model.doGenerateCalls[0];
    expect(call.providerOptions?.google).toMatchObject({ thinkingConfig: { thinkingLevel: 'minimal' } });
    expect(call.temperature).toBeUndefined();
    expect(JSON.stringify(call.prompt)).toContain('[S1|client] Build a modern website quickly.');
  });

  it('makes one repair retry when the output does not match the schema', async () => {
    const model = mock('{"items":[{"field":"price","segmentId":"S1"}]}', GOOD);
    const out = await createGeminiProposer({ model }).propose(req());
    expect(model.doGenerateCalls).toHaveLength(2);
    expect(out.items).toHaveLength(1);
  });

  it('throws after a failed repair, and the pipeline falls back to rules with a notice', async () => {
    const model = mock('not json', '{"status":"confirmed"}');
    const proposer = createGeminiProposer({ model });
    await expect(proposer.propose(req())).rejects.toThrow();
    const r = await analyze({ text: TEXT, doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-05') }, { proposer });
    expect(r.engine).toBe('rules-only');
    expect(r.notices.join(' ')).toMatch(/AI is unavailable/u);
  });

  it('fails the call (not construction) when no API key is set', async () => {
    const proposer = createGeminiProposer({});
    await expect(proposer.propose(req())).rejects.toThrow(/GEMINI_API_KEY/u);
  });

  it('verifier parses verdicts', async () => {
    const model = mock(JSON.stringify({ verdicts: [{ id: 'c1', verdict: 'supported', reason: 'states it' }] }));
    const out = await createGeminiVerifier({ model }).verify({ items: [{ id: 'c1', field: 'deliverable', value: 'website', quote: TEXT }] });
    expect(out.verdicts[0].verdict).toBe('supported');
  });
});

describe('prompt rendering', () => {
  it('delimits the data and lists open questions only as context', () => {
    const p = renderProposerPrompt({ ...req(), doc: 'reply-1', openQuestions: [{ field: 'budget', text: 'What is your budget?' }] });
    expect(p).toMatch(/<reply>\n\[S1\|client\] Build a modern website quickly\.\n<\/reply>$/u);
    expect(p).toContain('- budget: What is your budget?');
  });
});

describe('replay', () => {
  it('key is stable and changes with prompt version, model or text', () => {
    const k = proposerKey('m', req());
    expect(proposerKey('m', req())).toBe(k);
    expect(k).toMatch(/^[0-9a-f]{64}$/u);
    expect(proposerKey('other', req())).not.toBe(k);
    expect(fixtureKey('proposer-v2', 'm', renderProposerPrompt(req()))).not.toBe(k);
    expect(fixtureKey(PROPOSER_VERSION, 'm', renderProposerPrompt(req()))).toBe(k);
    const other: ProposerRequest = { doc: 'request', segments: segmentText('Build a modern website slowly.', 'request', { chat: false }) };
    expect(proposerKey('m', other)).not.toBe(k);
  });

  it('record then replay returns the same output; a missing fixture throws', async () => {
    const store = memStore();
    const live = createGeminiProposer({ model: mock(GOOD), modelId: 'm' });
    const recorded = await recordingProposer(live, store, 'm').propose(req());
    expect(store.data.size).toBe(1);
    const replayed = await replayProposer(store, 'm').propose(req());
    expect(replayed).toEqual(recorded);
    await expect(replayProposer(store, 'other-model').propose(req())).rejects.toBeInstanceOf(MissingFixtureError);
    await expect(replayVerifier(store, 'm').verify({ items: [] })).rejects.toBeInstanceOf(MissingFixtureError);
  });

  it('rejects a fixture whose output no longer matches the schema', async () => {
    const store = memStore();
    store.write(proposerKey('m', req()), { kind: 'proposer', version: PROPOSER_VERSION, model: 'm', output: { items: [{ status: 'confirmed' }] } });
    await expect(replayProposer(store, 'm').propose(req())).rejects.toThrow();
  });

  it('replay-first uses a recording when one exists and reports the engine that answered', async () => {
    const store = memStore();
    let liveCalls = 0;
    const live: Proposer = { engine: 'gemini', model: 'm', propose: async () => { liveCalls++; return JSON.parse(GOOD); } };
    const p = replayFirstProposer(store, 'm', live);
    await p.propose(req());
    expect(p.engine).toBe('gemini');
    store.write(proposerKey('m', req()), { kind: 'proposer', version: PROPOSER_VERSION, model: 'm', output: JSON.parse(GOOD) });
    const p2 = replayFirstProposer(store, 'm', live);
    await p2.propose(req());
    expect(p2.engine).toBe('replay');
    expect(liveCalls).toBe(1);
  });
});

describe('AI_MODE', () => {
  it('defaults to live and accepts replay/record', () => {
    expect(aiMode({})).toBe('live');
    expect(aiMode({ AI_MODE: 'replay' })).toBe('replay');
    expect(aiMode({ AI_MODE: 'record' })).toBe('record');
    expect(aiMode({ AI_MODE: 'nonsense' })).toBe('live');
  });

  it('replay mode never calls a live model', async () => {
    const deps = aiDeps({ AI_MODE: 'replay', GEMINI_API_KEY: 'x' }, memStore());
    expect(deps.proposer.engine).toBe('replay');
    await expect(deps.proposer.propose(req())).rejects.toBeInstanceOf(MissingFixtureError);
  });
});

describe('free-tier rate limits and timeouts are told apart (Round 3, I3.e)', () => {
  const apiError = (statusCode: number, headers: Record<string, string> = {}) =>
    new APICallError({ message: 'x', url: 'https://example.invalid', requestBodyValues: {}, statusCode, responseHeaders: headers, isRetryable: false });

  it('maps a provider 429 to AiBusyError with retry-after seconds', () => {
    const e = classifyAiError(apiError(429, { 'retry-after': '7' }));
    expect(e).toBeInstanceOf(AiBusyError);
    expect((e as AiBusyError).retryAfterS).toBe(7);
  });

  it('maps a retried 429 (RetryError whose last error is a 429) to AiBusyError', () => {
    const e = classifyAiError(new RetryError({ message: 'gave up', reason: 'maxRetriesExceeded', errors: [apiError(429), apiError(429)] }));
    expect(e).toBeInstanceOf(AiBusyError);
  });

  it('maps a timeout abort to AiTimeoutError', () => {
    expect(classifyAiError(new DOMException('slow', 'TimeoutError'))).toBeInstanceOf(AiTimeoutError);
  });

  it('leaves other errors as they are', () => {
    const e = apiError(500);
    expect(classifyAiError(e)).toBe(e);
  });

  it('a proposer whose model answers 429 throws AiBusyError, and the pipeline says the AI is busy', async () => {
    const model = new MockLanguageModelV4({ doGenerate: async () => { throw apiError(429, { 'retry-after': '3' }); } });
    const proposer = createGeminiProposer({ model, modelId: 'gemini-3.5-flash-lite' });
    const r = await analyze({ text: 'Need a website with 5 pages by 20 Dec 2026.', doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-12T00:00:00Z') }, { proposer });
    expect(r.engine).toBe('rules-only');
    expect(r.aiFallback).toEqual({ reason: 'busy', retryAfterS: 3 });
    expect(r.notices).toContain('The AI is busy right now (free tier). This result used rules only.');
    expect(r.items.some((i) => i.field === 'size' && i.status === 'confirmed')).toBe(true);
  });
});
