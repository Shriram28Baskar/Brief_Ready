/**
 * Value parsers for counts, absolute dates and money (spec §6.3, Layer 2a).
 * All regexes use the `u` flag with Unicode-aware boundaries (no \b).
 */
const B = '(?<![\\p{L}\\p{M}\\p{N}])';
const A = '(?![\\p{L}\\p{M}\\p{N}])';

export interface ParsedSpan<T> { start: number; end: number; value: T }

const matchAll = <T>(re: RegExp, text: string, read: (m: RegExpMatchArray) => T | null): ParsedSpan<T>[] => {
  const out: ParsedSpan<T>[] = [];
  for (const m of text.matchAll(re)) {
    const value = read(m);
    if (value !== null) out.push({ start: m.index!, end: m.index! + m[0].length, value });
  }
  return out;
};

// ---------- counts ----------

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5,
  // Romanised Hindi as speech recognition spells it ("punch pages"); counted only before a unit word.
  panch: 5, punch: 5, chhah: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  // Devanagari (Hindi voice notes are transcribed in Devanagari, Round 3)
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
};
/** Devanagari unit words → the English unit key the checklists use. */
const DEVANAGARI_UNITS: Record<string, string> = {
  'पेज': 'page', 'पेजेस': 'page', 'पन्ने': 'page', 'पृष्ठ': 'page', 'स्क्रीन': 'screen', 'स्क्रीन्स': 'screen',
  'वीडियो': 'video', 'लोगो': 'logo', 'पोस्टर': 'poster', 'पोस्टर्स': 'poster', 'सेक्शन': 'section', 'सेक्शन्स': 'section',
  'रिविज़न': 'revision', 'रिविजन': 'revision', 'रिवीजन': 'revision', 'राउंड': 'round',
};
const COUNT_UNITS = ['pages?', 'screens?', 'videos?', 'logos?', 'posters?', 'sections?', 'revisions?', 'rounds?', ...Object.keys(DEVANAGARI_UNITS)];
const NUMERAL = `(\\d+|${Object.keys(NUMBER_WORDS).join('|')})`;
// An optional range start: "5-6 pages", "5–6 pages", "5 to 6 pages" (the whole range is one span).
const COUNT_RE = new RegExp(
  `${B}(?:${NUMERAL}\\s*(?:-|–|—|to)\\s*)?${NUMERAL}\\s*(${COUNT_UNITS.join('|')})${A}`,
  'giu',
);

/** `min` is set only for a range; `n` is then its upper end. */
export interface Count { n: number; unit: string; min?: number }

const numeral = (raw: string) => {
  const r = raw.toLowerCase();
  return /^\d+$/u.test(r) ? Number(r) : NUMBER_WORDS[r];
};

export function findCounts(text: string): ParsedSpan<Count>[] {
  return matchAll(COUNT_RE, text, (m) => {
    const unit = DEVANAGARI_UNITS[m[3]] ?? m[3].toLowerCase().replace(/s$/u, '');
    return m[1] === undefined ? { n: numeral(m[2]), unit } : { n: numeral(m[2]), min: numeral(m[1]), unit };
  });
}

export function parseCount(value: string): Count | null {
  return findCounts(value)[0]?.value ?? null;
}

// ---------- dates ----------

