/** UI microcopy for statuses, badges, engines and project types. Text, never colour alone. */
import { PROJECT_TYPE_LABELS } from '@/core/display';
import type { AnalysisResult, LedgerItem, ProjectType, Rejection, Status } from '@/core/types';

export const STATUS_META: Record<Status, { label: string; icon: string; plural: string }> = {
  confirmed: { label: 'Confirmed', icon: '✓', plural: 'Confirmed' },
  unclear: { label: 'Unclear', icon: '?', plural: 'Unclear' },
  missing: { label: 'Missing', icon: '○', plural: 'Missing' },
};

export const STATUS_ORDER: readonly Status[] = ['confirmed', 'unclear', 'missing'];

export const TYPE_CHIPS: readonly { value: ProjectType | 'auto'; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'website', label: 'Website' },
  { value: 'mobile_app', label: 'Mobile app' },
  { value: 'web_app', label: 'Web app' },
  { value: 'dashboard', label: 'Dashboard/data' },
  { value: 'creative', label: 'Video/design' },
  { value: 'general', label: 'Other' },
];

export const TYPE_LABEL: Record<ProjectType, string> = PROJECT_TYPE_LABELS;

export function levelBadge(item: LedgerItem): string | null {
  switch (item.verification.level) {
    case 'rule-detected': return 'Found by a rule';
    case 'ai-verified': return 'AI-found, verified';
    case 'rule-checked': return 'Checked by rules';
    case 'none': return null;
  }
}

/** A rejection by what was wrong; the layer number stays for readers of the "how it works" docs. */
export function layerLabel(layer: Rejection['layer']): string {
  switch (layer) {
    case 1: return 'Not the client’s words · layer 1';
    case 2: return 'Not supported by the text · layer 2';
    case 3: return 'Failed a context check · layer 3';
  }
}

export function engineLabel(engine: AnalysisResult['engine']): string {
  switch (engine) {
    case 'gemini': return 'Gemini';
    case 'claude': return 'Claude (backup)';
    case 'groq': return 'Groq';
    case 'replay': return 'Sample · recorded AI';
    case 'rules-only': return 'Rules only';
  }
}

export function countsLine(items: readonly LedgerItem[]): string {
  return STATUS_ORDER.map((s) => `${items.filter((i) => i.status === s).length} ${STATUS_META[s].plural}`).join(' · ');
}
