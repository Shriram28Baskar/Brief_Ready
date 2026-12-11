/** Random ledgers for the no-invention property tests: values are unique letter-only sentinels (zqNx), user text utNy. */
import fc from 'fast-check';
import { FIELD_KEYS, PROJECT_TYPES, type LedgerItem } from '../../src/core/types';

type UserState = 'none' | 'edited' | 'added' | 'dismissed' | 'downgraded';
const arbRaw = fc.record({
  field: fc.constantFrom(...FIELD_KEYS),
  status: fc.constantFrom('confirmed' as const, 'unclear' as const, 'missing' as const),
  polarity: fc.constantFrom('required' as const, 'excluded' as const),
  userState: fc.constantFrom<UserState>('none', 'edited', 'added', 'dismissed', 'downgraded'),
});

type Raw = typeof arbRaw extends fc.Arbitrary<infer T> ? T : never;

export function toItem(r: Raw, n: number): LedgerItem {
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

export const arbLedger = fc.tuple(fc.array(arbRaw, { maxLength: 12 }), fc.constantFrom(...PROJECT_TYPES))
  .map(([raws, type]) => ({ items: raws.map(toItem), type }));

