import { describe, expect, it } from 'vitest';
import { INSTRUCTION_REASON } from '../../src/core/text/injection';
import type { Rejection } from '../../src/core/types';
import { blockedSummary } from '../../src/ui/TrustBanner';

const rej = (layer: Rejection['layer'], reason = 'x'): Rejection => ({ field: 'budget', quote: null, value: null, layer, reason });

describe('blockedSummary', () => {
  it('is null when nothing was rejected', () => {
    expect(blockedSummary([])).toBeNull();
  });

  it('names a single rejection in plain words', () => {
    expect(blockedSummary([rej(1)])).toBe('1 suggestion was blocked before it reached your brief: 1 not the client’s own words.');
  });

  it('groups by reason, in layer order, with the instruction reason named', () => {
    const s = blockedSummary([rej(3, INSTRUCTION_REASON), rej(1), rej(1), rej(2)]);
    expect(s).toBe(
      '4 suggestions were blocked before they reached your brief: 2 not the client’s own words, 1 not supported by the text, 1 instruction aimed at the tool.',
    );
  });

  it('counts a layer 3 rejection with another reason as a failed context check', () => {
    expect(blockedSummary([rej(3, 'something else')])).toContain('1 failed a context check');
  });
});
