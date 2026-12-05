/**
 * Unicode-aware tokenizer used for proximity rules (Layer 3: "within 3 tokens").
 * A token is a run of letters/marks/numbers (allowing inner ' , . - between them,
 * so "1,50,000", "v2.5", "don't" stay whole) or a single currency symbol.
 */
export interface TokenSpan { start: number; end: number }

const TOKEN_RE = /[\p{L}\p{M}\p{N}]+(?:['’.,-][\p{L}\p{M}\p{N}]+)*|\p{Sc}/gu;

export function tokenize(text: string): TokenSpan[] {
  return Array.from(text.matchAll(TOKEN_RE), (m) => ({ start: m.index, end: m.index + m[0].length }));
}

/** Number of tokens lying strictly between two non-overlapping spans (order-independent). */
export function tokensBetween(tokens: readonly TokenSpan[], a: TokenSpan, b: TokenSpan): number {
  const [first, second] = a.start <= b.start ? [a, b] : [b, a];
  if (first.end > second.start) return 0; // overlapping spans
  return tokens.filter((t) => t.start >= first.end && t.end <= second.start).length;
}
