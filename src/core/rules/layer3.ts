/**
 * Layer 3 — context checks (spec §6.2): vague terms (field-gated), hedges, negation,
 * unresolved references and conflicts on single-valued fields.
 */
import { findLexiconHits, findTermHits, isBareReference, NEGATIONS, SUPERSEDE_MARKERS } from '../lexicon';
import { tokenize, tokensBetween } from '../text/tokens';
import { SINGLE_VALUED, type FieldKey, type Norm } from '../types';
import type { Found } from './candidate';
import { flag, type Flag } from './flags';

const NEAR = 3;
/** Hindi/Hinglish negations follow the word they negate ("logo nahi chahiye"). */
const POSTPOSITIVE = new Set(['nahi', 'nahin', 'mat', 'नहीं']);
const POST_NEAR = 2;
/** A comma, semicolon or dash ends the clause a hedge or vague word can reach. */
const CLAUSE_BREAK = /[,;—–]/u;
/** "no more than 5", "not only", "no problem" are not negations of the value. */
const NOT_A_NEGATION_AFTER = /^\s+(more|less|later|earlier|fewer|than|only|just|problem|issue|worries|sure)(?![\p{L}\p{M}\p{N}])/iu;

export interface ContextResult {
  flags: Flag[];
  polarity: 'required' | 'excluded';
  /** Lexicon hits that flagged this value (so they don't also become their own items). */
  consumed: Found[];
}

const overlaps = (a: Found, b: Found) => a.start < b.end && b.start < a.end;

export function contextChecks(field: FieldKey, valueSpan: Found, quoteSpan: Found, docText: string): ContextResult {
  const tokens = tokenize(docText.slice(0, quoteSpan.end)).filter((t) => t.start >= quoteSpan.start);
  // A hedge or vague word belongs to its own clause: "android first, ios later maybe" hedges ios, not android.
  const sameClause = (h: Found) => !CLAUSE_BREAK.test(docText.slice(Math.min(h.end, valueSpan.end), Math.max(h.start, valueSpan.start)));
  const near = (h: Found, limit = NEAR) => overlaps(h, valueSpan) || (tokensBetween(tokens, h, valueSpan) <= limit && sameClause(h));
  const flags: Flag[] = [];
  const consumed: Found[] = [];

  const hits = findLexiconHits(docText, quoteSpan.start, quoteSpan.end);
  for (const h of hits) {
    const { category, fieldsAffected } = h.entry;
    const term = docText.slice(h.start, h.end); // the client's words and casing ("ASAP"), not the lexicon key
    if (category === 'hedge') {
      if (near(h)) flags.push(flag('hedged', `hedge:${term}`));
    } else if (fieldsAffected.includes(field) && near(h)) {
      flags.push(category === 'relative_time' ? flag('relative_date', `relative:${term}`) : flag('vague_term', `vague:${term}`));
      consumed.push({ start: h.start, end: h.end });
    }
  }

  const value = docText.slice(valueSpan.start, valueSpan.end);
  if (isBareReference(value)) flags.push(flag('unresolved_reference', `reference:${value.trim()}`));

  const hedges = hits.filter((h) => h.entry.category === 'hedge');
  const negated = findTermHits(docText, NEGATIONS, quoteSpan.start, quoteSpan.end).some((n) => {
    if (hedges.some((h) => overlaps(h, n)) || NOT_A_NEGATION_AFTER.test(docText.slice(n.end))) return false;
    if (n.end <= valueSpan.start) return tokensBetween(tokens, n, valueSpan) <= NEAR;
    if (n.start >= valueSpan.end && POSTPOSITIVE.has(n.term)) return tokensBetween(tokens, valueSpan, n) <= POST_NEAR;
    return false;
  });

  return { flags, polarity: negated ? 'excluded' : 'required', consumed };
}

// ---------- conflicts ----------

export interface ConflictInput {
  field: FieldKey;
  norm: Norm | null;
  polarity: 'required' | 'excluded';
  valueSpan: Found;
  quoteSpan: Found;
}

