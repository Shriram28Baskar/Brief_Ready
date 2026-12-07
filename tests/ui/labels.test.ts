import { describe, expect, it } from 'vitest';
import type { LedgerItem } from '../../src/core/types';
import { layerLabel, levelBadge } from '../../src/ui/labels';

const withLevel = (level: LedgerItem['verification']['level']) => ({ verification: { level } }) as LedgerItem;

describe('plain-language check labels (F7)', () => {
  it('names who found a note without the build vocabulary', () => {
    expect(levelBadge(withLevel('rule-detected'))).toBe('Found by a rule');
    expect(levelBadge(withLevel('ai-verified'))).toBe('AI-found, verified');
    expect(levelBadge(withLevel('rule-checked'))).toBe('Checked by rules');
    expect(levelBadge(withLevel('none'))).toBeNull();
  });

  it('labels a rejection by what was wrong, keeping the layer number for the how-it-works path', () => {
    expect(layerLabel(1)).toBe('Not the client’s words · layer 1');
    expect(layerLabel(2)).toBe('Not supported by the text · layer 2');
    expect(layerLabel(3)).toBe('Failed a context check · layer 3');
  });
});
