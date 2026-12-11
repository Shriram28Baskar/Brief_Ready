/**
 * Scripted client replies (spec §7.5 step 6): each runs request → reply through the same path as
 * the app (mask → pipeline → merge) and checks the expected transitions. Used by the unit tests
 * (rules only), the eval (recorded AI) and the record script.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeReply, type ReplyChange, type ReplyChangeKind } from '../src/core/ledger';
import { analyze, type AnalyzeDeps } from '../src/core/pipeline';
import { openQuestionContext } from '../src/core/questions';
import { detectAgreement, type AgreementCheck } from '../src/core/rules/agreement';
import { agreedScope } from '../src/core/scope';
import { maskText } from '../src/core/text/masking';
import type { FieldKey, LedgerItem, ProjectType, Status } from '../src/core/types';
import { EVAL_NOW } from './cases';

export interface ReplyCase {
  id: string;
  request: { text: string; projectType: ProjectType | 'auto'; chat: boolean };
  reply: string;
  expected: { field: FieldKey; kind: ReplyChangeKind; to: Status }[];
  unchanged?: { field: FieldKey; status: Status }[];
  /** Round 3, I1: the request's scope was agreed before this reply (its Confirmed items are the baseline). */
  agreedBefore?: boolean;
  /** Round 3, I1.b: what the rules-only detector must read from the reply. */
  agreement?: AgreementCheck['kind'];
}

export function readReplyCases(dir = join(process.cwd(), 'eval', 'replies')): ReplyCase[] {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as ReplyCase);
}

export async function runReplyCase(c: ReplyCase, deps: AnalyzeDeps): Promise<{ items: LedgerItem[]; changes: ReplyChange[]; engines: string[]; agreement: AgreementCheck['kind'] }> {
  const req = await analyze({ text: maskText(c.request.text).masked, doc: 'request', projectType: c.request.projectType, chat: c.request.chat, now: EVAL_NOW }, deps);
  const rep = await analyze({
    text: maskText(c.reply).masked, doc: 'reply-1', projectType: req.projectType, chat: false, now: EVAL_NOW,
    openQuestions: openQuestionContext(req.questions, req.projectType),
  }, deps);
  const baseline = c.agreedBefore ? agreedScope(req.items) : undefined;
  const { items, changes } = mergeReply(req.items, rep.items, 'reply-1', EVAL_NOW.toISOString(), baseline ? { baseline } : {});
  return { items, changes, engines: [req.engine, rep.engine], agreement: detectAgreement(rep.segments, 'client').kind };
}

export interface ReplyCheck { id: string; check: string; passed: boolean }

export function checkReply(c: ReplyCase, out: { items: LedgerItem[]; changes: ReplyChange[]; agreement?: AgreementCheck['kind'] }): ReplyCheck[] {
  const checks: ReplyCheck[] = c.expected.map((e) => ({
    id: c.id,
    check: `${e.field}: ${e.kind} → ${e.to}`,
    passed: out.changes.some((ch) => ch.field === e.field && ch.kind === e.kind && ch.to === e.to),
  }));
  if (c.agreement) checks.push({ id: c.id, check: `agreement: ${c.agreement}`, passed: out.agreement === c.agreement });
  for (const u of c.unchanged ?? []) {
    checks.push({
      id: c.id,
      check: `${u.field} stays ${u.status}`,
      passed: !out.changes.some((ch) => ch.field === u.field) && out.items.some((i) => i.field === u.field && i.status === u.status),
    });
  }
  return checks;
}

export async function runReplyChecks(deps: AnalyzeDeps): Promise<{ total: number; passed: number; checks: ReplyCheck[] }> {
  const checks: ReplyCheck[] = [];
  for (const c of readReplyCases()) checks.push(...checkReply(c, await runReplyCase(c, deps)));
  return { total: checks.length, passed: checks.filter((x) => x.passed).length, checks };
}
