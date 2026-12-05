/**
 * Best-effort in-memory fixed-window rate limit per client IP (spec §7.2).
 * Approximate on serverless: each function instance keeps its own counts.
 */
export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
  /** Cap on tracked keys so memory stays bounded. */
  maxKeys?: number;
}

export type RateDecision = { ok: true } | { ok: false; retryAfterS: number };

/** IPv6 clients usually control a whole /64, so they are limited per /64. */
export function limiterKey(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head] = ip.toLowerCase().split('::');
  const groups = head.split(':').filter(Boolean);
  if (groups.length >= 4) return `${groups.slice(0, 4).join(':')}::/64`;
  // "2001:db8::1" — the /64 prefix ends inside the zero run.
  return `${[...groups, '0', '0', '0', '0'].slice(0, 4).join(':')}::/64`;
}

export function createRateLimiter({ limit, windowMs, now = Date.now, maxKeys = 5000 }: RateLimiterOptions) {
  const windows = new Map<string, { start: number; count: number }>();

  const pruneExpired = (t: number) => {
    for (const [k, w] of windows) if (t - w.start >= windowMs) windows.delete(k);
  };

  return {
    check(ip: string): RateDecision {
      const key = limiterKey(ip);
      const t = now();
      let w = windows.get(key);
      if (!w || t - w.start >= windowMs) {
        if (!w && windows.size >= maxKeys) {
          pruneExpired(t);
          // Full of live windows: refuse new keys rather than evict someone's active limit.
          if (windows.size >= maxKeys) return { ok: false, retryAfterS: Math.max(1, Math.ceil(windowMs / 1000)) };
        }
        w = { start: t, count: 0 };
        windows.set(key, w);
      }
      w.count += 1;
      if (w.count > limit) return { ok: false, retryAfterS: Math.max(1, Math.ceil((w.start + windowMs - t) / 1000)) };
      return { ok: true };
    },
    size: () => windows.size,
    reset: () => windows.clear(),
  };
}

/** Shared limiter for POST /api/analyze: 30 analyses per minute per IP. */
export const analyzeLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

export function __resetLimiterForTests(): void {
  analyzeLimiter.reset();
}
