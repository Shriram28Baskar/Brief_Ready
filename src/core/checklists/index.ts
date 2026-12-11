/**
 * Per-project-type checklists (spec §6.5). Only listed fields can become Missing.
 */
import { canonicalDeliverable } from '../rules/deliverables';
import type { FieldKey, ProjectType } from '../types';

export const BASE_FIELDS: readonly FieldKey[] = [
  'deliverable', 'size', 'features', 'content_provider', 'references',
  'deadline', 'budget', 'revisions', 'definition_of_done', 'technical_setup',
];

export const CHECKLISTS: Record<ProjectType, readonly FieldKey[]> = {
  website: [...BASE_FIELDS, 'design_style'],
  mobile_app: [...BASE_FIELDS, 'platform'],
  web_app: [...BASE_FIELDS, 'audience'],
  dashboard: [...BASE_FIELDS, 'data_source', 'audience'],
  creative: [...BASE_FIELDS, 'platform', 'constraints'],
  general: [...BASE_FIELDS],
};

const GENERIC_HINTS: Record<FieldKey, string> = {
  deliverable: 'what exactly should be delivered',
  size: 'how many pages, screens or items',
  features: 'which features are needed',
  content_provider: 'who provides text, images and assets',
  design_style: 'the look and feel, ideally with examples',
  references: 'examples or competitors they like',
  deadline: 'an exact date',
  budget: 'a budget with currency',
  revisions: 'how many rounds of changes are included',
  definition_of_done: 'what "finished" means (handover, launch, sign-off)',
  technical_setup: 'tools, hosting and technical constraints',
  platform: 'where it will run or be published',
  audience: 'who will use it and with which roles',
  data_source: 'what data it uses and how it is accessed',
  responsibilities: 'who handles which tasks',
  constraints: 'limits such as licences, brand rules or compliance',
};

const TYPE_HINTS: Partial<Record<ProjectType, Partial<Record<FieldKey, string>>>> = {
  website: { size: 'number of pages or sections', technical_setup: 'CMS or static site, domain and hosting', features: 'forms, SEO, languages' },
  mobile_app: { platform: 'iOS, Android or both', size: 'number of screens', technical_setup: 'login/backend and store publishing', features: 'push notifications and core flows' },
  web_app: { audience: 'user roles', technical_setup: 'auth, backend and hosting', features: 'integrations' },
  dashboard: { data_source: 'what data and how it is accessed', audience: 'who views it and permissions', features: 'which metrics and refresh frequency', technical_setup: 'tool, e.g. Power BI' },
  creative: { platform: 'where it will be posted', content_provider: 'footage and assets', size: 'length and format', constraints: 'music and licences' },
};

const RETAIL_FEATURES_HINT = 'online store with cart and payments, or a site that only shows products';

/** Short prompt explaining what to ask for a Missing field. `retail`: see `isRetailContext`. */
export function missingHint(type: ProjectType, field: FieldKey, retail = false): string {
  if (retail && type === 'website' && field === 'features') return RETAIL_FEATURES_HINT;
  return TYPE_HINTS[type]?.[field] ?? GENERIC_HINTS[field];
}

const RETAIL_RE =
  /(?<![\p{L}\p{M}\p{N}])(?:shops?|(?<!(?:app|play)\s+)stores?|boutique|clothing|clothes|apparel|fashion|brand|products?|sell|selling|catalogu?e|jewell?e?ry|dukaa?n)(?![\p{L}\p{M}\p{N}])/iu;

/**
 * Whether the client's own quoted words mention selling or a brand ("my clothing brand", "our shop").
 * Only sharpens which question is asked; it never creates or changes a fact.
 */
export function isRetailContext(items: readonly { source: string; status: string; quote: string | null }[]): boolean {
  return items.some((i) => i.source === 'client' && i.status !== 'missing' && !!i.quote && RETAIL_RE.test(i.quote));
}

