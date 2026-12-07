/**
 * Display templates (spec §6.2 "Display text"). The only free text is the client's own
 * value; everything else is fixed template text, which keeps the no-invention property.
 */
import { canonicalDeliverable } from './rules/deliverables';
import type { FieldKey, Norm, ProjectType } from './types';

export const FIELD_LABELS: Record<FieldKey, string> = {
  deliverable: 'Deliverable',
  size: 'Size',
  features: 'Features',
  content_provider: 'Content',
  design_style: 'Style',
  references: 'References',
  deadline: 'Deadline',
  budget: 'Budget',
  revisions: 'Revisions',
  definition_of_done: 'Definition of done',
  technical_setup: 'Technical setup',
  platform: 'Platform',
  audience: 'Audience',
  data_source: 'Data source',
  responsibilities: 'Responsibilities',
  constraints: 'Constraints',
};

export const TO_BE_CONFIRMED = 'To be confirmed';

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: 'Website',
  mobile_app: 'Mobile app',
  web_app: 'Web app',
  dashboard: 'Dashboard/data',
  creative: 'Video/design',
  general: 'Other',
};

const UNIT_LABELS: Record<string, string> = {
  page: 'Pages', screen: 'Screens', section: 'Sections', video: 'Videos', logo: 'Logos', poster: 'Posters',
};
const SIZE_LABEL_BY_TYPE: Partial<Record<ProjectType, string>> = { website: 'Pages', mobile_app: 'Screens' };

/** The display without its leading "Label: ", for rows that already print the field label. */
export function withoutFieldLabel(field: FieldKey, display: string): string {
  const labels = field === 'size' ? [FIELD_LABELS.size, ...Object.values(UNIT_LABELS)] : [FIELD_LABELS[field]];
  const prefix = labels.map((l) => `${l}: `).find((p) => display.startsWith(p));
  return prefix ? display.slice(prefix.length) : display;
}

export function displayFor(field: FieldKey, value: string, norm: Norm | null, polarity: 'required' | 'excluded'): string {
  if (polarity === 'excluded') return `Not wanted: ${value}`;
  if (field === 'deliverable') return `${FIELD_LABELS.deliverable}: ${canonicalDeliverable(value) ?? value}`;
  if (field === 'size' && norm?.kind === 'count') return `${UNIT_LABELS[norm.unit] ?? FIELD_LABELS.size}: ${value}`;
  return `${FIELD_LABELS[field]}: ${value}`;
}

/** The label an open field is shown with ("Pages" for a website's size). */
export function openFieldLabel(field: FieldKey, type: ProjectType): string {
  return field === 'size' ? SIZE_LABEL_BY_TYPE[type] ?? FIELD_LABELS.size : FIELD_LABELS[field];
}

export function missingDisplay(field: FieldKey, type: ProjectType): string {
  return `${openFieldLabel(field, type)}: ${TO_BE_CONFIRMED}`;
}
