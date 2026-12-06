/**
 * Brief and deliverables checklist (spec §6.7). Lines are only:
 *   template text · a Confirmed client item's display and quote · user text with its label.
 * Unclear, Missing, dismissed and rejected values never appear as facts (property-tested).
 */
import { FIELD_LABELS, missingDisplay, PROJECT_TYPE_LABELS } from './display';
import { dismissedClientFields } from './ledger';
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
/** "Not wanted" lines: the client's own, or the user's edit of one. Always constraints, never things to build. */
const isExcludedLine = (i: LedgerItem) => active(i) && i.polarity === 'excluded' && (isClientFact(i) || userKind(i) !== null);
const excludedLine = (i: LedgerItem): BriefLine => {
  const kind = userKind(i);
  return kind ? { kind, text: `Not wanted: ${i.userText}`, quote: null, itemIds: [i.id], questionNumber: null } : clientLine(i);
};
const userLine = (i: LedgerItem, kind: 'edited' | 'added'): BriefLine =>
  ({ kind, text: `${FIELD_LABELS[i.field]}: ${i.userText}`, quote: null, itemIds: [i.id], questionNumber: null });
const clientLine = (i: LedgerItem): BriefLine =>
  ({ kind: 'client', text: i.display, quote: i.quote, itemIds: [i.id], questionNumber: null });

/** Lines for one field, excluding "Not wanted" items (they go to Constraints). Empty → the field is open or absent. */
function factLines(items: readonly LedgerItem[]): BriefLine[] {
  const out: BriefLine[] = [];
  for (const i of items.filter(active)) {
    if (i.polarity === 'excluded') continue;
    const kind = userKind(i);
    if (kind) out.push(userLine(i, kind));
    else if (isClientFact(i)) out.push(clientLine(i));
  }
  return out;
}

/**
 * A field is open when it has no fact line and is still in play: some active item that is not a
 * "Not wanted" line, or a checklist field whose client notes were all dismissed (still unknown).
 * Only a dismissed Missing item takes a field out ("not needed").
 */
const SECTION_ORDER: readonly FieldKey[] = SECTIONS.flatMap((s) => s.fields);

function openFields(items: readonly LedgerItem[], type: ProjectType): FieldKey[] {
  // The brief's section order, so the checklist lists open fields as the brief does.
  const order = [...SECTION_ORDER, ...FIELD_KEYS.filter((f) => !SECTION_ORDER.includes(f))];
  const emptied = new Set(dismissedClientFields(items, type));
  return order.filter((f) => {
    const xs = items.filter((i) => i.field === f);
    return factLines(xs).length === 0 && (emptied.has(f) || xs.some((i) => active(i) && !isExcludedLine(i)));
  });
}

export function buildBrief(items: readonly LedgerItem[], projectType: ProjectType, questions: readonly Question[]): Brief {
  const open = new Set(openFields(items, projectType));
  // Numbered as in the copied message: selected questions only, in rank order.
  const selected = questions.filter((q) => q.selected);
  const questionNumber = (f: FieldKey) => {
    const k = selected.findIndex((q) => q.field === f);
    return k >= 0 ? k + 1 : null;
  };
  const sections: BriefSection[] = SECTIONS.map(({ title, fields }) => {
    const lines: BriefLine[] = [];
    if (title === 'Project') lines.push({ kind: 'template', text: `Type: ${PROJECT_TYPE_LABELS[projectType]}`, quote: null, itemIds: [], questionNumber: null });
    for (const f of fields) {
      const xs = items.filter((i) => i.field === f);
      const facts = factLines(xs);
      // A field with a fact and a still-Unclear client item: the fact line points to the question.
      const n = questionNumber(f);
      if (n && facts.length > 0 && xs.some((i) => active(i) && userKind(i) === null && i.status === 'unclear')) {
        facts[facts.length - 1] = { ...facts[facts.length - 1], questionNumber: n };
      }
      lines.push(...facts);
      if (open.has(f)) {
        lines.push({ kind: 'tbc', text: missingDisplay(f, projectType), quote: null, itemIds: xs.filter(active).map((i) => i.id), questionNumber: questionNumber(f) });
      }
    }
    if (title === 'Constraints') lines.push(...items.filter(isExcludedLine).map(excludedLine));
    return { title, lines };
  });
  return { banner: DRAFT_BANNER, sections: sections.filter((s) => s.lines.length > 0) };
}

function suffix(l: BriefLine, f: BriefFormat): string {
  const see = l.questionNumber ? ` (see question ${l.questionNumber})` : '';
  switch (l.kind) {
    case 'client': return (l.quote ? ` (client: "${l.quote}")` : '') + see;
    case 'edited':
    case 'added': return (f === 'markdown' ? ` _(${USER_LABEL[l.kind]})_` : ` (${USER_LABEL[l.kind]})`) + see;
    case 'tbc': return see;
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
  for (const f of openFields(items, projectType)) out.push({ text: missingDisplay(f, projectType), open: true, userLabel: null });
  return out;
}

export function formatChecklist(lines: readonly ChecklistLine[]): string {
  return lines.map((l) => `[ ] ${l.text}${l.userLabel ? ` (${l.userLabel})` : ''}`).join('\n');
}
