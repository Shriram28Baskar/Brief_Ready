/**
 * Inter-rater agreement on the held-out labels. Pure functions, unit-tested.
 * Each labelled request is reduced to one category per field so a second labeller can fill in a
 * simple sheet (see eval/second-labels/README.md) without knowing the first labeller's labels.
 */
import type { Label } from './cases';

export const FIELDS = [
  'deliverable', 'size', 'features', 'content_provider', 'design_style', 'references',
  'deadline', 'budget', 'revisions', 'definition_of_done', 'technical_setup',
] as const;
export type AgreementField = (typeof FIELDS)[number];
export type Category = 'confirmed' | 'unclear' | 'missing' | 'not_wanted';
export const CATEGORIES: readonly Category[] = ['confirmed', 'unclear', 'missing', 'not_wanted'];
export type Collapsed = Record<AgreementField, Category>;

/**
 * One category per field. unclear if any required part of the field is unclear; otherwise confirmed
 * if any required part is confirmed; otherwise not_wanted if the client only excluded something;
 * otherwise missing.
 */
export function collapseLabel(label: Label): Collapsed {
  const out = {} as Collapsed;
  for (const f of FIELDS) {
    const entries = label.expected.filter((e) => e.field === f);
    const required = entries.filter((e) => e.status !== 'missing' && (e.polarity ?? 'required') === 'required');
    const excluded = entries.filter((e) => e.status !== 'missing' && e.polarity === 'excluded');
    out[f] = required.some((e) => e.status === 'unclear') ? 'unclear'
      : required.length > 0 ? 'confirmed'
        : excluded.length > 0 ? 'not_wanted'
          : 'missing';
  }
  return out;
}

/** Cohen's kappa for two raters over the same items; null when it is undefined (no items, or chance agreement is 1). */
export function cohenKappa(pairs: readonly (readonly [Category, Category])[]): number | null {
  const n = pairs.length;
  if (n === 0) return null;
  const po = pairs.filter(([a, b]) => a === b).length / n;
  let pe = 0;
  for (const c of CATEGORIES) {
    const pa = pairs.filter(([a]) => a === c).length / n;
    const pb = pairs.filter(([, b]) => b === c).length / n;
    pe += pa * pb;
  }
  if (pe === 1) return null;
  return Math.round(((po - pe) / (1 - pe)) * 1e6) / 1e6;
}

export interface Disagreement { id: string; field: AgreementField; first: Category; second: Category }
export interface AgreementResult {
  cases: number;
  fields: number;
  agreed: number;
  percent: number | null;
  kappa: number | null;
  disagreements: Disagreement[];
}

export function agreement(first: Record<string, Collapsed>, second: Record<string, Collapsed>): AgreementResult {
  const ids = Object.keys(first).filter((id) => id in second).sort();
  const pairs: [Category, Category][] = [];
  const disagreements: Disagreement[] = [];
  for (const id of ids) {
    for (const f of FIELDS) {
      pairs.push([first[id][f], second[id][f]]);
      if (first[id][f] !== second[id][f]) disagreements.push({ id, field: f, first: first[id][f], second: second[id][f] });
    }
  }
  const agreed = pairs.length - disagreements.length;
  return {
    cases: ids.length,
    fields: pairs.length,
    agreed,
    percent: pairs.length ? Math.round((agreed / pairs.length) * 1000) / 10 : null,
    kappa: cohenKappa(pairs),
    disagreements,
  };
}
