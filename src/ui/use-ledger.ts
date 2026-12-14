'use client';
/**
 * Client state for one analysis: the user's edits on top of the analysed ledger (spec M8).
 * Questions are rebuilt from the current items on every change (they are mapped-back, original
 * text, so no mask placeholder can reach a question); the user's own question edits and
 * selections are kept by question id.
 */
import { useMemo, useState } from 'react';
import {
  dismissItem, downgradeItem, editItem, isActive, mergeReply, restoreItem, revertItem, undoChange, type EditResult, type ReplyChange,
} from '@/core/ledger';
import { activeProjectTypes } from '@/core/checklists';
import { mentionsAcross, type ThirdPartyMention } from '@/core/rules/third-party';
import { attachQuestions, keepUserChoices, rememberChoice } from '@/core/questions';
import { acceptChange, undoAccept, type AcceptRecord } from '@/core/scope';
import { canUndoChange } from '@/core/timeline';
import type { AnalysisResult, DocId, LedgerItem, Question } from '@/core/types';

/** One client reply merged into the ledger (spec §7.5). */
export interface ReplyRecord {
  doc: DocId;
  text: string;
  result: AnalysisResult;
  changes: ReplyChange[];
  undone: string[];
  /** The ledger just before this reply, for Undo all. */
  snapshot: LedgerItem[];
  /** Change requests the user accepted into the agreed scope (Round 3, I1.d), oldest first. */
  accepted?: AcceptRecord[];
  /** The agreed scope just before this reply, so Undo all puts it back too. */
  baselineBefore?: LedgerItem[];
}

export type QuestionPatch = Partial<Pick<Question, 'selected' | 'userText'>>;

export interface Ledger {
  /** The raw state, for saving a session. */
  state: LedgerState;
  items: LedgerItem[];
  active: LedgerItem[];
  dismissed: LedgerItem[];
  questions: Question[];
  thirdParty: ThirdPartyMention[];
  setQuestion: (id: string | readonly string[], patch: QuestionPatch) => void;
  edit: (id: string, text: string) => EditResult;
  dismiss: (id: string) => void;
  downgrade: (id: string) => void;
  revert: (id: string) => void;
  restore: (id: string) => void;
  replies: ReplyRecord[];
  /** `baseline`: the agreed scope; when set, new or different values become change requests. */
  applyReply: (doc: DocId, text: string, result: AnalysisResult, baseline?: readonly LedgerItem[]) => ReplyChange[];
  /** Accept a change request into scope; returns the new agreed scope, or null if nothing changed. */
  acceptIntoScope: (doc: DocId, changeId: string, baseline: readonly LedgerItem[]) => LedgerItem[] | null;
  /** Undo an acceptance; returns the agreed scope as it was, or null if nothing changed. */
  undoAcceptIntoScope: (doc: DocId, changeId: string, baseline: readonly LedgerItem[]) => LedgerItem[] | null;
  undoReplyChange: (doc: DocId, changeId: string) => void;
  undoReply: (doc: DocId) => void;
}

const nowIso = () => new Date().toISOString();

/** Saved state to start from (an opened session, spec S4). */
export interface LedgerState { items: LedgerItem[]; replies: ReplyRecord[]; choices: Question[] }

