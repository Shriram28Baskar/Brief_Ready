import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../src/app/api/analyze/route';
import { __resetLimiterForTests, createRateLimiter, limiterKey } from '../../src/app/api/analyze/rate-limit';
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

describe('POST /api/analyze', () => {
  beforeEach(() => {
    __resetLimiterForTests();
    vi.stubEnv('VERCEL', '1');
    return () => vi.unstubAllEnvs();
  });

  it('ignores platform IP headers when not running on Vercel (they could be forged)', async () => {
    vi.stubEnv('VERCEL', '');
    const forged = (ip: string) =>
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': ip, 'x-real-ip': ip },
        body: JSON.stringify(body()),
      });
    let last: Response | null = null;
    for (let i = 0; i < 31; i++) last = await POST(forged(`5.5.5.${i}`));
    expect(last!.status).toBe(429);
  });

  it('returns a schema-valid AnalysisResult from the recorded AI response (AI_MODE=replay)', async () => {
    const res = await POST(req(body()));
    expect(res.status).toBe(200);
    const r = AnalysisResultSchema.parse(await res.json());
    expect(r.engine).toBe('replay');
    expect(r.items.find((i) => i.field === 'deliverable')?.status).toBe('confirmed');
  });

  it('reply mode analyses the reply as its own document and needs a reply doc id', async () => {
    const q = { id: 'q:size', field: 'size', itemIds: [], priority: 'P1', score: 9, text: { en: 'How many pages?', hinglish: 'Kitne pages?' }, why: 'scope', selected: true };
    const ok = await POST(req(body({ mode: 'reply', doc: 'reply-1', maskedText: 'Actually make it 8 pages.', projectType: 'website', prior: { items: [], questions: [q] } })));
    expect(ok.status).toBe(200);
    const r = AnalysisResultSchema.parse(await ok.json());
    expect(r.segments[0].id).toBe('R1-S1');
    expect(r.items.find((i) => i.field === 'size')?.valueSpan?.doc).toBe('reply-1');
    const bad = await POST(req(body({ mode: 'reply', doc: 'request' })));
    expect(bad.status).toBe(400);
    const bad2 = await POST(req(body({ mode: 'initial', doc: 'reply-1' })));
    expect(bad2.status).toBe(400);
  });

  it('forceEngine rules → rules only, no AI', async () => {
    const res = await POST(req(body({ forceEngine: 'rules' })));
    const r = AnalysisResultSchema.parse(await res.json());
    expect(r.engine).toBe('rules-only');
    expect(r.notices.join(' ')).not.toMatch(/AI is unavailable/u);
  });

  it('text with no recording in replay mode → rules-only with the AI-down notice', async () => {
    const res = await POST(req(body({ maskedText: 'Build a modern website quickly. No recording exists for this.' })));
    const r = AnalysisResultSchema.parse(await res.json());
    expect(r.engine).toBe('rules-only');
    expect(r.notices.join(' ')).toMatch(/AI is unavailable/u);
  });

  it('returns a schema-valid AnalysisResult with no-store caching', async () => {
    const res = await POST(req(body({ forceEngine: 'rules' })));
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
    expect(rl.check('10.0.0.1').ok).toBe(true);
    expect(rl.check('10.0.0.1').ok).toBe(true);
    const blocked = rl.check('10.0.0.1');
    expect(blocked).toEqual({ ok: false, retryAfterS: 1 });
    expect(rl.check('10.0.0.2').ok).toBe(true);
    t = 1000;
    expect(rl.check('10.0.0.1').ok).toBe(true);
  });

  it('never evicts live windows; when full, new clients share a bounded overflow bucket', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t, maxKeys: 3, overflowLimit: 2 });
    for (const k of ['1.0.0.1', '1.0.0.2', '1.0.0.3']) expect(rl.check(k).ok).toBe(true);
    expect(rl.check('1.0.0.1').ok).toBe(false); // still limited, not evicted
    expect(rl.check('1.0.0.4').ok).toBe(true); // overflow bucket, not a global lockout
    expect(rl.check('1.0.0.5').ok).toBe(true);
    expect(rl.check('1.0.0.6').ok).toBe(false); // overflow bucket is limited too
    t = 1000;
    expect(rl.check('1.0.0.6').ok).toBe(true); // expired windows are pruned
  });

  it('groups IPv6 addresses by /64, however they are written', () => {
    expect(limiterKey('2001:db8:1:2:aaaa::1')).toBe(limiterKey('2001:0DB8:0001:0002:bbbb:0:0:9'));
    expect(limiterKey('2001:db8::1')).toBe(limiterKey('2001:db8:0:0:ffff::2'));
    expect(limiterKey('2001:db8:1:3::1')).not.toBe(limiterKey('2001:db8:1:2::1'));
    expect(limiterKey('[2001:db8:1:2::1]:443')).toBe(limiterKey('2001:db8:1:2::1'));
    expect(limiterKey('fe80::1%eth0')).toBe(limiterKey('fe80::2'));
    expect(limiterKey('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(limiterKey('1.2.3.4:5678')).toBe('1.2.3.4');
    expect(limiterKey('not-an-ip')).toBe('invalid');
  });

  it('does not grow without bound', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 10, now: () => t, maxKeys: 100 });
    for (let i = 0; i < 1000; i++) rl.check(`10.1.${i >> 8}.${i & 255}`);
    expect(rl.size()).toBeLessThanOrEqual(100);
    t = 20;
    rl.check('10.9.9.9');
    expect(rl.size()).toBeLessThanOrEqual(100);
  });
});

describe('analyses per minute (rate limit)', () => {
  it('30 by default; E2E_ANALYZE_LIMIT raises it for the e2e server only, never on Vercel', async () => {
    const { analyzeLimit } = await import('../../src/app/api/analyze/rate-limit');
    expect(analyzeLimit({})).toBe(30);
    expect(analyzeLimit({ E2E_ANALYZE_LIMIT: '1000' })).toBe(1000);
    expect(analyzeLimit({ E2E_ANALYZE_LIMIT: '1000', VERCEL: '1' })).toBe(30);
    expect(analyzeLimit({ E2E_ANALYZE_LIMIT: 'lots' })).toBe(30);
    expect(analyzeLimit({ E2E_ANALYZE_LIMIT: '-5' })).toBe(30);
  });
});
