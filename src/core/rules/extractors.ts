/**
 * High-precision rule extractors (spec §6.3). They always run, on every segment and every
 * speaker; Layer 1 later rejects anything not said by the client.
 */
import { findLexiconHits, findTermHits } from '../lexicon';
import { tokenize } from '../text/tokens';
import type { FieldKey, Segment } from '../types';
import type { Candidate } from './candidate';
import { DELIVERABLE_TERMS } from './deliverables';
import { findCounts, findDates, findMoney } from './parsers';

interface LocalHit { field: FieldKey; start: number; end: number; lexicon?: boolean }

const DELIVERABLE_WORDS = DELIVERABLE_TERMS.map(([t]) => t);
const PROVIDE_VERB = /^(provide|send|share|give|giving|sending|providing|dunga|dungi|denge|bhej|bhejunga|bhejenge)$/iu;
const NOT_A_DELIVERABLE_AFTER = /^\s+(store|stores)(?![\p{L}\p{M}\p{N}])/iu; // "app store", "play store"

function deliverables(text: string): LocalHit[] {
  const tokens = tokenize(text);
  const provided = responsibilities(text);
  return findTermHits(text, DELIVERABLE_WORDS)
    .filter((h) => {
      if (NOT_A_DELIVERABLE_AFTER.test(text.slice(h.end))) return false;
      // Inside "I will provide the text, images and logo": the client supplies it, nobody asked for it.
      if (provided.some((p) => p.start < h.end && h.start < p.end)) return false;
      const before = tokens.filter((t) => t.end <= h.start);
      if (before.slice(-3).some((t) => PROVIDE_VERB.test(text.slice(t.start, t.end)))) return false;
      const verb = before.filter((t) => PROVIDE_VERB.test(text.slice(t.start, t.end))).at(-1);
      return !(verb && LIST_GAP.test(text.slice(verb.end, h.start)));
    })
    .map((h) => ({ field: 'deliverable', start: h.start, end: h.end }));
}

function counts(text: string): LocalHit[] {
  return findCounts(text).map((c) => ({
    field: c.value.unit === 'revision' || c.value.unit === 'round' ? 'revisions' : 'size',
    start: c.start,
    end: c.end,
  }));
}

const dates = (now: Date) => (text: string): LocalHit[] =>
  findDates(text, now).map((d) => ({ field: 'deadline', start: d.start, end: d.end }));

const BARE_BUDGET = /(?<![\p{L}\p{M}\p{N}])budget\s*(?:is|of|=|:|-|hai|around|approx\.?|approximately|about)?\s*(?:is\s+)?(\d[\d,]*(?:\.\d+)?)(?![\p{L}\p{M}\p{N}])/giu;

function money(text: string): LocalHit[] {
  const hits: LocalHit[] = findMoney(text).map((m) => ({ field: 'budget', start: m.start, end: m.end }));
  for (const m of text.matchAll(BARE_BUDGET)) {
    const start = m.index + m[0].length - m[1].length;
    const end = start + m[1].length;
    if (!hits.some((h) => h.start < end && start < h.end)) hits.push({ field: 'budget', start, end });
  }
  return hits.sort((a, b) => a.start - b.start);
}

const TECH = ['WordPress', 'Shopify', 'Wix', 'Webflow', 'React', 'React Native', 'Next.js', 'Flutter', 'Azure', 'AWS',
  'GCP', 'Firebase', 'Power BI', 'Tableau', 'Excel', 'Figma'];
