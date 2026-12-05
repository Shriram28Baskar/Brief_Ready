/**
 * Brief and deliverables checklist (spec §6.7). Lines are only:
 *   template text · a Confirmed client item's display and quote · user text with its label.
 * Unclear, Missing, dismissed and rejected values never appear as facts (property-tested).
 */
import { CHECKLISTS } from './checklists';
import { FIELD_LABELS, missingDisplay, PROJECT_TYPE_LABELS, TO_BE_CONFIRMED } from './display';
import { FIELD_KEYS, type FieldKey, type LedgerItem, type ProjectType, type Question } from './types';

export type BriefLineKind = 'template' | 'client' | 'edited' | 'added' | 'tbc';
export interface BriefLine { kind: BriefLineKind; text: string; quote: string | null; itemIds: string[]; questionNumber: number | null }
export interface BriefSection { title: string; lines: BriefLine[] }
export interface Brief { banner: string; sections: BriefSection[] }
export type BriefFormat = 'markdown' | 'plain' | 'whatsapp';
export type UserLabel = 'Edited by you' | 'Added by you';
export interface ChecklistLine { text: string; open: boolean; userLabel: UserLabel | null }

export const DRAFT_BANNER = 'Draft — not agreed scope';
export const USER_LABEL: Record<'edited' | 'added', UserLabel> = { edited: 'Edited by you', added: 'Added by you' };

const SECTIONS: readonly { title: string; fields: readonly FieldKey[] }[] = [
  { title: 'Project', fields: ['platform', 'audience', 'data_source'] },
  { title: 'Deliverables', fields: ['deliverable'] },
  { title: 'Size', fields: ['size'] },
  { title: 'Features', fields: ['features'] },
  { title: 'Content', fields: ['content_provider'] },
  { title: 'Style & references', fields: ['design_style', 'references'] },
  { title: 'Timeline', fields: ['deadline'] },
  { title: 'Budget', fields: ['budget'] },
  { title: 'Revisions', fields: ['revisions'] },
  { title: 'Definition of done', fields: ['definition_of_done'] },
  { title: 'Technical setup', fields: ['technical_setup'] },
  { title: 'Responsibilities', fields: ['responsibilities'] },
  { title: 'Constraints', fields: ['constraints'] },
];

const active = (i: LedgerItem) => i.userState !== 'dismissed';
const userKind = (i: LedgerItem): 'edited' | 'added' | null =>
  i.userText !== undefined && (i.userState === 'edited' || i.userState === 'added') ? i.userState : null;
const isClientFact = (i: LedgerItem) => active(i) && userKind(i) === null && i.status === 'confirmed';
const isExcludedFact = (i: LedgerItem) => isClientFact(i) && i.polarity === 'excluded';
const userLine = (i: LedgerItem, kind: 'edited' | 'added'): BriefLine =>
  ({ kind, text: `${FIELD_LABELS[i.field]}: ${i.userText}`, quote: null, itemIds: [i.id], questionNumber: null });
const clientLine = (i: LedgerItem): BriefLine =>
  ({ kind: 'client', text: i.display, quote: i.quote, itemIds: [i.id], questionNumber: null });

/** Lines for one field, excluding "Not wanted" facts (they go to Constraints). Empty → the field is open or absent. */
function factLines(items: readonly LedgerItem[]): BriefLine[] {
  const out: BriefLine[] = [];
  for (const i of items.filter(active)) {
    const kind = userKind(i);
    if (kind) out.push(userLine(i, kind));
    else if (isClientFact(i) && i.polarity === 'required') out.push(clientLine(i));
  }
  return out;
}

/** A field is open when it is still in play (some active item that is not a "Not wanted" fact) but has no fact line. */
function openFields(items: readonly LedgerItem[], type: ProjectType): FieldKey[] {
  const order = [...CHECKLISTS[type], ...FIELD_KEYS.filter((f) => !CHECKLISTS[type].includes(f))];
  return order.filter((f) => {
    const xs = items.filter((i) => i.field === f);
    return factLines(xs).length === 0 && xs.some((i) => active(i) && !isExcludedFact(i));
  });
}