const MONTHS: [RegExp, number][] = [
  [/^jan(uary)?$/u, 1], [/^feb(ruary)?$/u, 2], [/^mar(ch)?$/u, 3], [/^apr(il)?$/u, 4], [/^may$/u, 5],
  [/^june?$/u, 6], [/^july?$/u, 7], [/^aug(ust)?$/u, 8], [/^sep(t|tember)?$/u, 9], [/^oct(ober)?$/u, 10],
  [/^nov(ember)?$/u, 11], [/^dec(ember)?$/u, 12],
  [/^जनवरी$/u, 1], [/^फ़?रवरी$|^फ\u093Cरवरी$/u, 2], [/^मार्च$/u, 3], [/^अप्रैल$/u, 4], [/^मई$/u, 5], [/^जून$/u, 6],
  [/^जुलाई$/u, 7], [/^अगस्त$/u, 8], [/^सितं?म?्?बर$/u, 9], [/^अक्[तट]ूबर$/u, 10], [/^नवं?म?्?बर$/u, 11], [/^दिसं?म?्?बर$/u, 12],
];
const HINDI_MONTH = 'जनवरी|फ(?:\u093C)?रवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर';
const MONTH = `(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|${HINDI_MONTH})\\.?`;
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const YEAR = '(?:,?\\s*(\\d{4}))?';
const DATE_RES: { re: RegExp; read: (m: RegExpMatchArray) => [number | null, number, number] }[] = [
  // 2026-12-20
  { re: new RegExp(`${B}(\\d{4})-(\\d{1,2})-(\\d{1,2})${A}`, 'gu'), read: (m) => [Number(m[1]), Number(m[2]), Number(m[3])] },
  // 20/12/2026, 20-12-26, 20.12.2026 (dd/mm, Indian convention)
  { re: new RegExp(`${B}(\\d{1,2})([/.-])(\\d{1,2})\\2(\\d{4}|\\d{2})${A}`, 'gu'), read: (m) => [fullYear(m[4]), Number(m[3]), Number(m[1])] },
  // 20 Dec, 20th December 2026
  { re: new RegExp(`${B}${DAY}\\s*(?:of\\s+)?${MONTH}${YEAR}${A}`, 'giu'), read: (m) => [m[3] ? Number(m[3]) : null, monthOf(m[2]), Number(m[1])] },
  // Dec 20, December 20th, 2026
  { re: new RegExp(`${B}${MONTH}\\s+${DAY}${YEAR}${A}`, 'giu'), read: (m) => [m[3] ? Number(m[3]) : null, monthOf(m[1]), Number(m[2])] },
];