const PLATFORMS = ['Android', 'iOS', 'Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'एंड्रॉइड', 'एंड्रॉयड', 'आईओएस', 'इंस्टाग्राम', 'यूट्यूब', 'फेसबुक'];
const PLATFORM_SET = new Set(PLATFORMS.map((p) => p.toLowerCase()));

function platforms(text: string): LocalHit[] {
  return findTermHits(text, [...TECH, ...PLATFORMS]).map((h) => ({
    field: PLATFORM_SET.has(h.term.toLowerCase()) ? 'platform' : 'technical_setup',
    start: h.start,
    end: h.end,
  }));
}

const W = '(?<![\\p{L}\\p{M}\\p{N}])';
const CONTENT_HI = '(?:कंटेंट|कॉन्टेंट|टेक्स्ट|फोटो|फ़ोटो|फ\u093Cोटो|तस्वीरें|इमेज|इमेजेस|लोगो|वीडियो|जानकारी)';
const GIVE_HI = 'देंगे|दूंगा|दूँगा|दूंगी|दूँगी|दे देंगे|दे दूंगा|भेजेंगे|भेजूंगा|भेजूँगा|भेज देंगे|भेज दूंगा';
const CONTENT = '(?:content|text|copy|images?|photos?|pictures?|logo|videos?|footage|assets|details)';
const DETERMINER = '(?:the|all|our|my)\\s+';
const NOT_A_MODIFIER = '(?:on|for|to|of|about|with|by|in|at|from|a|an|no|not|and|or|the|all|our|my|your|you|some|any)';
// Up to two plain words before the content noun: "the product images", "our brand logo", "website copy".
const MODIFIER = `(?!${NOT_A_MODIFIER}(?![\\p{L}\\p{M}\\p{N}]))\\p{L}+\\s+`;
/** One content noun with its determiner and modifiers, then any further ", images and logo" in the same list. */
const CONTENT_ITEM = `(?:${DETERMINER}){0,2}(?:${MODIFIER}){0,2}${CONTENT}(?![\\p{L}\\p{M}\\p{N}])`;
const CONTENT_LIST = `${CONTENT_ITEM}(?:\\s*,\\s*(?:and\\s+)?${CONTENT_ITEM}|\\s+and\\s+${CONTENT_ITEM})*`;
/** Words that may sit between a provide-verb and a content noun in one list: "provide the text, images and a logo". */
const LIST_GAP = new RegExp(`^(?:[\\s,&]|(?:and|the|a|an|all|our|my|your|you|some)(?![\\p{L}\\p{M}\\p{N}])|${CONTENT}(?![\\p{L}\\p{M}\\p{N}]))*$`, 'iu');
const RESPONSIBILITY_RES: { re: RegExp; field: (m: RegExpMatchArray) => FieldKey }[] = [
  { re: new RegExp(`${W}(?:i|we)(?:'ll|’ll|\\s+will|\\s+shall|\\s+can)?\\s+(?:provide|send|share|give)\\s+(?:you\\s+)?${CONTENT_LIST}`, 'giu'), field: () => 'content_provider' },
  { re: new RegExp(`${W}${CONTENT}\\s+(?:i|we)(?:'ll|’ll|\\s+will|\\s+shall)\\s+(?:send|provide|share|give)`, 'giu'), field: () => 'content_provider' },
  { re: new RegExp(`${W}(?:main|mai|hum|ham)\\s+(?:de|bhej)\\s*(?:dunga|dungi|denge|denge)\\s+${CONTENT}`, 'giu'), field: () => 'content_provider' },
  { re: new RegExp(`${W}${CONTENT}\\s+(?:main|mai|hum|ham)\\s+(?:de|bhej)\\s*(?:dunga|dungi|denge)`, 'giu'), field: () => 'content_provider' },
  // Devanagari: "कंटेंट हम देंगे", "फोटो मैं भेजूंगा", "हम कंटेंट देंगे" (Hindi voice notes, Round 3)
  { re: new RegExp(`${W}${CONTENT_HI}\\s+(?:हम|मैं)\\s+(?:${GIVE_HI})`, 'gu'), field: () => 'content_provider' },
  { re: new RegExp(`${W}(?:हम|मैं)\\s+${CONTENT_HI}\\s+(?:${GIVE_HI})`, 'gu'), field: () => 'content_provider' },
  {
    re: new RegExp(`${W}you\\s+(?:will\\s+|should\\s+|can\\s+|need\\s+to\\s+)?(?:handle|manage|take\\s+care\\s+of|arrange|write|do)\\s+(?:the\\s+)?(hosting|domain|deployment|maintenance|seo|content|copy(?:writing)?|images)`, 'giu'),
    field: (m) => (/^(content|copy|copywriting|images)$/iu.test(m[1]) ? 'content_provider' : 'responsibilities'),
  },
];

function responsibilities(text: string): LocalHit[] {
  const hits: LocalHit[] = [];
  for (const { re, field } of RESPONSIBILITY_RES) {
    for (const m of text.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (!hits.some((h) => h.start < end && start < h.end)) hits.push({ field: field(m), start, end });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

function lexicon(text: string): LocalHit[] {
  return findLexiconHits(text)
    .filter((h) => h.entry.standalone && h.entry.fieldsAffected.length > 0)
    .map((h) => ({ field: h.entry.fieldsAffected[0], start: h.start, end: h.end, lexicon: true }));
}

/** All rule candidates, per segment in extractor order, positions ascending within an extractor. */
export function extractRuleCandidates(segments: readonly Segment[], now: Date): Candidate[] {
  const extractors = [deliverables, counts, dates(now), money, platforms, responsibilities, lexicon];
  return segments.flatMap((seg) =>
    extractors.flatMap((ex) =>
      ex(seg.text).map((h): Candidate => ({
        field: h.field,
        segmentId: seg.id,
        quote: seg.text,
        value: seg.text.slice(h.start, h.end),
        foundBy: ['rule'],
        valueHint: { start: seg.span.start + h.start, end: seg.span.start + h.end },
        ...(h.lexicon ? { lexicon: true } : {}),
      })),
    ),
  );
}