export function buildBrief(items: readonly LedgerItem[], projectType: ProjectType, questions: readonly Question[]): Brief {
  const open = new Set(openFields(items, projectType));
  const questionNumber = (f: FieldKey) => {
    const k = questions.findIndex((q) => q.field === f);
    return k >= 0 ? k + 1 : null;
  };
  const sections: BriefSection[] = SECTIONS.map(({ title, fields }) => {
    const lines: BriefLine[] = [];
    if (title === 'Project') lines.push({ kind: 'template', text: `Type: ${PROJECT_TYPE_LABELS[projectType]}`, quote: null, itemIds: [], questionNumber: null });
    for (const f of fields) {
      const xs = items.filter((i) => i.field === f);
      lines.push(...factLines(xs));
      if (open.has(f)) {
        lines.push({ kind: 'tbc', text: missingDisplay(f, projectType), quote: null, itemIds: xs.filter(active).map((i) => i.id), questionNumber: questionNumber(f) });
      }
    }
    if (title === 'Constraints') lines.push(...items.filter(isExcludedFact).map(clientLine));
    return { title, lines };
  });
  return { banner: DRAFT_BANNER, sections: sections.filter((s) => s.lines.length > 0) };
}

function suffix(l: BriefLine, f: BriefFormat): string {
  switch (l.kind) {
    case 'client': return l.quote ? ` (client: "${l.quote}")` : '';
    case 'edited':
    case 'added': return f === 'markdown' ? ` _(${USER_LABEL[l.kind]})_` : ` (${USER_LABEL[l.kind]})`;
    case 'tbc': return l.questionNumber ? ` (see question ${l.questionNumber})` : '';
    case 'template': return '';
  }
}

export function formatBrief(brief: Brief, format: BriefFormat, notes: string): string {
  const noteLines = notes.split(/\r?\n/u).map((n) => n.trim()).filter(Boolean);
  const head = { markdown: ['# Project brief', '', `> **${brief.banner}**`], plain: ['PROJECT BRIEF', brief.banner], whatsapp: ['*Project brief*', `_${brief.banner}_`] }[format];
  const title = (t: string) => ({ markdown: `## ${t}`, plain: t, whatsapp: `*${t}*` })[format];
  const bullet = format === 'whatsapp' ? '• ' : '- ';
  const blocks = brief.sections.map((s) => [title(s.title), ...s.lines.map((l) => `${bullet}${l.text}${suffix(l, format)}`)].join('\n'));
  if (noteLines.length > 0) {
    const label = format === 'markdown' ? ` _(${USER_LABEL.added})_` : ` (${USER_LABEL.added})`;
    blocks.push([title('Your notes'), ...noteLines.map((n) => `${bullet}${n}${label}`)].join('\n'));
  }
  return [head.join('\n'), ...blocks].join('\n\n');
}

const CHECKLIST_FIELDS: readonly FieldKey[] = ['deliverable', 'features'];

export function buildChecklist(items: readonly LedgerItem[], projectType: ProjectType): ChecklistLine[] {
  const out: ChecklistLine[] = [];
  for (const f of CHECKLIST_FIELDS) {
    for (const l of factLines(items.filter((i) => i.field === f))) {
      out.push({ text: l.text, open: false, userLabel: l.kind === 'edited' || l.kind === 'added' ? USER_LABEL[l.kind] : null });
    }
  }
  for (const f of openFields(items, projectType)) out.push({ text: `${FIELD_LABELS[f]}: ${TO_BE_CONFIRMED}`, open: true, userLabel: null });
  return out;
}

export function formatChecklist(lines: readonly ChecklistLine[]): string {
  return lines.map((l) => `[ ] ${l.text}${l.userLabel ? ` (${l.userLabel})` : ''}`).join('\n');
}
