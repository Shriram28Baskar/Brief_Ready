'use client';
/**
 * "Retry with AI" (Round 3, I3.f): shown under the notices when a result used rules only for a
 * reason that may pass (free tier busy, our rate limit, timeout, server unreachable). It waits
 * out the server's retry-after; the rules-only result stays on screen meanwhile.
 */
import { useEffect, useState } from 'react';

interface Props {
  afterS: number;
  busy: boolean;
  onRetry: () => void;
}

export function RetryButton({ afterS, busy, onRetry }: Props) {
  const [left, setLeft] = useState(afterS);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const waiting = left > 0;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onRetry}
        disabled={busy || waiting}
        className="min-h-11 rounded-md border-[1.5px] border-ink px-4 font-semibold hover:bg-quote-bg disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? 'Retrying…' : 'Retry with AI'}
      </button>
      {waiting && !busy && <span className="text-[0.95rem] text-ink-muted">Available in {left} s</span>}
    </p>
  );
}
