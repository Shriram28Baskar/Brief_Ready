/** UI microcopy for statuses, badges, engines and project types. Text, never colour alone. */
import type { AnalysisResult, LedgerItem, ProjectType, Status } from '@/core/types';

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

export const TYPE_LABEL: Record<ProjectType, string> = {
  website: 'Website',
  mobile_app: 'Mobile app',
  web_app: 'Web app',
  dashboard: 'Dashboard/data',
  creative: 'Video/design',
  general: 'Other',
};

export function levelBadge(item: LedgerItem): string | null {
  switch (item.verification.level) {
    case 'rule-detected': return 'rule-detected';
    case 'ai-verified': return 'AI + verified';
    case 'rule-checked': return 'rule-checked';
    case 'none': return null;
  }
}

export function engineLabel(engine: AnalysisResult['engine']): string {
  switch (engine) {
    case 'gemini': return 'Gemini';
    case 'groq': return 'Groq';
    case 'replay': return 'Sample · recorded AI';
    case 'rules-only': return 'Rules only';
  }
}

export function countsLine(items: readonly LedgerItem[]): string {
  return STATUS_ORDER.map((s) => `${items.filter((i) => i.status === s).length} ${STATUS_META[s].plural}`).join(' · ');
}
