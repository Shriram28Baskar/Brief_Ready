import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../src/app/api/analyze/route';
import { __resetLimiterForTests, createRateLimiter } from '../../src/app/api/analyze/rate-limit';
import { AnalysisResultSchema, AnalyzeErrorSchema, MAX_INPUT_CHARS } from '../../src/core/schemas';

const body = (over: Record<string, unknown> = {}) => ({
  mode: 'initial', doc: 'request', maskedText: 'Build a modern website quickly.', projectType: 'auto', chat: false, ...over,
});
const req = (b: unknown, ip = '1.2.3.4') =>
  new Request('http://localhost/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': ip },
    body: typeof b === 'string' ? b : JSON.stringify(b),
  });

describe('POST /api/analyze (rules-only server)', () => {
  beforeEach(() => __resetLimiterForTests());

  it('returns a schema-valid AnalysisResult', async () => {
    const res = await POST(req(body()));
    expect(res.status).toBe(200);
    const json = await res.json();
    const r = AnalysisResultSchema.parse(json);
    expect(r.engine).toBe('rules-only');
    expect(r.items.find((i) => i.field === 'deliverable')?.status).toBe('confirmed');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['too_short', body({ maskedText: 'hi' }), 400],
    ['too_short', body({ maskedText: '               x' }), 400],
    ['too_long', body({ maskedText: 'a'.repeat(MAX_INPUT_CHARS + 1) }), 413],
    ['bad_input', body({ projectType: 'spaceship' }), 400],
    ['bad_input', body({ maskedText: 42 }), 400],
    ['bad_input', 'not json', 400],
    ['bad_input', body({ doc: 'reply-x' }), 400],
  ])('%s → %i', async (code, b, status) => {
    const res = await POST(req(b));
    expect(res.status).toBe(status);
    expect(AnalyzeErrorSchema.parse(await res.json()).error).toBe(code);
  });

  it('never logs the request text', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await POST(req(body({ maskedText: 'SECRET-PROJECT-TEXT needs a website' })));
    await POST(req('not json SECRET-PROJECT-TEXT'));
    for (const s of spies) {
      for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toContain('SECRET-PROJECT-TEXT');
      s.mockRestore();
    }
  });

  it('rate-limits per client IP', async () => {
    let last: Response | null = null;
    for (let i = 0; i < 31; i++) last = await POST(req(body(), '9.9.9.9'));
    expect(last!.status).toBe(429);
    expect(last!.headers.get('retry-after')).toMatch(/^\d+$/u);
    expect((await POST(req(body(), '8.8.8.8'))).status).toBe(200);
  });

  it('a spoofed left-most X-Forwarded-For entry does not change the client identity', async () => {
    const spoof = (fake: string) =>
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': `${fake}, 7.7.7.7` },
        body: JSON.stringify(body()),
      });
    let last: Response | null = null;
    for (let i = 0; i < 31; i++) last = await POST(spoof(`6.6.6.${i}`));
    expect(last!.status).toBe(429);
  });

  it('stops reading an oversized body without a Content-Length', async () => {
    const big = new TextEncoder().encode('x'.repeat(64 * 1024));
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent > 20) return c.close();
        sent++;
        c.enqueue(big);
      },
    });
    const r = new Request('http://localhost/api/analyze', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
    const res = await POST(r);
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(15);
  });
});

describe('createRateLimiter', () => {
  it('allows `limit` calls per window, then blocks until the window passes', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
    expect(rl.check('a').ok).toBe(true);
    expect(rl.check('a').ok).toBe(true);
    const blocked = rl.check('a');
    expect(blocked).toEqual({ ok: false, retryAfterS: 1 });
    expect(rl.check('b').ok).toBe(true);
    t = 1000;
    expect(rl.check('a').ok).toBe(true);
  });

  it('never evicts live windows: when full, new keys are refused (fail closed)', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t, maxKeys: 3 });
    for (const k of ['a', 'b', 'c']) expect(rl.check(k).ok).toBe(true);
    expect(rl.check('d').ok).toBe(false);
    expect(rl.check('a').ok).toBe(false); // still limited, not evicted
    t = 1000;
    expect(rl.check('d').ok).toBe(true); // expired windows are pruned
  });

  it('groups IPv6 addresses by /64', () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });
    expect(rl.check('2001:db8:1:2:aaaa::1').ok).toBe(true);
    expect(rl.check('2001:db8:1:2:bbbb::9').ok).toBe(false);
    expect(rl.check('2001:db8:1:3::1').ok).toBe(true);
  });

  it('does not grow without bound', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 10, now: () => t, maxKeys: 100 });
    for (let i = 0; i < 1000; i++) rl.check(`ip${i}`);
    expect(rl.size()).toBeLessThanOrEqual(100);
    t = 20;
    rl.check('x');
    expect(rl.size()).toBeLessThanOrEqual(100);
  });
});
