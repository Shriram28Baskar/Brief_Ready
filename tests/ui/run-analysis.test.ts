import { describe, expect, it, vi } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { maskText } from '../../src/core/text/masking';
import { CLIENT_BUDGET_MS, isAbort, LOCAL_NOTICES, runAnalysis, validateInput } from '../../src/ui/run-analysis';

const NOW = new Date('2026-12-05T10:00:00Z');
const TEXT = 'Call 9876543210. Build a modern website quickly with 5 pages.';

/** A fake server that runs the real pipeline on what it receives (as the route does). */
function fakeServer(record: { body?: { maskedText: string } } = {}) {
  return vi.fn(async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body);
    record.body = body;
    const result = await analyze({ text: body.maskedText, doc: body.doc, projectType: body.projectType, chat: body.chat, clientSpeaker: body.clientSpeaker, now: NOW });
    return new Response(JSON.stringify(result), { status: 200 });
  });
}

const base = { text: TEXT, projectType: 'auto' as const, chat: false, simulateAiDown: false };

describe('runAnalysis', () => {
  it('sends only masked text to the server and maps results back to the original', async () => {
    const record: { body?: { maskedText: string } } = {};
    const out = await runAnalysis(base, { fetch: fakeServer(record) as never, now: () => NOW });
    expect(record.body!.maskedText).toBe(maskText(TEXT).masked);
    expect(record.body!.maskedText).not.toContain('9876543210');
    expect(out.ranOn).toBe('server');
    expect(out.maskedCount).toBe(1);
    for (const i of out.result.items) if (i.valueSpan) expect(TEXT.slice(i.valueSpan.start, i.valueSpan.end)).toBe(i.value);
  });

  it('reply: masked reply text, reply doc, and open questions with template text only (no client words)', async () => {
    const record: { body?: Record<string, unknown> } = {};
    const question = {
      id: 'q:design_style', field: 'design_style' as const, itemIds: ['x'], priority: 'P2' as const, score: 4,
      text: { en: 'You said "modern" — could you share 2–3 websites?', hinglish: 'Aapne "modern" likha' }, why: 'scope' as const, selected: true,
      userText: 'my own words',
    };
    const reply = 'Mail me at a@b.co, 5 pages please.';
    const out = await runAnalysis(
      { ...base, text: reply, projectType: 'website', doc: 'reply-1', openQuestions: [question] },
      { fetch: fakeServer(record as never) as never, now: () => NOW },
    );
    const body = record.body as { mode: string; doc: string; maskedText: string; prior: { questions: { text: { en: string }; userText?: string }[] } };
    expect(body.mode).toBe('reply');
    expect(body.doc).toBe('reply-1');
    expect(body.maskedText).not.toContain('a@b.co');
    const sent = JSON.stringify(body.prior);
    expect(sent).not.toContain('modern');
    expect(sent).not.toContain('my own words');
    expect(out.result.items.find((i) => i.field === 'size')?.valueSpan).toMatchObject({ doc: 'reply-1' });
    const size = out.result.items.find((i) => i.field === 'size')!;
    expect(reply.slice(size.valueSpan!.start, size.valueSpan!.end)).toBe('5 pages');
  });

  it('Simulate AI down → runs rules-only in the browser, no network call', async () => {
    const fetch = vi.fn();
    const out = await runAnalysis({ ...base, simulateAiDown: true }, { fetch: fetch as never, now: () => NOW });
    expect(fetch).not.toHaveBeenCalled();
    expect(out.ranOn).toBe('browser');
    expect(out.result.engine).toBe('rules-only');
    expect(out.result.notices).toContain(LOCAL_NOTICES.simulated);
  });

  it.each([
    ['network error', async () => { throw new TypeError('Failed to fetch'); }],
    ['server error', async () => new Response('oops', { status: 500 })],
    ['rate limited', async () => new Response(JSON.stringify({ error: 'rate_limited', message: 'x' }), { status: 429 })],
    ['malformed result', async () => new Response(JSON.stringify({ items: 'nope' }), { status: 200 })],
  ])('%s → falls back to rules-only in the browser with a notice', async (_name, impl) => {
    const out = await runAnalysis(base, { fetch: vi.fn(impl) as never, now: () => NOW });
    expect(out.ranOn).toBe('browser');
    expect(out.result.items.find((i) => i.field === 'deliverable')?.status).toBe('confirmed');
    expect(out.result.notices.some((n) => n === LOCAL_NOTICES.unreachable || n === LOCAL_NOTICES.rateLimited)).toBe(true);
  });
});

