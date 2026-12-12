/**
 * Native-speaker review of the Hinglish and Devanagari word list and question wording (Round 3
 * improvement 1, Round 2 PDF §12). Filled in only from a signed sheet returned by a native speaker
 * who did not write the list (docs/round3/HINGLISH_REVIEW.md). Never set by the authors or an AI.
 */
export interface NativeReview { by: string; on: string; terms: number; changes: number }

export const HINGLISH_REVIEW: NativeReview | null = null;
