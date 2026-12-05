import type { FieldKey } from '../types';

export type LexiconCategory =
  | 'style' | 'usability' | 'urgency' | 'relative_time' | 'size'
  | 'budget' | 'reference' | 'hedge' | 'quality';

export interface LexiconEntry {
  /** Lowercase phrase; spaces match any whitespace run, '-' matches '-' or whitespace. */
  term: string;
  lang: 'en' | 'hinglish' | 'hi';
  category: LexiconCategory;
  /** Only these fields become Unclear because of this term (spec §0.1 #3). Empty = via hedge/reference rules. */
  fieldsAffected: FieldKey[];
  /**
   * false = too common to raise its own Unclear item ("some", "small business");
   * it still flags a nearby value of an affected field.
   */
  standalone: boolean;
}

export interface LexiconHit { entry: LexiconEntry; start: number; end: number }

/** Default fields per category (spec §6.4 table). */
export const CATEGORY_FIELDS: Record<LexiconCategory, FieldKey[]> = {
  style: ['design_style'],
  usability: ['features', 'design_style'],
  urgency: ['deadline'],
  relative_time: ['deadline'],
  size: ['size', 'features'],
  budget: ['budget'],
  reference: [],
  hedge: [],
  quality: ['features', 'technical_setup'],
};