const LABEL_TYPE: Record<string, ProjectType> = {
  Website: 'website', 'Landing page': 'website', 'E-commerce store': 'website',
  'Mobile app': 'mobile_app', App: 'mobile_app',
  'Web app': 'web_app', API: 'web_app',
  Dashboard: 'dashboard',
  Logo: 'creative', Video: 'creative', Poster: 'creative',
};
const TOOL_TYPE: [RegExp, ProjectType][] = [
  [/^(power ?bi|tableau|excel)$/iu, 'dashboard'],
  [/^(wordpress|shopify|wix|webflow)$/iu, 'website'],
  [/^(flutter|react native|android|ios)$/iu, 'mobile_app'],
];

interface TypedItem { field: FieldKey; value: string | null; polarity: 'required' | 'excluded' }

/** Auto-detects the project type: first wanted deliverable, then known tools, else general. */
export function detectProjectType(items: readonly TypedItem[]): ProjectType {
  for (const it of items) {
    if (it.field !== 'deliverable' || it.polarity !== 'required' || !it.value) continue;
    const label = canonicalDeliverable(it.value);
    if (label && LABEL_TYPE[label]) return LABEL_TYPE[label];
  }
  for (const it of items) {
    if ((it.field !== 'technical_setup' && it.field !== 'platform') || it.polarity !== 'required' || !it.value) continue;
    const hit = TOOL_TYPE.find(([re]) => re.test(it.value!.trim()));
    if (hit) return hit[1];
  }
  return 'general';
}

interface DeliverableItem extends TypedItem { status: string }

/** Too general to add a second deliverable: "a site for our app launch" is not a request for an app. */
const NOT_A_SECOND_TYPE = new Set(['App']);

/**
 * Every type the request covers (Round 3, I2.a): `primary` first, then each other type backed by
 * a wanted, Confirmed or Unclear client deliverable, in the order the client named them. Never
 * guessed: a type with no deliverable item behind it is not added.
 */
export function detectProjectTypes(items: readonly DeliverableItem[], primary: ProjectType): ProjectType[] {
  const out: ProjectType[] = [primary];
  for (const it of items) {
    if (it.field !== 'deliverable' || it.polarity !== 'required' || !it.value) continue;
    if (it.status !== 'confirmed' && it.status !== 'unclear') continue;
    const label = canonicalDeliverable(it.value);
    if (!label || NOT_A_SECOND_TYPE.has(label)) continue;
    const type = LABEL_TYPE[label];
    if (type && !out.includes(type)) out.push(type);
  }
  return out;
}

/** One checklist for all the request's types: the union, primary's fields first, each field once. */
export function checklistFor(types: readonly ProjectType[]): FieldKey[] {
  return [...new Set(types.flatMap((t) => CHECKLISTS[t]))];
}

/** The fields only `type` brings to the checklist (removing its "Also:" chip drops these). */
export function fieldsOnlyFrom(types: readonly ProjectType[], type: ProjectType): FieldKey[] {
  const others = new Set(checklistFor(types.filter((t) => t !== type)));
  return CHECKLISTS[type].filter((f) => !others.has(f));
}

/** The type whose checklist a field comes from: the first of `types` that lists it. */
export function typeForField(types: readonly ProjectType[], field: FieldKey): ProjectType {
  return types.find((t) => CHECKLISTS[t].includes(field)) ?? types[0];
}

/**
 * The types still in play: the primary always; a secondary unless the user removed it, i.e. every
 * Missing point only it brought is dismissed ("not needed"). Derived from the ledger, so it is saved
 * with the session and undone with Restore.
 */
export function activeProjectTypes(
  items: readonly { field: FieldKey; status: string; userState?: string }[], types: readonly ProjectType[],
): ProjectType[] {
  return types.filter((t, k) => {
    if (k === 0) return true;
    const only = fieldsOnlyFrom(types, t);
    const xs = items.filter((i) => i.status === 'missing' && only.includes(i.field));
    return !(xs.length > 0 && xs.every((i) => i.userState === 'dismissed'));
  });
}
