/**
 * No-invention invariant (spec §6.7): every brief and checklist line is template text, the words of a
 * Confirmed client item, or user text carrying its "Edited by you" / "Added by you" label.
 * Values are unique letter-only sentinels, so no template can contain one by accident.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildBrief, buildChecklist, formatBrief, formatChecklist } from '../../src/core/brief';
import { buildQuestions } from '../../src/core/questions';
import { FIELD_KEYS, PROJECT_TYPES, type LedgerItem } from '../../src/core/types';

type UserState = 'none' | 'edited' | 'added' | 'dismissed' | 'downgraded';
const arbRaw = fc.record({
  field: fc.constantFrom(...FIELD_KEYS),
  status: fc.constantFrom('confirmed' as const, 'unclear' as const, 'missing' as const),
  polarity: fc.constantFrom('required' as const, 'excluded' as const),
  userState: fc.constantFrom<UserState>('none', 'edited', 'added', 'dismissed', 'downgraded'),
});

type Raw = typeof arbRaw extends fc.Arbitrary<infer T> ? T : never;

function toItem(r: Raw, n: number): LedgerItem {
  const missing = r.status === 'missing';
  // Keep user states to the combinations the UI can produce.
  let userState: UserState = r.userState;
  if (userState === 'added' && !missing) userState = 'edited';
  if (userState === 'edited' && missing) userState = 'added';
  if (userState === 'downgraded' && r.status !== 'unclear') userState = 'none';
  const value = missing ? null : `zq${n}x`;
  const item: LedgerItem = {
    id: `i${n}`, field: r.field, status: r.status, reasonCode: missing ? 'not_mentioned' : r.status === 'unclear' ? 'vague_term' : 'explicit',
    reason: '', value, norm: null, polarity: missing ? 'required' : r.polarity,
    quote: missing ? null : `said zq${n}x here`, quoteSpan: null, valueSpan: null, speaker: missing ? null : 'client',
    display: missing ? `${r.field}: To be confirmed` : r.polarity === 'excluded' ? `Not wanted: zq${n}x` : `Label: zq${n}x`,
    foundBy: [], source: missing ? 'checklist' : 'client',
    verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' }, questionIds: [], history: [],
  };
  if (userState !== 'none') item.userState = userState;
  if (userState === 'edited' || userState === 'added') item.userText = `ut${n}y`;
  return item;
}

const arbLedger = fc.tuple(fc.array(arbRaw, { maxLength: 12 }), fc.constantFrom(...PROJECT_TYPES))
  .map(([raws, type]) => ({ items: raws.map(toItem), type }));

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
