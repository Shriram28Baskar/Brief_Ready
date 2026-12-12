/** Writes the native-review sheet for the Hinglish list (Round 3 improvement 1). */
import { writeFileSync } from 'node:fs';
import { buildHinglishReviewSheet } from '../src/core/lexicon/review-sheet';

const out = 'docs/round3/HINGLISH_REVIEW.md';
writeFileSync(out, buildHinglishReviewSheet(), 'utf8');
console.log(`Wrote ${out}`);
