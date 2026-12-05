import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildRuns } from '../../src/ui/highlight';

describe('buildRuns', () => {
  it('splits text into plain and marked runs', () => {
    expect(buildRuns(10, [{ id: 'a', start: 2, end: 5 }])).toEqual([
      { start: 0, end: 2, ids: [], inQuote: false },
      { start: 2, end: 5, ids: ['a'], inQuote: false },
      { start: 5, end: 10, ids: [], inQuote: false },
    ]);
  });

  it('handles overlapping marks ("ek logo" size and "logo" deliverable)', () => {
    expect(buildRuns(7, [{ id: 'size', start: 0, end: 7 }, { id: 'del', start: 3, end: 7 }])).toEqual([
      { start: 0, end: 3, ids: ['size'], inQuote: false },
      { start: 3, end: 7, ids: ['size', 'del'], inQuote: false },
    ]);
  });

  it('marks the focused quote context', () => {
    const runs = buildRuns(20, [{ id: 'a', start: 5, end: 8 }], { start: 2, end: 12 });
    expect(runs.map((r) => [r.start, r.end, r.inQuote, r.ids.join()])).toEqual([
      [0, 2, false, ''], [2, 5, true, ''], [5, 8, true, 'a'], [8, 12, true, ''], [12, 20, false, ''],
    ]);
  });

  it('ignores empty or out-of-range marks', () => {
    expect(buildRuns(5, [{ id: 'x', start: 3, end: 3 }, { id: 'y', start: -2, end: 99 }])).toEqual([{ start: 0, end: 5, ids: ['y'], inQuote: false }]);
    expect(buildRuns(0, [])).toEqual([]);
  });

  it('property: runs tile the text exactly and each run has the marks that cover it', () => {
    const mark = fc.tuple(fc.nat(50), fc.nat(50)).map(([a, b]) => ({ id: '', start: Math.min(a, b), end: Math.max(a, b) }));
    fc.assert(
      fc.property(fc.nat(50), fc.array(mark, { maxLength: 8 }), (len, marks) => {
        const withIds = marks.map((m, i) => ({ ...m, id: `m${i}` }));
        const runs = buildRuns(len, withIds);
        let pos = 0;
        for (const r of runs) {
          expect(r.start).toBe(pos);
          expect(r.end).toBeGreaterThan(r.start);
          for (const m of withIds) expect(r.ids.includes(m.id)).toBe(m.start <= r.start && m.end >= r.end && m.end > m.start);
          pos = r.end;
        }
        expect(pos).toBe(len);
      }),
    );
  });
});
