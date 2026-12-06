/**
 * Layer 4 — status (spec §6.2). The ONLY place a ledger status is decided.
 * The AI never sets status; this module only reads flags produced by code.
 */
import type { FieldKey, ReasonCode, Status } from '../types';
import type { Flag } from './flags';

/** Highest first: when several flags apply, the first in this list names the reason. */
export const REASON_PRECEDENCE: readonly ReasonCode[] = [
  'conflict', 'unresolved_reference', 'vague_term', 'hedged',
  'relative_date', 'missing_unit', 'partial_support', 'unparsed_value',
];

export interface StatusDecision { status: Exclude<Status, 'missing'>; reasonCode: ReasonCode; flag: Flag | null }

export function assignStatus(flags: readonly Flag[]): StatusDecision {
  for (const code of REASON_PRECEDENCE) {
    const f = flags.find((x) => x.code === code);
    if (f) return { status: 'unclear', reasonCode: code, flag: f };
  }
  return { status: 'confirmed', reasonCode: 'explicit', flag: null };
}

/** Status of an applicable checklist field with no item at all. */
export const MISSING = { status: 'missing', reasonCode: 'not_mentioned' } as const satisfies { status: Status; reasonCode: ReasonCode };

const termOf = (f: Flag | null) => (f ? f.tag.slice(f.tag.indexOf(':') + 1) : '');
const kindOf = (f: Flag | null) => (f ? f.tag.slice(0, f.tag.indexOf(':')) : '');

/** A vague word means something different per field: urgency has no date, "flexible" has no figure. */
function vagueReason(term: string, field: FieldKey | undefined): string {
  switch (field) {
    case 'deadline': return `"${term}" gives no exact date. Ask when they need it.`;
    case 'budget': return `"${term}" gives no budget figure or currency. Ask for a range.`;
    case 'size': return `"${term}" gives no exact number. Ask how many.`;
    case 'features': return `"${term}" does not say which ones. Ask for a list.`;
    default: return `"${term}" is subjective. Ask what it means to them.`;
  }
}

/** Template reason text; the only variable parts are the client's own words or checklist hints. */
export function reasonText(code: ReasonCode, f: Flag | null, hint = 'the details', field?: FieldKey): string {
  const term = termOf(f);
  switch (code) {
    case 'explicit': return 'Stated directly by the client.';
    case 'vague_term': return vagueReason(term, field);
    case 'hedged': return kindOf(f) === 'range' ? `"${term}" is a range. Ask for the exact number.` : `The client hedged ("${term}").`;
    case 'relative_date': return `"${term}" is relative. Ask for an exact date.`;
    case 'missing_unit': return 'The amount has no currency.';
    case 'unparsed_value': return "No exact value could be read from the client's words.";
    case 'conflict': return 'The client gave different values for this.';
    case 'unresolved_reference': return `"${term}" points to something that isn't in the text.`;
    case 'partial_support': return 'The quote only partly supports this.';
    case 'not_mentioned': return `Not mentioned. Ask for ${hint}.`;
    case 'user_edited': return 'Edited by you.';
  }
}

/** The user marks a Confirmed item as Unclear (spec M8). The status still comes from this module. */
export const DOWNGRADED = { status: 'unclear', reasonCode: 'user_edited' } as const satisfies { status: Status; reasonCode: ReasonCode };
export const DOWNGRADE_REASON = 'Marked Unclear by you.';

/** Reply mode (spec §7.5): a new value for a single-valued field with no supersede marker. */
export const CONFLICT = { status: 'unclear', reasonCode: 'conflict' } as const satisfies { status: Status; reasonCode: ReasonCode };
