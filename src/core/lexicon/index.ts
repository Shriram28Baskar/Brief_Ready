/**
 * Lexicon matching with Unicode-aware boundaries (spec §0.1 #9).
 * \p{M} is part of the boundary class because Devanagari vowel signs are combining marks.
 */
import { DEICTICS, LEXICON } from './terms';
import type { LexiconEntry, LexiconHit } from './types';

export { DEICTICS, LEXICON, NEGATIONS, SUPERSEDE_MARKERS } from './terms';
export type { LexiconCategory, LexiconEntry, LexiconHit } from './types';
export { CATEGORY_FIELDS } from './types';

export const WORD_CHAR = '[\\p{L}\\p{M}\\p{N}]';
const BEFORE = `(?<!${WORD_CHAR})`;
const AFTER = `(?!${WORD_CHAR})`;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regex source for one phrase: spaces → any whitespace run, '-' → '-' or whitespace. */
export function phraseSource(term: string): string {
  return term
    .trim()
    .split(/\s+/u)
    .map((word) => word.split('-').map(escapeRe).join('[-\\s]?'))
    .join('\\s+');
}

/** Phrase key used to map a match back to its term. */
const keyOf = (s: string) => s.toLowerCase().replace(/[-\s]+/gu, ' ').trim();

export interface TermMatcher { re: RegExp; byKey: Map<string, string> }

function compile(terms: readonly string[]): TermMatcher {
  const sorted = [...terms].sort((a, b) => b.length - a.length);
  const re = new RegExp(`${BEFORE}(?:${sorted.map(phraseSource).join('|')})${AFTER}`, 'giu');
  return { re, byKey: new Map(terms.map((t) => [keyOf(t), t])) };
}

function scan(matcher: TermMatcher, text: string, from: number, to: number) {
  const out: { term: string; start: number; end: number }[] = [];
  const slice = text.slice(from, to);
  for (const m of slice.matchAll(matcher.re)) {
    const term = matcher.byKey.get(keyOf(m[0]));
    if (term !== undefined) out.push({ term, start: from + m.index, end: from + m.index + m[0].length });
  }
  return out;
}

// Reference words ("it", "this") occur in almost every sentence; they matter only when they
// are the whole value, which isBareReference() checks. They are not scanned as hits.
const SCANNED = LEXICON.filter((e) => e.category !== 'reference');
const lexiconMatcher = compile(SCANNED.map((e) => e.term));
const entryByTerm = new Map(SCANNED.map((e) => [e.term, e] as [string, LexiconEntry]));

/** All non-overlapping lexicon hits in text[from, to), longest phrase first at each position (references excluded). */
export function findLexiconHits(text: string, from = 0, to = text.length): LexiconHit[] {
  return scan(lexiconMatcher, text, from, to).map((h) => ({ entry: entryByTerm.get(h.term)!, start: h.start, end: h.end }));
}

const matcherCache = new WeakMap<readonly string[], TermMatcher>();

/** Boundary-aware hits for an arbitrary term list (negations, supersede markers…). */
export function findTermHits(text: string, terms: readonly string[], from = 0, to = text.length) {
  let matcher = matcherCache.get(terms);
  if (!matcher) {
    matcher = compile(terms);
    matcherCache.set(terms, matcher);
  }
  return scan(matcher, text, from, to);
}

const deicticKeys = new Set(DEICTICS.map(keyOf));

/** True when the whole value is only a pointer ("this", "the PDF", "wahi"). */
export function isBareReference(value: string): boolean {
  const key = keyOf(value.replace(/[\p{P}\p{S}]+/gu, ' '));
  return key.length > 0 && deicticKeys.has(key);
}
