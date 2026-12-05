import { describe, expect, it, vi } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { maskText } from '../../src/core/text/masking';
import { LOCAL_NOTICES, runAnalysis, validateInput } from '../../src/ui/run-analysis';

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

describe('validateInput', () => {
  it('blocks empty, short and over-long text before any call', () => {
    expect(validateInput('   ')).toEqual({ ok: false, code: 'empty', message: 'Paste the client’s request first.' });
    expect(validateInput('need a site')).toMatchObject({ ok: false, code: 'too_short' });
    expect(validateInput('a'.repeat(6001))).toMatchObject({ ok: false, code: 'too_long' });
    expect(validateInput('Build a modern website quickly.')).toEqual({ ok: true });
  });
});
