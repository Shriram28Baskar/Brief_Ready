import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mixToMono, speechThreads } from '../../src/ui/transcribe/audio';

describe('mixToMono', () => {
  it('averages channels and pads the shorter one with silence', () => {
    expect([...mixToMono([Float32Array.of(1, 0.5, 0), Float32Array.of(0, 0.5)])]).toEqual([0.5, 0.5, 0]);
  });
  it('one channel is returned as is; none gives empty', () => {
    const a = Float32Array.of(0.1, 0.2);
    expect(mixToMono([a])).toBe(a);
    expect(mixToMono([]).length).toBe(0);
  });
  it('property: stays within [-1, 1] and keeps the longest length', () => {
    const ch = fc.array(fc.float({ min: -1, max: 1, noNaN: true }), { maxLength: 50 }).map((xs) => Float32Array.from(xs));
    fc.assert(fc.property(fc.array(ch, { minLength: 1, maxLength: 4 }), (chs) => {
      const out = mixToMono(chs);
      expect(out.length).toBe(Math.max(...chs.map((c) => c.length)));
      for (const v of out) expect(Math.abs(v)).toBeLessThanOrEqual(1.000001);
    }));
  });
});

describe('speechThreads', () => {
  it('single-threaded without cross-origin isolation; up to 4, leaving a core spare, with it', () => {
    expect(speechThreads(false, 16)).toBe(1);
    expect(speechThreads(true, 16)).toBe(4);
    expect(speechThreads(true, 4)).toBe(3);
    expect(speechThreads(true, 1)).toBe(1);
    expect(speechThreads(true, undefined)).toBe(1);
  });
});
