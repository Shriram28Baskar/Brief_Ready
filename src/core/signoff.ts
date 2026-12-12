/**
 * Scope-Locked Sign-Off (Round 3 improvement 2, Round 2 PDF §12). The document a freelancer saves
 * as a PDF once the scope is agreed. Built like the brief (spec §6.7): template text, the agreed
 * Confirmed client words and the user's labelled lines only. Pure; dates arrive as display strings.
 *
 * The lock code is the first 12 hex digits of SHA-256 over the agreed scope's canonical form, so
 * two copies of a sign-off can be compared at a glance: any change to the agreed points changes it.
 */
import { buildBrief, openFields, SCOPE_BOUNDARIES, type BriefSection } from './brief';
import { openFieldLabel, PROJECT_TYPE_LABELS } from './display';
import type { ReplyChange } from './ledger';
import type { AcceptRecord } from './scope';
import { sha256Hex } from './sha256';
import type { DocId, FieldKey, LedgerItem, ProjectType, ScopeAgreement } from './types';

export const SIGNOFF_TITLE = 'Scope-Locked Sign-Off';

export interface SignOffDoc {
  title: typeof SIGNOFF_TITLE;
  project: string;
  /** Who agreed and how, in template words; the client's "yes" quoted only when they said it. */
  agreedLine: string;
  sections: BriefSection[];
  acceptedChanges: { field: FieldKey; display: string; doc: DocId }[];
  pendingChanges: { field: FieldKey; display: string; doc: DocId }[];
  open: string[];
  lockCode: string;
  footer: string;
}

export const SIGNOFF_FOOTER =
  'Everything above is the client’s own words or text marked as added by the freelancer. Points still to agree are not part of this scope. A different lock code means the agreed scope changed.';

/** Canonical form of the agreed scope: order-independent, only what the scope says. */
export function lockCode(baseline: readonly LedgerItem[]): string {
  const rows = baseline
    .map((i) => [i.field, i.polarity, i.value ?? '', i.userText ?? '', i.norm ? JSON.stringify(i.norm) : ''])
    .map((r) => JSON.stringify(r))
    .sort();
  return sha256Hex(rows.join('\n')).slice(0, 12);
}

export function buildSignOffDoc(
  a: ScopeAgreement,
  current: readonly LedgerItem[],
  projectType: ProjectType,
  replies: readonly { doc: DocId; changes: readonly ReplyChange[]; accepted?: readonly AcceptRecord[] }[],
  dateLabel: string,
): SignOffDoc | null {
  if (a.state !== 'agreed' || !a.baseline) return null;
  const baseline = a.baseline;
  const agreedLine = a.by === 'client' && a.agreedQuote
    ? `Agreed by the client on ${dateLabel} (client: "${a.agreedQuote}")`
    : `Marked as agreed by the freelancer on ${dateLabel}`;
  const sections = buildBrief(baseline, projectType, []).sections
    .map((s) => ({ ...s, lines: s.lines.filter((l) => l.kind !== 'tbc') }))
    .filter((s) => s.lines.length > 0 && s.title !== SCOPE_BOUNDARIES);
  const accepted = new Set(replies.flatMap((r) => (r.accepted ?? []).map((x) => x.changeId)));
  const changeRows = (pick: (c: ReplyChange) => boolean) => replies.flatMap((r) => r.changes
    .filter((c) => c.kind === 'change_request' && pick(c))
    .map((c) => ({ field: c.field, display: c.after.at(-1)!.display, doc: r.doc })));
  return {
    title: SIGNOFF_TITLE,
    project: PROJECT_TYPE_LABELS[projectType],
    agreedLine,
    sections,
    acceptedChanges: changeRows((c) => accepted.has(c.id)),
    pendingChanges: changeRows((c) => !accepted.has(c.id)),
    open: [...new Set(openFields(current, projectType).map((f) => openFieldLabel(f, projectType)))],
    lockCode: lockCode(baseline),
    footer: SIGNOFF_FOOTER,
  };
}

