import { describe, expect, it } from 'vitest';
import { buildFillPayload, type FillPayload } from '../../src/core/fill';
import { fillFragment, fillUrl, newFillRef, readFillFragment } from '../../src/ui/fill-link';

const P: FillPayload = {
  v: 1, ref: 'K7Q2XA', lang: 'hinglish', project: 'Website',
  confirmed: ['Deliverable: Website', 'Style: "सुंदर" ₹ — कुछ'],
  questions: [{ n: 1, field: 'budget', text: 'Aapka budget kitna hai?', priority: 'P1' }],
};

const b64 = (s: string) => Buffer.from(s).toString('base64url');

describe('client link URL', () => {
  it('round-trips compressed, keeps Unicode, and stays short', async () => {
    const url = await fillUrl('https://briefready.example', P);
    expect(url.startsWith('https://briefready.example/fill#1z')).toBe(true);
    expect(await readFillFragment(new URL(url).hash)).toEqual({ ok: true, payload: P });
    expect(url.length).toBeLessThan(600);
  });

  it('reads the uncompressed form too', async () => {
    expect(await readFillFragment(`#1j${b64(JSON.stringify(P))}`)).toEqual({ ok: true, payload: P });
  });

  it('refuses broken links without throwing', async () => {
    const good = await fillFragment(P);
    for (const h of ['', '#', '#1z', '#2z' + good.slice(2), '#1z' + good.slice(2, -6), '#1z@@@', '#1j' + b64('{"v":1}'), '#' + 'A'.repeat(20_000), '#1j' + b64('\uFFFF'.repeat(3))]) {
      expect(await readFillFragment(h)).toEqual({ ok: false, error: 'bad_link' });
    }
  });

  it('stops a decompression bomb before it is parsed', async () => {
    const huge = new TextEncoder().encode(' '.repeat(5_000_000));
    const z = new Uint8Array(await new Response(new Blob([huge]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    expect(z.length).toBeLessThan(12_000);
    expect(await readFillFragment(`#1z${Buffer.from(z).toString('base64url')}`)).toEqual({ ok: false, error: 'bad_link' });
  });

  it('refs are 6 unambiguous characters', () => {
    for (let k = 0; k < 50; k++) expect(newFillRef()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/u);
  });
});

describe('buildFillPayload', () => {
  it('takes the selected questions in order, the user\'s edit if any, and one-line confirmed lines', () => {
    const q = (field: 'budget' | 'size' | 'deadline', selected: boolean, priority: 'P1' | 'P2', userText?: string) =>
      ({ field, priority, selected, text: { en: `en ${field}?`, hinglish: `hi ${field}?` }, ...(userText ? { userText } : {}) });
    const p = buildFillPayload(['Deliverable: Website', 'Deliverable: Website', 'Pages:\n5'], 'Website',
      [q('budget', true, 'P1'), q('size', false, 'P1'), q('deadline', true, 'P2', 'When  exactly?')], 'en', 'AB12CD');
    expect(p.confirmed).toEqual(['Deliverable: Website', 'Pages: 5']);
    expect(p.questions).toEqual([
      { n: 1, field: 'budget', text: 'en budget?', priority: 'P1' },
      { n: 2, field: 'deadline', text: 'When exactly?', priority: 'P2' },
    ]);
  });
});
