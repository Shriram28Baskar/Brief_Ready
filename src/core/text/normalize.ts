/**
 * Normalisation for Layer 1 source anchoring (spec §6.2).
 *
 * Used for comparison only: the output is never shown to users. Every output char
 * records the ORIGINAL [start, end) it came from, so matches found in normalised
 * text can be mapped back to exact source offsets.
 */

/** Normalised text plus, for each output char, the original [start, end) it came from. */
export interface NormalizedText {
  text: string;
  starts: number[];
  ends: number[];
}

const WHITESPACE = /^\s$/u;

/** Characters folded to a fixed replacement before lowercasing. */
const FOLD: Readonly<Record<string, string>> = {
  '‘': "'", // ‘
  '’': "'", // ’
  '‚': "'", // ‚
  '‛': "'", // ‛
  '′': "'", // ′
  '“': '"', // “
  '”': '"', // ”
  '„': '"', // „
  '‟': '"', // ‟
  '″': '"', // ″
  '–': '-', // –
  '—': '-', // —
  '−': '-', // −
  '…': '...', // …
};

/**
 * NFKC (per code point), curly→straight quotes, dashes→'-', '…'→'...',
 * whitespace runs→' ', lowercase. Leading/trailing whitespace stays as one space.
 */
export function normalizeForMatch(input: string): NormalizedText {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let i = 0;

  while (i < input.length) {
    const cp = input.codePointAt(i) as number;
    const ch = String.fromCodePoint(cp);

    if (WHITESPACE.test(ch)) {
      const runStart = i;
      i += ch.length;
      while (i < input.length) {
        const next = String.fromCodePoint(input.codePointAt(i) as number);
        if (!WHITESPACE.test(next)) break;
        i += next.length;
      }
      text += ' ';
      starts.push(runStart);
      ends.push(i);
      continue;
    }

    const start = i;
    i += ch.length;
    const out = (FOLD[ch] ?? ch.normalize('NFKC')).toLowerCase();
    for (let k = 0; k < out.length; k++) {
      starts.push(start);
      ends.push(i);
    }
    text += out;
  }

  return { text, starts, ends };
}
