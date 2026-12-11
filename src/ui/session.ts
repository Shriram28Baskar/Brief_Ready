/**
 * Session export / import (spec S4). There is no database, so a session waiting days for the
 * client's reply is saved as a file on the user's own device. The file holds the client's
 * original text; nothing is sent anywhere.
 *
 * An imported file is untrusted input: it is schema-checked, and every quote, value and display
 * line shown as the client's must still match the saved text at its offsets (the Layer 1 promise).
 * That catches corrupted or edited files; it cannot prove a status was not edited, and the file
 * is the user's own, so that residual risk is theirs (DECISIONS.md).
 */
import { z } from 'zod';
import { displayFor } from '@/core/display';
import { REPLY_CHANGE_KINDS } from '@/core/ledger';
import { AnalysisResultSchema, DocIdSchema, LedgerItemSchema, QuestionSchema, ScopeAgreementSchema } from '@/core/schemas';
import { DRAFT_AGREEMENT, FIELD_KEYS, STATUSES, type DocId, type LedgerItem, type Question, type ScopeAgreement } from '@/core/types';
import type { RunOutput } from './run-analysis';
import type { ReplyRecord } from './use-ledger';

/** 2 (Round 3): adds the scope agreement and project types. Version 1 files are migrated on open. */
export const SESSION_VERSION = 2;
/** Well above any session the 6,000-character cap can produce. */
export const MAX_SESSION_CHARS = 2_000_000;

export interface Session {
  app: 'briefready';
  version: typeof SESSION_VERSION;
  savedAt: string;
  text: string;
  chat: boolean;
  run: RunOutput;
  ledger: { items: LedgerItem[]; replies: ReplyRecord[]; choices: Question[] };
  notes: string;
  agreement: ScopeAgreement;
}

export const SESSION_ERRORS = {
  notSession: 'This file is not a saved BriefReady session.',
  tooLarge: 'This file is too large to be a BriefReady session.',
  newer: 'This session was saved by a newer version of BriefReady.',
  tampered: 'This session was changed after it was saved, so it can’t be trusted.',
} as const;

const FieldKeySchema = z.enum(FIELD_KEYS);
const StatusSchema = z.enum(STATUSES);

const ReplyChangeSchema = z.object({
  id: z.string(),
  kind: z.enum(REPLY_CHANGE_KINDS),
  field: FieldKeySchema,
  doc: DocIdSchema,
  from: StatusSchema.nullable(),
  to: StatusSchema,
  before: z.array(LedgerItemSchema),
  after: z.array(LedgerItemSchema),
});

const AcceptRecordSchema = z.object({
  changeId: z.string(),
  applied: ReplyChangeSchema,
  agreedBefore: z.array(LedgerItemSchema),
});

const SessionSchema = z.object({
  app: z.literal('briefready'),
  // Version 1 had no agreement; it opens as a draft.
  version: z.union([z.literal(1), z.literal(SESSION_VERSION)]).transform(() => SESSION_VERSION),
  savedAt: z.string(),
  text: z.string(),
  chat: z.boolean(),
  run: z.object({ result: AnalysisResultSchema, ranOn: z.enum(['server', 'browser']), maskedCount: z.number().int().nonnegative() }),
  ledger: z.object({
    items: z.array(LedgerItemSchema),
    replies: z.array(z.object({
      doc: DocIdSchema,
      text: z.string(),
      result: AnalysisResultSchema,
      changes: z.array(ReplyChangeSchema),
      undone: z.array(z.string()),
      snapshot: z.array(LedgerItemSchema),
      accepted: z.array(AcceptRecordSchema).optional(),
      baselineBefore: z.array(LedgerItemSchema).optional(),
    })),
    choices: z.array(QuestionSchema),
  }),
  notes: z.string(),
  agreement: ScopeAgreementSchema.default(DRAFT_AGREEMENT),
});

export function serializeSession(s: Session): string {
  return JSON.stringify(s, null, 2);
}

export function sessionFileName(savedAt: string): string {
  return `briefready-${savedAt.slice(0, 16).replace(/[:T]/gu, '-')}.briefready.json`;
}

export type ParsedSession = { ok: true; session: Session } | { ok: false; error: string };

export function parseSession(raw: string): ParsedSession {
  if (raw.length > MAX_SESSION_CHARS) return { ok: false, error: SESSION_ERRORS.tooLarge };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: SESSION_ERRORS.notSession };
  }
  const head = z.object({ app: z.literal('briefready'), version: z.number() }).safeParse(data);
  if (!head.success) return { ok: false, error: SESSION_ERRORS.notSession };
  if (head.data.version > SESSION_VERSION) return { ok: false, error: SESSION_ERRORS.newer };
  const parsed = SessionSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: SESSION_ERRORS.notSession };
  const session = parsed.data as Session;
  if (!faithful(session)) return { ok: false, error: SESSION_ERRORS.tampered };
  return { ok: true, session };
}

/** Every item's quote, value and display still come from the saved text at their offsets. */
function faithful(s: Session): boolean {
  const texts = new Map<DocId, string>([['request', s.text], ...s.ledger.replies.map((r) => [r.doc, r.text] as const)]);
  const sliced = (span: LedgerItem['quoteSpan']) => {
    if (!span) return null;
    const t = texts.get(span.doc);
    return t !== undefined && span.start >= 0 && span.end <= t.length && span.start <= span.end ? t.slice(span.start, span.end) : undefined;
  };
  const ok = (i: LedgerItem) => {
    if ((i.quote === null) !== (i.quoteSpan === null) || (i.value === null) !== (i.valueSpan === null)) return false;
    if (i.quoteSpan && sliced(i.quoteSpan) !== i.quote) return false;
    if (i.valueSpan && sliced(i.valueSpan) !== i.value) return false;
    if (i.source === 'client' && i.value !== null && i.display !== displayFor(i.field, i.value, i.norm, i.polarity)) return false;
    return true;
  };
  const a = s.agreement;
  if ((a.agreedSpan === undefined) !== (a.agreedQuote === undefined)) return false;
  if (a.agreedSpan && sliced(a.agreedSpan) !== a.agreedQuote) return false;
  const all = [
    ...(a.baseline ?? []),
    ...s.ledger.items,
    ...s.run.result.items,
    ...s.ledger.replies.flatMap((r) => [
      ...r.result.items, ...r.snapshot, ...(r.baselineBefore ?? []),
      ...[...r.changes, ...(r.accepted ?? []).map((x) => x.applied)].flatMap((c) => [...c.before, ...c.after]),
      ...(r.accepted ?? []).flatMap((x) => x.agreedBefore),
    ]),
  ];
  return all.every(ok);
}
