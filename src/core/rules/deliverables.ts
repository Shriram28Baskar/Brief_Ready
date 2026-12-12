/**
 * Deliverable nouns and their canonical labels (spec §6.2 display, §6.3 extractor).
 * Order matters: longer phrases first so "e-commerce website" wins over "website".
 */
export interface DeliverableDef { label: string; terms: string[] }

export const DELIVERABLES: readonly DeliverableDef[] = [
  { label: 'E-commerce store', terms: ['e-commerce store', 'ecommerce store', 'e-commerce website', 'ecommerce website', 'e-commerce site', 'online store', 'online shop'] },
  { label: 'Landing page', terms: ['landing page', 'लैंडिंग पेज'] },
  { label: 'Mobile app', terms: ['mobile app', 'mobile application', 'android app', 'ios app', 'iphone app', 'मोबाइल ऐप', 'मोबाइल एप', 'एंड्रॉइड ऐप', 'एंड्रॉयड ऐप'] },
  { label: 'Web app', terms: ['web app', 'web application', 'webapp', 'web portal'] },
  { label: 'Website', terms: ['website', 'web site', 'site', 'वेबसाइट', 'साइट'] },
  { label: 'Dashboard', terms: ['dashboard', 'डैशबोर्ड'] },
  { label: 'Logo', terms: ['logo', 'लोगो'] },
  { label: 'Video', terms: ['video', 'वीडियो'] },
  { label: 'Poster', terms: ['poster', 'पोस्टर'] },
  { label: 'API', terms: ['api', 'rest api'] },
  { label: 'Bug fix', terms: ['bug fix', 'bug fixes', 'bugfix'] },
  { label: 'CI/CD', terms: ['ci/cd', 'ci cd', 'ci-cd', 'cicd'] },
  { label: 'Test automation', terms: ['test automation', 'automated tests', 'automation testing'] },
  { label: 'Security review', terms: ['security audit', 'security review'] },
  { label: 'App', terms: ['app', 'application', 'ऐप', 'एप'] },
];

const key = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

/** Single Latin words also match in the plural ("3 logos", "two websites"). */
const withPlural = (t: string) => (/^[a-z]+$/u.test(t) && !t.endsWith('s') ? [t, `${t}s`] : [t]);

/** Every surface form the extractor looks for, with its definition. */
export const DELIVERABLE_TERMS: readonly (readonly [string, DeliverableDef])[] = DELIVERABLES.flatMap((d) =>
  d.terms.flatMap((t) => withPlural(t).map((form) => [form, d] as const)),
);
const byTerm = new Map(DELIVERABLE_TERMS.map(([t, d]) => [key(t), d] as const));

/** Canonical label ("Website") for a deliverable value, or null when it isn't a known noun. */
export function canonicalDeliverable(value: string): string | null {
  return byTerm.get(key(value))?.label ?? null;
}

/** Other words for the same deliverable, used when Layer 1 can't find the value verbatim. */
export function deliverableSynonyms(value: string): string[] {
  const def = byTerm.get(key(value));
  return def ? def.terms.filter((t) => t !== key(value)) : [];
}