describe('runAnalysis — honest retry, time limit and cancel (Round 3, I3.f / J)', () => {
  /** A server that never answers, but stops when the request is aborted (like fetch). */
  const hanging = vi.fn((_url: string, init: { signal?: AbortSignal }) => new Promise<Response>((_res, rej) => {
    init.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
  }));

  it('our own rate limit → rules-only, with a retry after the server\'s retry-after seconds', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'rate_limited', message: 'x' }), { status: 429, headers: { 'retry-after': '12' } }));
    const out = await runAnalysis(base, { fetch: fetch as never, now: () => NOW });
    expect(out.ranOn).toBe('browser');
    expect(out.result.notices).toContain(LOCAL_NOTICES.rateLimited);
    expect(out.retry).toEqual({ reason: 'limited', afterS: 12 });
  });

  it('a busy free tier (server result fell back to rules) → retry with the provider\'s wait', async () => {
    const fetch = vi.fn(async (_u: string, init: { body: string }) => {
      const body = JSON.parse(init.body);
      const r = await analyze({ text: body.maskedText, doc: 'request', projectType: 'auto', chat: false, now: NOW });
      return new Response(JSON.stringify({ ...r, aiFallback: { reason: 'busy', retryAfterS: 9 } }), { status: 200 });
    });
    const out = await runAnalysis(base, { fetch: fetch as never, now: () => NOW });
    expect(out.ranOn).toBe('server');
    expect(out.retry).toEqual({ reason: 'busy', afterS: 9 });
  });

  it('server unreachable → rules-only with a retry', async () => {
    const out = await runAnalysis(base, { fetch: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as never, now: () => NOW });
    expect(out.retry).toEqual({ reason: 'unreachable', afterS: 0 });
  });

  it('a normal server result and Simulate AI down offer no retry', async () => {
    expect((await runAnalysis(base, { fetch: fakeServer() as never, now: () => NOW })).retry).toBeUndefined();
    expect((await runAnalysis({ ...base, simulateAiDown: true }, { fetch: vi.fn() as never, now: () => NOW })).retry).toBeUndefined();
  });

  it('a server that hangs → rules-only after the client budget, with a retry', async () => {
    vi.useFakeTimers();
    try {
      const run = runAnalysis(base, { fetch: hanging as never, now: () => NOW });
      await vi.advanceTimersByTimeAsync(CLIENT_BUDGET_MS);
      const out = await run;
      expect(CLIENT_BUDGET_MS).toBe(35_000);
      expect(out.ranOn).toBe('browser');
      expect(out.result.notices).toContain(LOCAL_NOTICES.timeout);
      expect(out.retry).toEqual({ reason: 'timeout', afterS: 0 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancelled by the caller (Start over) → rejects with an abort, no rules-only result', async () => {
    const ctrl = new AbortController();
    const run = runAnalysis(base, { fetch: hanging as never, now: () => NOW, signal: ctrl.signal });
    ctrl.abort();
    const e = await run.catch((x: unknown) => x);
    expect(isAbort(e)).toBe(true);
  });
});

describe('validateInput', () => {
  it('blocks empty, short and over-long text before any call', () => {
    expect(validateInput('   ')).toEqual({ ok: false, code: 'empty', message: 'Paste the client’s request first.' });
    expect(validateInput('need a site')).toMatchObject({ ok: false, code: 'too_short' });
    expect(validateInput('a'.repeat(6001))).toMatchObject({ ok: false, code: 'too_long' });
    expect(validateInput('Build a modern website quickly.')).toEqual({ ok: true });
  });
});