function fullYear(y: string): number {
  return y.length === 2 ? 2000 + Number(y) : Number(y);
}
function monthOf(name: string): number {
  const key = name.toLowerCase().replace(/\.$/u, '');
  return MONTHS.find(([re]) => re.test(key))?.[1] ?? 0;
}
const pad = (n: number) => String(n).padStart(2, '0');
function validDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Absolute dates in text; year-less dates resolve to the next occurrence on or after `now` (UTC date). */
export function findDates(text: string, now: Date = new Date(0)): ParsedSpan<string>[] {
  const found: ParsedSpan<string>[] = [];
  for (const { re, read } of DATE_RES) {
    for (const span of matchAll(re, text, (m) => {
      const [y, mo, d] = read(m);
      if (mo === 0) return null;
      let year = y;
      if (year === null) {
        const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        year = now.getUTCFullYear();
        if (validDate(year, mo, d) && Date.UTC(year, mo - 1, d) < today) year += 1;
      }
      return validDate(year, mo, d) ? `${year}-${pad(mo)}-${pad(d)}` : null;
    })) {
      if (!found.some((f) => f.start < span.end && span.start < f.end)) found.push(span);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

export function parseDate(value: string, now: Date): string | null {
  return findDates(value, now)[0]?.value ?? null;
}

// ---------- money ----------

export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'AUD' | 'CAD';
export interface Money { amount: number; currency: Currency | null }

const AMOUNT = '(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
// हज़ार appears with a precomposed ज़ (U+095B) or, after NFC, as ज + nukta (U+093C).
const HAZAR = 'ह(?:\u095B|\u091C\u093C?)ार';
const MULT = `(k|thousand|lakhs?|lacs?|crores?|cr|${HAZAR}|लाख|करोड़|करोड\u093C|करोड)`;
// Overseas clients of Indian freelancers: €, £, AED, SGD, AUD, CAD. A bare "$" stays USD.
const CUR_BEFORE = '(₹|€|£|rs\\.?|inr|\\$|usd|eur|gbp|aed|sgd|aud|cad)';
const CUR_AFTER = '(rupees?|rs\\.?|inr|usd|dollars?|euros?|eur|gbp|pounds?|aed|dirhams?|sgd|aud|cad|\\/-|रुपये|रुपए|रुपया|रुपयों|रु\\.?)';
const CURRENCIES: [RegExp, Currency][] = [
  [/^(\$|usd|dollars?)$/u, 'USD'], [/^(€|eur|euros?)$/u, 'EUR'], [/^(£|gbp|pounds?)$/u, 'GBP'],
  [/^(aed|dirhams?)$/u, 'AED'], [/^sgd$/u, 'SGD'], [/^aud$/u, 'AUD'], [/^cad$/u, 'CAD'],
];
const MONEY_RES: { re: RegExp; read: (m: RegExpMatchArray) => Money | null }[] = [
  { re: new RegExp(`(?<![\\p{L}\\p{N}])${CUR_BEFORE}\\s*${AMOUNT}(?:\\s*${MULT}${A})?`, 'giu'), read: (m) => money(m[2], m[3], m[1]) },
  { re: new RegExp(`${B}${AMOUNT}(?:\\s*${MULT})?\\s*${CUR_AFTER}(?![\\p{L}\\p{M}\\p{N}])`, 'giu'), read: (m) => money(m[1], m[2], m[3]) },
  { re: new RegExp(`${B}${AMOUNT}\\s*${MULT}${A}`, 'giu'), read: (m) => money(m[1], m[2], null) },
];

const MULTIPLIERS: [RegExp, number][] = [
  [/^(k|thousand)$/u, 1e3], [/^lacs?|lakhs?$/u, 1e5], [/^(crores?|cr)$/u, 1e7],
  [/^ह(\u095B|\u091C\u093C?)ार$/u, 1e3], [/^लाख$/u, 1e5], [/^करोड/u, 1e7],
];

function money(amount: string, mult: string | undefined, cur: string | null | undefined): Money | null {
  let n = Number(amount.replace(/,/gu, ''));
  if (!Number.isFinite(n)) return null;
  if (mult) n *= MULTIPLIERS.find(([re]) => re.test(mult.toLowerCase()))?.[1] ?? 1;
  const c = cur?.toLowerCase();
  const currency = !c ? null : (CURRENCIES.find(([re]) => re.test(c))?.[1] ?? 'INR');
  return { amount: Math.round(n * 100) / 100, currency };
}

/** Money mentions: with a currency, or a bare amount with a k/lakh/crore multiplier (currency null). */
export function findMoney(text: string): ParsedSpan<Money>[] {
  const blocked = [...findDates(text), ...findCounts(text)];
  const found: ParsedSpan<Money>[] = [];
  for (const { re, read } of MONEY_RES) {
    for (const span of matchAll(re, text, read)) {
      const overlaps = (f: { start: number; end: number }) => f.start < span.end && span.start < f.end;
      if (!found.some(overlaps) && !blocked.some(overlaps)) found.push(span);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Parses a budget value; a value that is only a number is money without currency. */
export function parseMoney(value: string): Money | null {
  const hit = findMoney(value)[0];
  if (hit) return hit.value;
  const bare = value.trim().match(new RegExp(`^${AMOUNT}$`, 'u'));
  return bare ? money(bare[1], undefined, null) : null;
}

// ---------- creative size specs ----------

export type CreativeSpec = { kind: 'duration'; n: number; unit: 'second' | 'minute' } | { kind: 'label'; text: string };

/** Words around a spec that add no information: "vertical 9:16 aspect ratio", "MP4 format", "1080 × 1920 resolution". */
const SPEC_FILLER = new RegExp(`${B}(?:vertical|horizontal|landscape|portrait|square|resolution|aspect|ratio|format|file|px|pixels?|video|length|duration|long|size)${A}`, 'giu');
const DURATION = /^(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m)$/iu;
const DIMENSIONS = /^(\d{3,5})\s*[x×*]\s*(\d{3,5})$/iu;
const RATIO = /^(\d{1,2})\s*:\s*(\d{1,2})$/u;
const FORMAT = /^(mp4|mov|webm|gif|png|jpe?g|svg|pdf|a[0-6])$/iu;

/**
 * An explicit creative size: a duration ("30 seconds"), pixel dimensions ("1080 × 1920"), an
 * aspect ratio ("9:16") or a file format / paper size ("MP4", "A4"). Whole-value match only, so
 * "something big" stays unparsed. Each kind is its own norm, so they never replace one another.
 */
export function parseCreativeSpec(value: string): CreativeSpec | null {
  const core = value.replace(SPEC_FILLER, ' ').replace(/\s+/gu, ' ').trim();
  const d = core.match(DURATION);
  if (d) return { kind: 'duration', n: Number(d[1]), unit: /^m(in|inutes?)?$/iu.test(d[2]) ? 'minute' : 'second' };
  const px = core.match(DIMENSIONS);
  if (px) return { kind: 'label', text: `${px[1]}x${px[2]}` };
  const r = core.match(RATIO);
  if (r) return { kind: 'label', text: `${r[1]}:${r[2]}` };
  const f = core.match(FORMAT);
  return f ? { kind: 'label', text: f[1].toLowerCase() } : null;
}

// ---------- assertions ----------

/** Every digit sequence in the value must appear in the quote (spec §6.2 L2a). */
export function digitsInQuote(value: string, quote: string): boolean {
  return (value.match(/\p{N}+/gu) ?? []).every((d) => quote.includes(d));
}