export function useLedger(result: AnalysisResult, initial?: LedgerState): Ledger {
  const [current, setCurrent] = useState<LedgerItem[]>(initial?.items ?? result.items);
  const [replies, setReplies] = useState<ReplyRecord[]>(initial?.replies ?? []);
  const originals = useMemo(
    () => new Map([...result.items, ...replies.flatMap((r) => r.changes.flatMap((c) => c.after))].map((i) => [i.id, i] as const)),
    [result.items, replies],
  );
  const [choices, setChoices] = useState<Question[]>(initial?.choices ?? []);

  // Paid services the client named, in the request or a reply (I2.c).
  const thirdParty = useMemo(() => mentionsAcross([result, ...replies.map((r) => r.result)]), [result, replies]);
  const { items, questions } = useMemo(() => {
    // A bundled request asks for every deliverable still in play (I2.a).
    const linked = attachQuestions(current, result.projectType, activeProjectTypes(current, result.projectTypes), thirdParty);
    return { items: linked.items, questions: keepUserChoices(linked.questions, choices) };
  }, [current, choices, result.projectType, result.projectTypes, thirdParty]);

  const apply = (id: string, change: (i: LedgerItem) => EditResult): EditResult => {
    const item = current.find((i) => i.id === id);
    if (!item) return { ok: false, error: 'not_allowed' };
    const r = change(item);
    if (r.ok) setCurrent((xs) => xs.map((i) => (i.id === id ? r.item : i)));
    return r;
  };

  return {
    state: { items: current, replies, choices },
    items,
    active: items.filter(isActive),
    dismissed: items.filter((i) => !isActive(i)),
    questions,
    thirdParty,
    setQuestion: (id, patch) => setChoices((prev) => rememberChoice(prev, questions, id, patch)),
    edit: (id, text) => {
      const field = current.find((i) => i.id === id)?.field;
      const r = apply(id, (i) => editItem(i, text, nowIso()));
      // The user has answered this point themselves: leave its question out until they tick it again.
      if (r.ok && field) setChoices((prev) => rememberChoice(prev, questions, `q:${field}`, { selected: false }));
      return r;
    },
    dismiss: (id) => void apply(id, (i) => dismissItem(i, nowIso())),
    downgrade: (id) => void apply(id, (i) => downgradeItem(i, nowIso())),
    restore: (id) => void apply(id, (i) => ({ ok: true, item: restoreItem(i, nowIso()) })),
    replies,
    applyReply: (doc, text, replyResult, baseline) => {
      const { items: merged, changes } = mergeReply(current, replyResult.items, doc, nowIso(), baseline ? { baseline } : {});
      const rec: ReplyRecord = { doc, text, result: replyResult, changes, undone: [], snapshot: current };
      setReplies((rs) => [...rs, baseline ? { ...rec, accepted: [], baselineBefore: [...baseline] } : rec]);
      setCurrent(merged);
      return changes;
    },
    acceptIntoScope: (doc, changeId, baseline) => {
      const rec = replies.find((r) => r.doc === doc);
      const change = rec?.changes.find((c) => c.id === changeId && c.kind === 'change_request');
      if (!rec || !change || rec.accepted?.some((a) => a.changeId === changeId)) return null;
      const r = acceptChange(current, baseline, change, nowIso());
      setCurrent(r.items);
      setReplies((rs) => rs.map((x) => (x.doc === doc ? { ...x, accepted: [...(x.accepted ?? []), r.record] } : x)));
      return r.baseline;
    },
    undoAcceptIntoScope: (doc, changeId, baseline) => {
      const rec = replies.find((r) => r.doc === doc);
      const record = rec?.accepted?.find((a) => a.changeId === changeId);
      if (!rec || !record) return null;
      const r = undoAccept(current, baseline, record);
      setCurrent(r.items);
      setReplies((rs) => rs.map((x) => (x.doc === doc ? { ...x, accepted: (x.accepted ?? []).filter((a) => a.changeId !== changeId) } : x)));
      return r.baseline;
    },
    undoReplyChange: (doc, changeId) => {
      const rec = replies.find((r) => r.doc === doc);
      const change = rec?.changes.find((c) => c.id === changeId);
      // Single changes undo only in the latest reply, so the timeline stays consistent (core/timeline.ts).
      if (!rec || !change || rec.undone.includes(changeId) || !canUndoChange(replies, doc)) return;
      setCurrent((xs) => undoChange(xs, change));
      setReplies((rs) => rs.map((r) => (r.doc === doc ? { ...r, undone: [...r.undone, changeId] } : r)));
    },
    undoReply: (doc) => {
      const k = replies.findIndex((r) => r.doc === doc);
      if (k < 0) return;
      // Later replies were merged on top of this one, so they go too.
      setCurrent(replies[k].snapshot);
      setReplies((rs) => rs.slice(0, k));
    },
    revert: (id) => {
      const original = originals.get(id);
      if (original) void apply(id, (i) => ({ ok: true, item: revertItem(i, original, nowIso()) }));
    },
  };
}
