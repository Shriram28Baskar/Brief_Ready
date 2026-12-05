/** Splits a source text into runs so overlapping value highlights render as flat `<mark>`s. */
export interface MarkSpan { id: string; start: number; end: number }
export interface Run { start: number; end: number; ids: string[]; inQuote: boolean }

export function buildRuns(length: number, marks: readonly MarkSpan[], quote?: { start: number; end: number } | null): Run[] {
  const clamp = (n: number) => Math.max(0, Math.min(length, n));
  const valid = marks
    .map((m) => ({ ...m, start: clamp(m.start), end: clamp(m.end) }))
    .filter((m) => m.end > m.start);
  const q = quote ? { start: clamp(quote.start), end: clamp(quote.end) } : null;

  const cuts = new Set([0, length]);
  for (const m of valid) cuts.add(m.start).add(m.end);
  if (q) cuts.add(q.start).add(q.end);
  const points = [...cuts].sort((a, b) => a - b);

  const runs: Run[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) continue;
    const ids = valid.filter((m) => m.start <= start && m.end >= end).map((m) => m.id);
    const inQuote = !!q && q.start <= start && q.end >= end && q.end > q.start;
    const prev = runs.at(-1);
    if (prev && prev.inQuote === inQuote && prev.ids.join('\u0000') === ids.join('\u0000')) prev.end = end;
    else runs.push({ start, end, ids, inQuote });
  }
  return runs;
}
