/**
 * Best-effort in-memory fixed-window rate limit per client IP (spec §7.2).
 * Approximate on serverless: each function instance keeps its own counts, and there is
 * deliberately no shared store (no database / extra services, spec §8).
 */
import { isIP } from 'node:net';

export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
  /** Cap on tracked keys so memory stays bounded. */
  maxKeys?: number;
  /** When the table is full of live windows, new clients share one bucket with this limit. */
  overflowLimit?: number;
}

export type RateDecision = { ok: true } | { ok: false; retryAfterS: number };

/** Expands a valid IPv6 address (no zone, no brackets) to 8 numeric groups. */
function expandIPv6(ip: string): number[] {
  let s = ip.toLowerCase();
  const v4Tail = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(s);
  if (v4Tail) {
    const [a, b, c, d] = v4Tail.slice(1).map(Number);
    s = `${s.slice(0, v4Tail.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, tail] = s.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined && tail !== '' ? tail.split(':') : [];
  const zeros = tail === undefined ? [] : Array(8 - h.length - t.length).fill('0');
  return [...h, ...zeros, ...t].map((g) => parseInt(g, 16));
}

/**
 * Canonical limiter key: IPv4 as is; IPv4-mapped IPv6 as IPv4; other IPv6 per /64
 * (one client usually controls a whole /64). Ports, brackets and zone ids are ignored.
 */
export function limiterKey(raw: string): string {
  let s = raw.trim();
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/u.exec(s);
  if (bracketed) s = bracketed[1];
  else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/u.test(s)) s = s.slice(0, s.lastIndexOf(':'));
  s = s.replace(/%.*$/u, '');

  const version = isIP(s);
  if (version === 4) return s;
  if (version !== 6) return 'invalid';
  const g = expandIPv6(s);
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    return [g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff].join('.');
  }
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

export function createRateLimiter({ limit, windowMs, now = Date.now, maxKeys = 5000, overflowLimit = limit * 10 }: RateLimiterOptions) {
  type Window = { start: number; count: number };
  const windows = new Map<string, Window>();
  let overflow: Window = { start: -Infinity, count: 0 };

  const pruneExpired = (t: number) => {
    for (const [k, w] of windows) if (t - w.start >= windowMs) windows.delete(k);
  };

  const hit = (w: Window, max: number, t: number): RateDecision => {
    w.count += 1;
    if (w.count > max) return { ok: false, retryAfterS: Math.max(1, Math.ceil((w.start + windowMs - t) / 1000)) };
    return { ok: true };
  };

  return {
    check(ip: string): RateDecision {
      const key = limiterKey(ip);
      const t = now();
      let w = windows.get(key);
      if (!w || t - w.start >= windowMs) {
        if (!w && windows.size >= maxKeys) {
          pruneExpired(t);
          // Still full of live windows: never evict an active limit, and never lock everyone
          // out; new clients share one bounded overflow bucket until windows expire.
          if (windows.size >= maxKeys) {
            if (t - overflow.start >= windowMs) overflow = { start: t, count: 0 };
            return hit(overflow, overflowLimit, t);
          }
        }
        w = { start: t, count: 0 };
        windows.set(key, w);
      }
      return hit(w, limit, t);
    },
    size: () => windows.size,
    reset: () => {
      windows.clear();
      overflow = { start: -Infinity, count: 0 };
    },
  };
}

/**
 * Analyses per minute per IP: 30. The e2e suite runs every test from one IP against a local
 * server, so it may raise this with E2E_ANALYZE_LIMIT; that is ignored on Vercel.
 */
export function analyzeLimit(env: Readonly<Record<string, string | undefined>>): number {
  const raised = Number(env.E2E_ANALYZE_LIMIT);
  return !env.VERCEL && Number.isInteger(raised) && raised > 0 ? raised : 30;
}

/** Shared limiter for POST /api/analyze. */
export const analyzeLimiter = createRateLimiter({ limit: analyzeLimit(process.env), windowMs: 60_000 });

export function __resetLimiterForTests(): void {
  analyzeLimiter.reset();
}
