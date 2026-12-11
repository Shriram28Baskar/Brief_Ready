/**
 * Did the client agree to the scope? (Round 3, I1.b) Rules only; the AI is never asked.
 *
 * Deliberately conservative: a false "agreed" contradicts the product's core promise, a missed one
 * costs a click ("Mark as agreed"). Agreement is read only from the client's own segments, and only
 * when every one of them is short and free of questions, negations, hedges, conditions, "but",
 * and add/change words. Whether the reply also asks for anything new is checked separately by the
 * merge (a reply that changes the ledger is never an agreement).
 */
import { phraseSource, WORD_CHAR } from '../lexicon';
import type { Segment } from '../types';

/** Plain affirmations, English and Hinglish (romanised). */
export const AFFIRMATIONS = [
  'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'okk', 'okie', 'confirmed', 'agreed', 'approved', 'sounds good', 'looks good',
  'all good', 'go ahead', 'perfect', 'done', 'haan', 'han', 'ha', 'ji haan', 'theek hai', 'thik hai', 'thik h',
  'chalega', 'sahi hai', 'bilkul',
] as const;
const AFFIRM_SYMBOLS = ['👍', '✅', '👌', '🙏'] as const;

/** Any of these in a client segment means "not a plain yes" (negation, hedge, condition, change). */
export const AGREEMENT_BLOCKERS = [
  // contrast and exceptions
  'but', 'however', 'though', 'except', 'lekin', 'par', 'magar', 'bas',
  // negation
  'no', 'not', 'nope', "don't", 'dont', 'never', 'nahi', 'nahin', 'mat', 'na',
  // hedges and later
  'maybe', 'perhaps', 'probably', 'might', 'shayad', 'think', 'thinking', 'check', 'confirm', 'discuss', 'let me', 'later',
  'tomorrow', 'wait', 'hold', 'soch', 'sochke', 'sochte', 'dekhte', 'dekhenge', 'batata', 'batati', 'bataunga', 'bataungi', 'kal', 'baad',
  // conditions
  'if', 'unless', 'agar', 'provided',
  // changes and additions
  'actually', 'instead', 'change', 'add', 'also', 'plus', 'extra', 'more', 'another', 'remove', 'without', 'skip', 'replace',
  'update', 'aur', 'bhi', 'badal', 'hata',
] as const;

/** A plain "yes" is short; a long message is a reply to read, not a sign-off. */
export const MAX_AGREEMENT_WORDS = 20;

const BEFORE = `(?<!${WORD_CHAR})`;
const AFTER = `(?!${WORD_CHAR})`;
const wordsRe = (terms: readonly string[]) =>
  new RegExp(`${BEFORE}(?:${[...terms].sort((a, b) => b.length - a.length).map(phraseSource).join('|')})${AFTER}`, 'iu');
const AFFIRM_RE = wordsRe(AFFIRMATIONS);
const BLOCK_RE = wordsRe(AGREEMENT_BLOCKERS);
const SYMBOL_RE = new RegExp(AFFIRM_SYMBOLS.join('|'), 'u');
const WORD_RE = /[\p{L}\p{N}]+/gu;

const affirms = (t: string) => AFFIRM_RE.test(t) || SYMBOL_RE.test(t);
// Curly apostrophes count as straight ones for "don't".
const blocked = (t: string) => t.includes('?') || BLOCK_RE.test(t.replace(/[’‘]/gu, "'"));

export type AgreementCheck = { kind: 'agreed'; segment: Segment } | { kind: 'unsure' } | { kind: 'none' };

export function detectAgreement(segments: readonly Segment[], clientSpeaker: string): AgreementCheck {
  const client = segments.filter((s) => s.speaker === clientSpeaker);
  const yes = client.find((s) => affirms(s.text));
  if (!yes) return { kind: 'none' };
  const words = client.reduce((n, s) => n + (s.text.match(WORD_RE)?.length ?? 0), 0);
  if (words > MAX_AGREEMENT_WORDS || client.some((s) => blocked(s.text))) return { kind: 'unsure' };
  return { kind: 'agreed', segment: yes };
}
