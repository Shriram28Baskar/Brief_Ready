/**
 * No-invention invariant (spec §6.7): every brief and checklist line is template text, the words of a
 * Confirmed client item, or user text carrying its "Edited by you" / "Added by you" label.
 * Values are unique letter-only sentinels, so no template can contain one by accident.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildBrief, buildChecklist, formatBrief, formatChecklist } from '../../src/core/brief';
import { buildQuestions } from '../../src/core/questions';
import { arbLedger } from './arb-ledger';

describe('brief no-invention property', () => {
  it('only Confirmed client words and labelled user text reach the brief and checklist', () => {
    fc.assert(
      fc.property(arbLedger, ({ items, type }) => {
        const questions = buildQuestions(items, type);
        const brief = buildBrief(items, type, questions);
        const outputs = [
          ...(['markdown', 'plain', 'whatsapp'] as const).map((f) => formatBrief(brief, f, '')),
          formatChecklist(buildChecklist(items, type)),
        ];
        // "Not wanted" items, edited or not, are never things to build.
        const checklistText = outputs.at(-1)!;
        for (const i of items.filter((x) => x.polarity === 'excluded')) {
          expect(checklistText).not.toContain(`zq${i.id.slice(1)}x`);
          if (i.userText) expect(checklistText).not.toContain(i.userText);
        }
        for (const out of outputs) {
          for (const line of out.split('\n')) {
            for (const i of items) {
              const sentinel = `zq${i.id.slice(1)}x`;
              const allowed = i.status === 'confirmed' && i.userState !== 'dismissed' && i.userText === undefined;
              if (!allowed) expect(line, `${i.id} ${i.status} ${i.userState ?? ''}`).not.toContain(sentinel);
              if (i.userText && line.includes(i.userText)) {
                const label = i.userState === 'added' ? 'Added by you' : 'Edited by you';
                expect(line).toContain(label);
                expect(i.userState).not.toBe('dismissed');
              }
            }
            // Nothing else from the ledger: strip allowed sentinels and user text, no sentinel fragments remain.
            const rest = line.replace(/zq\d+x|ut\d+y/gu, '');
            expect(rest).not.toMatch(/zq|ut\d/u);
          }
        }
      }),
      { numRuns: 300 },
    );
    // ~1.2 s alone; with every test file running in parallel it once passed 5 s (Vitest's default).
  }, 20_000);
});
