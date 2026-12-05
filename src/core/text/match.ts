/**
 * Layer 1 source anchoring (spec §6.2): locate a quote and a value in the source.
 *
 * Matching runs on normalised text (see normalize.ts); every result is in ORIGINAL
 * offsets, so callers slice the displayed quote/value from the source, never from
 * AI output.
 */
import { normalizeForMatch } from './normalize';
import type { NormalizedText } from './normalize';

/** A half-open [start, end) span in original offsets. */
export interface Found {
  start: number;
  end: number;
}

const WORD_CHAR_AT_END = /[\p{L}\p{M}\p{N}]$/u;
const WORD_CHAR_AT_START = /^[\p{L}\p{M}\p{N}]/u;

/** Punctuation, quote marks, ellipsis and whitespace trimmed from a quote during repair. */
const EDGE_JUNK = /^[\s.…,;:!?"'‘’“”\-–—()]+|[\s.…,;:!?"'‘’“”\-–—()]+$/gu;

/** Normalised, trimmed needle text. */
const normNeedle = (needle: string): string => normalizeForMatch(needle.trim()).text.trim();

/**
 * First occurrence of `needle` (already normalised) in `hay` whose original span lies
 * inside [from, to) and passes `accept`.
 */
function scan(
  hay: NormalizedText,
  needle: string,
  from: number,
  to: number,
  accept: (found: Found) => boolean = () => true,
): Found | null {
  if (needle.length === 0) return null;
  let i = hay.text.indexOf(needle);
  while (i !== -1) {
    const start = hay.starts[i] as number;
    const end = hay.ends[i + needle.length - 1] as number;
    if (start >= from && end <= to) {
      const found = { start, end };
      if (accept(found)) return found;
    }
    i = hay.text.indexOf(needle, i + 1);
  }
  return null;
}

/** Find `needle` inside original range [from, to) of `haystack`; returns original offsets. */
export function findNormalized(
  haystack: string,
  needle: string,
  from = 0,
  to = haystack.length,
): Found | null {
  return scan(normalizeForMatch(haystack), normNeedle(needle), from, to);
}

/**
 * Find a quote (optionally only within a span). If it only matches after trimming
 * leading/trailing punctuation or ellipsis, the result is marked `repaired`.
 */
export function findQuote(
  haystack: string,
  quote: string,
  within?: Found,
): (Found & { repaired: boolean }) | null {
  const from = within?.start ?? 0;
  const to = within?.end ?? haystack.length;

  const exact = findNormalized(haystack, quote, from, to);
  if (exact) return { ...exact, repaired: false };

  const stripped = quote.replace(EDGE_JUNK, '');
  if (stripped.length === 0) return null;
  const repaired = findNormalized(haystack, stripped, from, to);
  return repaired ? { ...repaired, repaired: true } : null;
}

/** First occurrence of `needle` within the span that does not sit inside a longer word. */
function findWord(haystack: string, hay: NormalizedText, raw: string, within: Found): Found | null {
  const needle = normNeedle(raw);
  if (needle.length === 0) return null;
  // A value that starts/ends with a non-word char (e.g. '₹') skips that side's check.
  const checkBefore = WORD_CHAR_AT_START.test(needle);
  const checkAfter = WORD_CHAR_AT_END.test(needle);

  return scan(hay, needle, within.start, within.end, ({ start, end }) => {
    if (checkBefore && WORD_CHAR_AT_END.test(haystack.slice(Math.max(0, start - 2), start))) {
      return false;
    }
    if (checkAfter && WORD_CHAR_AT_START.test(haystack.slice(end, end + 2))) return false;
    return true;
  });
}

/**
 * Locate `value` inside `within`: the hint if its text equals the value, else the first
 * whole-word occurrence, else the first whole-word synonym.
 */
export function findValue(
  haystack: string,
  value: string,
  within: Found,
  synonyms: readonly string[] = [],
  hint?: Found,
): Found | null {
  const needle = normNeedle(value);
  if (needle.length === 0) return null;

  if (
    hint &&
    hint.start >= within.start &&
    hint.end <= within.end &&
    normNeedle(haystack.slice(hint.start, hint.end)) === needle
  ) {
    return { start: hint.start, end: hint.end };
  }

  const hay = normalizeForMatch(haystack);
  for (const candidate of [value, ...synonyms]) {
    const found = findWord(haystack, hay, candidate, within);
    if (found) return found;
  }
  return null;
}
