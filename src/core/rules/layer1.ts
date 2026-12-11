/**
 * Layer 1 — source anchoring (spec §6.2). Locates a candidate's quote and value in the
 * document; everything shown later is sliced from the document by these offsets.
 */
import { findQuote, findValue } from '../text/match';
import { SYSTEM_SPEAKER } from '../text/segment';
import { QUOTED_SPEAKER } from '../types';

/** Trust panel wording for a value found only in an email's quoted history (I3.a). */
export const QUOTED_REASON = "From quoted history — not the client's current words";
import type { DocId, Rejection, Segment } from '../types';
import type { Candidate, Found } from './candidate';
import { deliverableSynonyms } from './deliverables';
import { digitsInQuote } from './parsers';

export interface AnchorContext {
  docText: string;
  doc: DocId;
  segments: readonly Segment[];
  clientSpeaker: string;
}

export interface Anchored {
  candidate: Candidate;
  segment: Segment;
  quoteSpan: Found;
  valueSpan: Found;
  layer1: 'pass' | 'repaired';
}

export type AnchorResult = { ok: true; anchored: Anchored } | { ok: false; rejection: Rejection };

const docName = (doc: DocId) => (doc === 'request' ? 'the request' : 'the reply');
const inside = (inner: Found, outer: Found) => inner.start >= outer.start && inner.end <= outer.end;

export function anchor(c: Candidate, ctx: AnchorContext): AnchorResult {
  const { docText, segments } = ctx;
  const reject = (reason: string, quote: string | null = c.quote, value: string | null = c.value): AnchorResult => ({
    ok: false,
    rejection: { field: c.field, quote, value, layer: 1, reason },
  });

  // 1–2. Quote: cited segment first, then the whole document.
  const cited = segments.find((s) => s.id === c.segmentId);
  const quote = (cited && findQuote(docText, c.quote, cited.span)) || findQuote(docText, c.quote);
  if (!quote) return reject(`Quote not found in ${docName(ctx.doc)}`);

  // 3. Value inside the quote, with the rule's exact location and deliverable synonyms.
  const synonyms = c.field === 'deliverable' ? deliverableSynonyms(c.value) : [];
  const value = findValue(docText, c.value, quote, synonyms, c.valueHint);
  if (!value) return reject("Value not in the client's words");

  // 6. The segment holding the value is the quote when the AI's quote spans segments.
  const segment = segments.find((s) => inside(value, s.span));
  if (!segment) return reject("Value not in the client's words");
  const quoteSpan = inside(quote, segment.span) ? { start: quote.start, end: quote.end } : { start: segment.span.start, end: segment.span.end };
  const quoteText = docText.slice(quoteSpan.start, quoteSpan.end);
  const valueText = docText.slice(value.start, value.end);

  // 4. Speaker comes from code, never from the AI.
  if (segment.speaker === QUOTED_SPEAKER) return reject(QUOTED_REASON, quoteText, valueText);
  if (segment.speaker !== ctx.clientSpeaker) {
    const who = segment.speaker === SYSTEM_SPEAKER ? 'a system message' : segment.speaker;
    return reject(`Said by ${who}, not the client`, quoteText, valueText);
  }

  // L2a assertion, true by construction: every digit in the value is in the quote.
  if (!digitsInQuote(valueText, quoteText)) return reject("Value not in the client's words", quoteText, valueText);

  return { ok: true, anchored: { candidate: c, segment, quoteSpan, valueSpan: value, layer1: quote.repaired ? 'repaired' : 'pass' } };
}
