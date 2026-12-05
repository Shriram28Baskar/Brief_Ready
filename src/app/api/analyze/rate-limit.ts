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

export function createRateLimiter({ limit, windowMs, now = Date.now, maxKeys = 5000 }: RateLimiterOptions) {
  const windows = new Map<string, { start: number; count: number }>();

  const prune = (t: number) => {
    for (const [k, w] of windows) if (t - w.start >= windowMs) windows.delete(k);
    // Still full: drop the oldest entries (Map keeps insertion order).
    for (const k of windows.keys()) {
      if (windows.size < maxKeys) break;
      windows.delete(k);
    }
  };

  return {
    check(key: string): RateDecision {
      const t = now();
      let w = windows.get(key);
      if (!w || t - w.start >= windowMs) {
        if (!w && windows.size >= maxKeys) prune(t);
        w = { start: t, count: 0 };
        windows.delete(key);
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
