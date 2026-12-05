import type { FieldKey } from '../types';

/** Offsets into the (masked) document text. */
export interface Found { start: number; end: number }

/**
 * A proposed fact before verification, from the rules or the AI. Its quote and value strings
 * are only search keys: Layer 1 locates them and the ledger uses text sliced by offsets.
 */
export interface Candidate {
  field: FieldKey;
  segmentId: string;
  quote: string;
  value: string;
  foundBy: Array<'rule' | 'ai'>;
  /** Exact location the rule found, so repeated words highlight the right occurrence. */
  valueHint?: Found;
  /** True when the only evidence is a vague lexicon term (creates the field's own Unclear item). */
  lexicon?: boolean;
}
