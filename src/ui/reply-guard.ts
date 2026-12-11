/**
 * A reply pasted twice must change nothing and say so (Workstream J): no second request, no
 * empty "Reply 2". Compared after Unicode normalisation, case folding and whitespace collapsing.
 * A reply removed with "Undo all" is no longer in the list, so it can be pasted again.
 */
import type { DocId } from '@/core/types';

const fold = (t: string) => t.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

export function isDuplicateReply(text: string, replies: readonly { doc: DocId; text: string }[]): DocId | null {
  const t = fold(text);
  return replies.find((r) => fold(r.text) === t)?.doc ?? null;
}

export function duplicateReplyMessage(doc: DocId): string {
  return `No new information in this reply — it is the same as Reply ${doc.slice('reply-'.length)}.`;
}
