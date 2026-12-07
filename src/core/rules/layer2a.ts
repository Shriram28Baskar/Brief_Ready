/**
 * Layer 2a — type check (spec §6.2). Parses a value into `norm` and flags values
 * that cannot be pinned down. Vague/hedge flags come from Layer 3.
 */
import { findLexiconHits } from '../lexicon';
import type { FieldKey, Norm } from '../types';
import { flag, type Flag } from './flags';
import { parseCount, parseCreativeSpec, parseDate, parseMoney } from './parsers';

export interface TypeCheckResult { norm: Norm | null; flags: Flag[] }

const RELATIVE_DURATION = /(?<![\p{L}\p{M}\p{N}])(?:in|within|after)?\s*(?:\d+|a|one|two|few)\s+(?:days?|weeks?|months?|din|hafte?)(?![\p{L}\p{M}\p{N}])/iu;

export function textNorm(value: string): Norm {
  return {
    kind: 'text',
    text: value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, ''),
  };
}

export function isRelativeDate(value: string): boolean {
  return findLexiconHits(value).some((h) => h.entry.category === 'relative_time') || RELATIVE_DURATION.test(value);
}

/**
 * "5-6 pages" is not a count: it is hedged (Unclear), and its norm is text so it is never
 * compared as a number in conflict checks or de-duplicated against "6 pages".
 */
const rangeResult = (value: string): TypeCheckResult => ({ norm: textNorm(value), flags: [flag('hedged', `range:${value.trim()}`)] });

export function typeCheck(field: FieldKey, value: string, now: Date): TypeCheckResult {
  switch (field) {
    case 'deadline': {
      const iso = parseDate(value, now);
      if (iso) return { norm: { kind: 'date', iso }, flags: [] };
      if (isRelativeDate(value)) return { norm: null, flags: [flag('relative_date', `relative:${value.trim()}`)] };
      return { norm: null, flags: [flag('unparsed_value', 'unparsed:deadline')] };
    }
    case 'budget': {
      const m = parseMoney(value);
      if (!m) return { norm: null, flags: [flag('unparsed_value', 'unparsed:budget')] };
      const norm: Norm = { kind: 'money', amount: m.amount, currency: m.currency };
      return { norm, flags: m.currency ? [] : [flag('missing_unit', 'missing_unit:currency')] };
    }
    case 'size': {
      const c = parseCount(value);
      if (c?.min !== undefined) return rangeResult(value);
      if (c) return { norm: { kind: 'count', n: c.n, unit: c.unit }, flags: [] };
      const spec = parseCreativeSpec(value);
      if (spec) return { norm: spec.kind === 'duration' ? { kind: 'count', n: spec.n, unit: spec.unit } : { kind: 'text', text: spec.text }, flags: [] };
      return { norm: null, flags: [flag('unparsed_value', 'unparsed:size')] };
    }
    case 'revisions': {
      const c = parseCount(value);
      if (c?.min !== undefined) return rangeResult(value);
      return { norm: c ? { kind: 'count', n: c.n, unit: c.unit } : textNorm(value), flags: [] };
    }
    default:
      return { norm: textNorm(value), flags: [] };
  }
}