export interface ConflictResult<T> {
  keep: T[];
  superseded: { winner: T; loser: T }[];
  conflicts: Set<T>;
}

/** Comparable group: conflicts are only between like values (per unit for counts). Text norms never conflict. */
function groupKey(it: ConflictInput): string | null {
  if (!SINGLE_VALUED.includes(it.field) || it.polarity !== 'required' || !it.norm) return null;
  switch (it.norm.kind) {
    case 'count': return `${it.field}|count|${it.norm.unit}`;
    case 'date': return `${it.field}|date`;
    case 'money': return `${it.field}|money`;
    case 'text': return null;
  }
}

function sameValue(a: Norm, b: Norm): boolean | 'compatible' {
  if (a.kind === 'count' && b.kind === 'count') return a.n === b.n;
  if (a.kind === 'date' && b.kind === 'date') return a.iso === b.iso;
  if (a.kind === 'money' && b.kind === 'money') {
    if (a.amount !== b.amount) return false;
    if (a.currency === b.currency) return true;
    // "20k" and "₹20,000": keep both, no conflict. Two named currencies ("₹2,500" vs "€2,500") differ.
    return a.currency === null || b.currency === null ? 'compatible' : false;
  }
  return false;
}

/**
 * How a newer value relates to an older one on the same single-valued field: `same` (equal or
 * compatible, "20k" ~ "₹20,000"), `different` (a real conflict), or `unrelated` ("5 pages" vs
 * "3 videos", or free text, which is never compared).
 */
export function compareNorms(a: Norm, b: Norm): 'same' | 'different' | 'unrelated' {
  if (a.kind === 'text' && b.kind === 'text') return a.text.trim().toLowerCase() === b.text.trim().toLowerCase() ? 'same' : 'unrelated';
  if (a.kind !== b.kind || a.kind === 'text') return 'unrelated';
  if (a.kind === 'count' && b.kind === 'count' && a.unit.replace(/s$/u, '') !== b.unit.replace(/s$/u, '')) return 'unrelated';
  return sameValue(a, b) === false ? 'different' : 'same';
}

/** A supersede marker ("actually", "make it", "ab") in `text` before offset `before`. */
export function hasSupersedeMarker(text: string, before: number): boolean {
  return findTermHits(text, SUPERSEDE_MARKERS, 0, before).length > 0;
}

/**
 * Single-valued fields: equal values are de-duplicated; a newer value preceded by a
 * supersede marker ("actually", "make it", "ab") replaces the older; otherwise both conflict.
 */
export function resolveConflicts<T extends ConflictInput>(items: readonly T[], docText: string): ConflictResult<T> {
  const ordered = [...items].sort((a, b) => a.valueSpan.start - b.valueSpan.start);
  const kept: T[] = [];
  const losers = new Set<T>();
  const superseded: { winner: T; loser: T }[] = [];
  const conflicts = new Set<T>();

  for (const it of ordered) {
    const key = groupKey(it);
    if (key === null) {
      kept.push(it);
      continue;
    }
    const earlier = kept.filter((k) => !losers.has(k) && groupKey(k) === key);
    if (earlier.some((k) => sameValue(k.norm!, it.norm!) === true)) continue; // duplicate
    const different = earlier.filter((k) => sameValue(k.norm!, it.norm!) === false);
    if (different.length > 0) {
      const marked = findTermHits(docText, SUPERSEDE_MARKERS, it.quoteSpan.start, it.valueSpan.start).length > 0;
      for (const k of different) {
        if (marked) {
          losers.add(k);
          conflicts.delete(k);
          superseded.push({ winner: it, loser: k });
        } else {
          conflicts.add(k);
          conflicts.add(it);
        }
      }
    }
    kept.push(it);
  }

  const keepSet = new Set(kept.filter((k) => !losers.has(k)));
  return { keep: items.filter((i) => keepSet.has(i)), superseded, conflicts };
}
