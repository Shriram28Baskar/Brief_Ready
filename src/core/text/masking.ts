/**
 * PII masking before text leaves the browser (spec §7.6).
 *
 * Order: (1) find protected spans (money, dates, counts) so their digits are never
 * mistaken for phones; (2) mask emails → [EMAIL_n], links → [LINK_n], phones → [PHONE_n]
 * outside those spans. Entries map masked offsets back to original offsets.
 * Names and company details are deliberately not masked.
 */

export type ProtectedKind = 'money' | 'date' | 'count';
export interface ProtectedSpan { start: number; end: number; kind: ProtectedKind }
export interface MaskEntry { kind: 'EMAIL' | 'LINK' | 'PHONE'; placeholder: string; origStart: number; origEnd: number; maskedStart: number; maskedEnd: number }
export interface MaskResult { masked: string; entries: MaskEntry[] }

type Range = { start: number; end: number };

// ---------- patterns (all `u`, Unicode-aware boundaries) ----------

const NB = '(?<![\\p{L}\\p{M}\\p{N}])';
const NA = '(?![\\p{L}\\p{M}\\p{N}])';

const NUM = '\\d+(?:,\\d+)*(?:\\.\\d+)?';
const SCALE = `(?:\\s*(?:lakhs?|lacs?|crores?|cr|thousand)${NA}|k${NA})`;
const CUR_PRE = `(?:₹|€|£|\\$|${NB}(?:rs\\.?|inr|usd|eur|gbp|aed|sgd|aud|cad))`;
const CUR_POST = '(?:rupees|rs\\.?|inr|usd|euros?|eur|gbp|pounds|aed|dirhams?|sgd|aud|cad)';

const MONTH =
  `(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)${NA}`;
const ORD = '(?:st|nd|rd|th)?';

/** Counts are small; capping at 3 digits stops a phone's tail ("43210 logo") reading as one. */
const NUMERAL = '(?:\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)';
const UNIT = '(?:pages?|screens?|videos?|logos?|posters?|sections?|revisions?|rounds?)';

const PROTECTED_PATTERNS: { kind: ProtectedKind; re: RegExp }[] = [
  // ₹1,50,000 · Rs. 2.5 lakh · USD 1,200.50 · $500 · ₹20k
  { kind: 'money', re: new RegExp(`${CUR_PRE}\\s*${NUM}${SCALE}?${NA}`, 'giu') },
  // 5000 rupees · 2 lakh rs (not "… Rs 25000", where Rs prefixes the next amount)
  { kind: 'money', re: new RegExp(`${NB}${NUM}${SCALE}?\\s*${CUR_POST}${NA}(?!\\s*\\d)`, 'giu') },
  // bare 20k · 1.5 lakh · 2 crore · 50 thousand
  { kind: 'money', re: new RegExp(`${NB}${NUM}${SCALE}`, 'giu') },
  // bare grouped amounts: 1,50,000 · 1,50,00,000 · 1,200,000
  { kind: 'money', re: new RegExp(`${NB}\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?${NA}`, 'gu') },
  // 20 Dec · 20th December 2026
  { kind: 'date', re: new RegExp(`${NB}\\d{1,2}${ORD}\\s*(?:of\\s+)?${MONTH}(?:,?\\s*\\d{4}${NA})?`, 'giu') },
  // Dec 20 · December 20th, 2026
  { kind: 'date', re: new RegExp(`${NB}${MONTH}\\s*\\d{1,2}${ORD}(?:,?\\s*\\d{4})?${NA}`, 'giu') },
  // 20/12/2026 · 20-12-26 (dd/mm assumed)
  { kind: 'date', re: new RegExp(`${NB}\\d{1,2}[/-]\\d{1,2}[/-](?:\\d{4}|\\d{2})${NA}`, 'gu') },
  // 2026-12-20
  { kind: 'date', re: new RegExp(`${NB}\\d{4}-\\d{1,2}-\\d{1,2}${NA}`, 'gu') },
  // 5 pages · three revisions · do logos
  { kind: 'count', re: new RegExp(`${NB}${NUMERAL}\\s*${UNIT}${NA}`, 'giu') },
];

