/**
 * "How this was checked" (spec S6): a plain-language trace of the layers one ledger item went
 * through, built only from what the pipeline recorded. Template text plus the client's own words;
 * the AI verifier's free-text reasons are never shown. Pure TypeScript.
 */
import type { LedgerItem, Status } from './types';

export interface CheckStep {
  label: string;
  result: string;
  /** true = passed, false = flagged, null = informational. */
  ok: boolean | null;
}

const STATUS_WORD: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };

const FOUND_BY = (by: LedgerItem['foundBy']): string =>
  by.includes('rule') && by.includes('ai') ? 'A rule and the AI (the AI can only point at words in the text)'
    : by.includes('ai') ? 'The AI (it can only point at words in the text)'
      : 'A rule';

const SOURCE: Record<LedgerItem['verification']['layer1'], string> = {
  pass: 'Quote found word for word; the value is inside it',
  repaired: 'Quote found after evening out spaces and quote marks; the value is inside it',
  'n/a': 'Not applicable',
};

const SUPPORT: Record<LedgerItem['verification']['layer2'], string> = {
  'rules-only': 'Not needed: an exact rule pattern',
  supported: 'AI verifier: the quote states this',
  partial: 'AI verifier: partly supported',
  skipped: 'Skipped: the support check was unavailable, so rules alone checked it',
};

/** Layer 2a/3 tags → text. Only the client's own words (after the colon) are carried over. */
function contextText(tag: string): string | null {
  const [kind, ...rest] = tag.split(':');
  const words = rest.join(':');
  switch (kind) {
    case 'vague': return `Vague word: “${words}”`;
    case 'hedge': return `Hedged: “${words}”`;
    case 'range': return `Range: “${words}”`;
    case 'relative': return `Relative date: “${words}”`;
    case 'reference': return `Refers to something not in the text: “${words}”`;
    case 'missing_unit': return words === 'currency' ? 'Amount has no currency' : 'Missing a unit';
    case 'unparsed': return 'Could not be read as a clear value';
    case 'conflict': return 'Conflicts with another statement';
    case 'partial': return null; // carried by the support step; the verifier's words stay out
    default: return 'Flagged by a context check';
  }
}

const USER_CHANGE: Record<NonNullable<LedgerItem['userState']>, string> = {
  edited: 'Edited by you — shown as your words, never as the client’s',
  added: 'Added by you — shown as your words, never as the client’s',
  dismissed: 'Dismissed by you — left out of the brief and the questions',
  downgraded: 'Downgraded to Unclear by you',
};

export function howChecked(item: LedgerItem): CheckStep[] {
  const steps: CheckStep[] = [];
  const status: CheckStep = { label: 'Status', result: `${STATUS_WORD[item.status]} — ${item.reason}`, ok: null };
  if (item.source === 'checklist') {
    steps.push({ label: 'Checklist', result: 'On the checklist for this project type; the request never mentions it', ok: null }, status);
  } else {
    const v = item.verification;
    const context = [...new Set(v.layer3.map(contextText).filter((t): t is string => t !== null))];
    steps.push(
      { label: 'Speaker', result: `${item.speaker ?? 'unknown'} — set by code from the text, never by the AI`, ok: null },
      { label: 'Found by', result: FOUND_BY(item.foundBy), ok: null },
      { label: 'Layer 1 · source', result: SOURCE[v.layer1], ok: v.layer1 !== 'n/a' },
      { label: 'Layer 2 · support', result: SUPPORT[v.layer2], ok: v.layer2 === 'partial' ? false : v.layer2 === 'skipped' ? null : true },
      context.length > 0
        ? { label: 'Layer 3 · context', result: context.join('; '), ok: false }
        : { label: 'Layer 3 · context', result: 'No vague, hedged or conflicting wording', ok: true },
      status,
    );
  }
  if (item.userState) steps.push({ label: 'Your change', result: USER_CHANGE[item.userState], ok: null });
  return steps;
}
