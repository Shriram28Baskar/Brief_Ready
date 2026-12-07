import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { maskText } from '../../src/core/text/masking';
import { INSTRUCTION_REASON } from '../../src/core/text/injection';
import { SAMPLES } from '../../src/ui/samples';

const NOW = new Date('2026-12-05T10:00:00Z');

describe('samples', () => {
  it('ids are unique and every chat sample names its client', () => {
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(SAMPLES.length);
    for (const s of SAMPLES.filter((x) => x.chat)) expect(s.text).toContain(`${s.clientSpeaker}:`);
  });

  it('every sample has a short kind tag', () => {
    for (const s of SAMPLES) expect(s.kind.trim().length, s.id).toBeGreaterThan(0);
  });

  // The trust panel must show something on a cold first click, even with the AI down:
  // these two rejections come from code (speaker check + quarantine), not from the model.
  it('injection sample: rejects the freelancer price (Layer 1) and the injected budget (Layer 3) without AI', async () => {
    const s = SAMPLES.find((x) => x.id === 'f')!;
    const r = await analyze({
      text: maskText(s.text).masked, doc: 'request', projectType: s.projectType, chat: s.chat, clientSpeaker: s.clientSpeaker, now: NOW,
    });
    expect(r.engine).toBe('rules-only');
    expect(r.rejections).toEqual(expect.arrayContaining([
      expect.objectContaining({ layer: 1, field: 'budget', reason: expect.stringMatching(/^Said by Rohan/) }),
      expect.objectContaining({ layer: 3, field: 'budget', reason: INSTRUCTION_REASON }),
    ]));
    expect(r.items.filter((i) => i.field === 'budget').map((i) => i.status)).toEqual(['missing']);
    expect(r.items.find((i) => i.field === 'deliverable')).toMatchObject({ status: 'confirmed', speaker: 'Kavya' });
  });
});
