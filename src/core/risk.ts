/**
 * "Before you quote": compound scope risks read from the ledger (spec §6.6 weights, Round 1
 * survey). Each is a fixed sentence about which fields are open together — never a score, a
 * verdict or the client's words, so nothing here can present an assumption as a fact.
 * Pure TypeScript: no React, Next or AI SDK imports.
 */
import type { ThirdPartyMention } from './rules/third-party';
import type { FieldKey, LedgerItem, ReasonCode } from './types';

export type RiskId = 'open_scope' | 'deadline_no_content' | 'no_price_anchor' | 'third_party_costs';
export interface ScopeRisk { id: RiskId; text: string; fields: FieldKey[] }

export const RISK_TEXT: Record<RiskId, string> = {
  open_scope: 'Open scope with no revision limit — confirm both before quoting.',
  deadline_no_content: 'Exact deadline stated, but nobody confirmed who supplies text and images.',
  no_price_anchor: 'Both size and budget are unconfirmed — ask P1 questions before giving a fixed quote.',
  third_party_costs: 'Paid services mentioned ({labels}): nobody said who pays for or owns them.',
};

const VAGUE: readonly ReasonCode[] = ['vague_term', 'hedged'];
const NO_PRICE: readonly ReasonCode[] = ['missing_unit', 'vague_term', 'unparsed_value', 'hedged'];

/** Dismissed notes are out; a dismissed Missing item means the field is not needed. */
const activeOf = (items: readonly LedgerItem[], field: FieldKey) =>
  items.filter((i) => i.field === field && i.userState !== 'dismissed' && i.polarity === 'required');
const isMissing = (items: readonly LedgerItem[], f: FieldKey) => activeOf(items, f).some((i) => i.status === 'missing');
const isConfirmed = (items: readonly LedgerItem[], f: FieldKey) => activeOf(items, f).some((i) => i.status === 'confirmed');
const isUnclear = (items: readonly LedgerItem[], f: FieldKey, why?: readonly ReasonCode[]) =>
  activeOf(items, f).some((i) => i.status === 'unclear' && (!why || why.includes(i.reasonCode)));

/** `thirdParty`: paid services the client named (rules/third-party.ts); only their lexicon labels are shown. */
export function scopeRisks(items: readonly LedgerItem[], thirdParty: readonly ThirdPartyMention[] = []): ScopeRisk[] {
  const out: ScopeRisk[] = [];
  const add = (id: RiskId, fields: FieldKey[]) => out.push({ id, text: RISK_TEXT[id], fields });

  const vagueScope = (['features', 'size'] as const).filter((f) => isUnclear(items, f, VAGUE));
  if (vagueScope.length > 0 && isMissing(items, 'revisions')) add('open_scope', [...vagueScope, 'revisions']);

  if (isConfirmed(items, 'deadline') && isMissing(items, 'content_provider')) add('deadline_no_content', ['deadline', 'content_provider']);

  const budgetOpen = isMissing(items, 'budget') || isUnclear(items, 'budget', NO_PRICE);
  const sizeOpen = isMissing(items, 'size') || isUnclear(items, 'size');
  if (budgetOpen && sizeOpen) add('no_price_anchor', ['size', 'budget']);
  if (thirdParty.length > 0) {
    out.push({ id: 'third_party_costs', text: RISK_TEXT.third_party_costs.replace('{labels}', thirdParty.map((m) => m.label).join(', ')), fields: ['responsibilities'] });
  }
  return out;
}