const EMAIL_RE = /(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}(?![\p{L}\p{M}\p{N}])/gu;
const URL_RE = /(?<![\p{L}\p{M}\p{N}])(?:https?:\/\/|www\.)[^\s<>"'`[\]{}]+/giu;
const URL_TRAILING = /[.,;:!?]$/u;
/** One phone grammar for both detectors: separators are space, '-', '(' and ')'. Dots are not, so "20.12.2026" stays a date. */
const PHONE_SEP = String.raw`(?:[ -]|\s?\(|\)\s?)?`;
const INDIAN_MOBILE = String.raw`(?:\+91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}`;
const PHONE_BEFORE = String.raw`(?<![\p{L}\p{M}\p{N}+])`;
const PHONE_AFTER = String.raw`(?![\p{L}\p{M}\p{N}])`;
/** Any phone: Indian mobiles, then generic 8–15 digit runs. */
const PHONE_RE = new RegExp(String.raw`${PHONE_BEFORE}(?:${INDIAN_MOBILE}|\+?\(?\d(?:${PHONE_SEP}\d){7,14})${PHONE_AFTER}`, 'gu');
/**
 * Unambiguous phones (Indian mobiles, or '+' with a country code) are masked first and always:
 * they beat money/count spans they overlap ("+91 98765 43210 rs"); dates win only when they
 * contain the whole match.
 */
const STRONG_PHONE_RE = new RegExp(String.raw`${PHONE_BEFORE}(?:${INDIAN_MOBILE}|\+\d(?:${PHONE_SEP}\d){7,14})${PHONE_AFTER}`, 'gu');

/** Stands in for blocked characters when scanning for phones: not a digit, letter or space. */
const BLOCK_CHAR = '\u0000';

// ---------- protected spans ----------

function rawProtectedSpans(text: string): ProtectedSpan[] {
  const spans: ProtectedSpan[] = [];
  for (const { kind, re } of PROTECTED_PATTERNS) {
    for (const m of text.matchAll(re)) spans.push({ start: m.index, end: m.index + m[0].length, kind });
  }
  return spans;
}

/** Money, dates and counts, sorted and non-overlapping (earliest, then longest, wins). */
export function findProtectedSpans(text: string): ProtectedSpan[] {
  const sorted = rawProtectedSpans(text).sort((a, b) => a.start - b.start || b.end - a.end);
  const out: ProtectedSpan[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (!last || s.start >= last.end) out.push(s);
  }
  return out;
}

// ---------- masking ----------

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

function trimUrl(url: string): string {
  let u = url;
  for (;;) {
    if (URL_TRAILING.test(u)) u = u.slice(0, -1);
    else if (u.endsWith(')') && u.split('(').length < u.split(')').length) u = u.slice(0, -1);
    else return u;
  }
}

export function maskText(original: string): MaskResult {
  const strongPhones = Array.from(original.matchAll(STRONG_PHONE_RE), (m) => ({ start: m.index, end: m.index + m[0].length }));
  const protectedSpans = rawProtectedSpans(original).filter(
    (p) => !strongPhones.some((ph) => overlaps(p, ph) && !(p.kind === 'date' && p.start <= ph.start && p.end >= ph.end)),
  );
  const taken: (Range & { kind: MaskEntry['kind'] })[] = [];

  // Emails and links are unambiguous, so they win over any protected span they touch
  // (a date in a URL path, "?b=1 logo" misread as a count). Protected spans exist to
  // keep money/date/count digits from being read as phones.
  const tryTake = (kind: 'EMAIL' | 'LINK', r: Range) => {
    if (!taken.some((t) => overlaps(t, r))) taken.push({ ...r, kind });
  };
  for (const m of original.matchAll(EMAIL_RE)) tryTake('EMAIL', { start: m.index, end: m.index + m[0].length });
  for (const m of original.matchAll(URL_RE)) {
    const url = trimUrl(m[0]);
    if (/^(?:https?:\/\/|www\.)$/iu.test(url)) continue;
    tryTake('LINK', { start: m.index, end: m.index + url.length });
  }

  // Unambiguous phones are masked directly, whatever the generic scan below does.
  for (const ph of strongPhones) {
    const dateCovers = protectedSpans.some((p) => p.kind === 'date' && p.start <= ph.start && p.end >= ph.end);
    if (!dateCovers && !taken.some((t) => overlaps(t, ph))) taken.push({ ...ph, kind: 'PHONE' });
  }

  // Remaining phones are scanned on a copy with protected spans and taken ranges blanked out.
  const chars = original.split('');
  for (const r of [...protectedSpans, ...taken]) for (let i = r.start; i < r.end; i++) chars[i] = BLOCK_CHAR;
  for (const m of chars.join('').matchAll(PHONE_RE)) {
    taken.push({ start: m.index, end: m.index + m[0].length, kind: 'PHONE' });
  }

  taken.sort((a, b) => a.start - b.start);
  const counters = { EMAIL: 0, LINK: 0, PHONE: 0 };
  const entries: MaskEntry[] = [];
  let masked = '';
  let cursor = 0;
  for (const t of taken) {
    masked += original.slice(cursor, t.start);
    const placeholder = `[${t.kind}_${++counters[t.kind]}]`;
    entries.push({
      kind: t.kind,
      placeholder,
      origStart: t.start,
      origEnd: t.end,
      maskedStart: masked.length,
      maskedEnd: masked.length + placeholder.length,
    });
    masked += placeholder;
    cursor = t.end;
  }
  masked += original.slice(cursor);
  return { masked, entries };
}

// ---------- offset mapping ----------

/** Maps a masked offset to the original; inside a placeholder it snaps to the token's start or end. */
export function toOriginalOffset(entries: MaskEntry[], maskedOffset: number, edge: 'start' | 'end'): number {
  let delta = 0;
  for (const e of [...entries].sort((a, b) => a.maskedStart - b.maskedStart)) {
    if (maskedOffset < e.maskedStart) break;
    if (maskedOffset === e.maskedStart) return e.origStart;
    if (maskedOffset < e.maskedEnd) return edge === 'start' ? e.origStart : e.origEnd;
    if (maskedOffset === e.maskedEnd) return e.origEnd;
    delta = e.origEnd - e.maskedEnd;
  }
  return maskedOffset + delta;
}

export function toOriginalSpan(entries: MaskEntry[], span: { start: number; end: number }): { start: number; end: number } {
  return { start: toOriginalOffset(entries, span.start, 'start'), end: toOriginalOffset(entries, span.end, 'end') };
}
