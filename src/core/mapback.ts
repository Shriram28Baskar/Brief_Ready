/**
 * Map back (spec §7.1 stage 4): the server only sees masked text, so every offset in an
 * AnalysisResult points into masked text. The browser holds the original and the mask
 * entries, maps spans back and re-slices quote/value/segment text from the original.
 */
import { displayFor } from './display';
import { toOriginalSpan, type MaskResult } from './text/masking';
import type { AnalysisResult, DocId, LedgerItem, Span } from './types';

export interface MaskedDoc { original: string; mask: MaskResult }
export type MaskedDocs = Partial<Record<DocId, MaskedDoc>>;

/** Replaces each placeholder of this document's mask with the original text it stands for. */
export function unmask(text: string, doc: MaskedDoc): string {
  let out = text;
  for (const e of doc.mask.entries) out = out.split(e.placeholder).join(doc.original.slice(e.origStart, e.origEnd));
  return out;
}

function mapSpan(span: Span, docs: MaskedDocs): { span: Span; doc: MaskedDoc } | null {
  const doc = docs[span.doc];
  if (!doc) return null;
  return { span: { doc: span.doc, ...toOriginalSpan(doc.mask.entries, span) }, doc };
}

function mapItem(item: LedgerItem, docs: MaskedDocs): LedgerItem {
  const q = item.quoteSpan && mapSpan(item.quoteSpan, docs);
  const v = item.valueSpan && mapSpan(item.valueSpan, docs);
  if (!q && !v) return item;
  const out: LedgerItem = { ...item };
  if (q) {
    out.quoteSpan = q.span;
    out.quote = q.doc.original.slice(q.span.start, q.span.end);
  }
  if (v) {
    out.valueSpan = v.span;
    out.value = v.doc.original.slice(v.span.start, v.span.end);
    if (out.source === 'client') out.display = displayFor(out.field, out.value, out.norm, out.polarity);
    out.history = item.history.map((h) => (h.note ? { ...h, note: unmask(h.note, v.doc) } : h));
  }
  return out;
}

export function mapBack(result: AnalysisResult, docs: MaskedDocs): AnalysisResult {
  const anyDoc = (id: DocId) => docs[id];
  return {
    ...result,
    segments: result.segments.map((s) => {
      const m = mapSpan(s.span, docs);
      return m ? { ...s, span: m.span, text: m.doc.original.slice(m.span.start, m.span.end) } : s;
    }),
    items: result.items.map((i) => mapItem(i, docs)),
    rejections: result.rejections.map((r) => {
      // Rejections carry no span; unmask with every known document (placeholders are per-doc numbered).
      const ds = (Object.keys(docs) as DocId[]).map(anyDoc).filter((d): d is MaskedDoc => !!d);
      const un = (s: string | null) => (s === null ? null : ds.reduce((acc, d) => unmask(acc, d), s));
      return { ...r, quote: un(r.quote), value: un(r.value) };
    }),
  };
}
