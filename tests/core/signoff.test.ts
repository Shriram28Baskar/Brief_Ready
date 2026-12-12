import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeReply } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import { acceptChange, agreedScope } from '../../src/core/scope';
import { sha256Hex } from '../../src/core/sha256';
import { buildSignOffDoc, lockCode, SIGNOFF_TITLE } from '../../src/core/signoff';
import type { ScopeAgreement } from '../../src/core/types';
import { arbLedger } from './arb-ledger';

const NOW = new Date('2026-12-12T10:00:00Z');
const AT = NOW.toISOString();
const REQUEST = 'Need a website with 5 pages for my bakery by 20 Dec 2026, budget ₹25,000. No logo needed.';

const docText = (d: NonNullable<ReturnType<typeof buildSignOffDoc>>) =>
  [d.title, d.project, d.agreedLine, ...d.sections.flatMap((s) => [s.title, ...s.lines.map((l) => `${l.text} ${l.quote ?? ''}`)]),
    ...d.acceptedChanges.map((c) => c.display), ...d.pendingChanges.map((c) => c.display), ...d.open, d.lockCode, d.footer].join('\n');

describe('sha256Hex (FIPS 180-4 test vectors)', () => {
  it('matches the standard vectors, including multi-block and UTF-8 input', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(sha256Hex('a'.repeat(1000))).toBe('41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');
  });

  it('agrees with node:crypto on random Unicode text (property)', () => {
    fc.assert(fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (t) => {
      expect(sha256Hex(t)).toBe(createHash('sha256').update(t, 'utf8').digest('hex'));
    }), { numRuns: 300 });
  });
});

describe('Scope-Locked Sign-Off', () => {
  it('is only built once the scope is agreed', async () => {
    const r = await analyze({ text: REQUEST, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    expect(buildSignOffDoc({ state: 'draft' }, r.items, r.projectType, [], '12 Dec 2026')).toBeNull();
    expect(buildSignOffDoc({ state: 'sent', sentAt: AT }, r.items, r.projectType, [], '12 Dec 2026')).toBeNull();
  });

  it('client agreement: quotes the client\'s yes, lists the agreed points, the open points and a lock code', async () => {
    const r = await analyze({ text: REQUEST, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const a: ScopeAgreement = { state: 'agreed', by: 'client', agreedAt: AT, agreedQuote: 'haan theek hai', agreedSpan: { doc: 'reply-1', start: 0, end: 14 }, baseline: agreedScope(r.items) };
    const d = buildSignOffDoc(a, r.items, r.projectType, [], '12 Dec 2026')!;
    expect(d.title).toBe(SIGNOFF_TITLE);
    expect(d.agreedLine).toBe('Agreed by the client on 12 Dec 2026 (client: "haan theek hai")');
    const text = docText(d);
    expect(text).toContain('Pages: 5 pages');
    expect(text).toContain('Budget: ₹25,000');
    expect(text).toContain('Not wanted: logo');
    expect(text).not.toContain('To be confirmed');
    expect(d.open.length).toBeGreaterThan(0);
    expect(d.lockCode).toMatch(/^[0-9a-f]{12}$/u);
  });

  it('marked by the freelancer: never says the client agreed', async () => {
    const r = await analyze({ text: REQUEST, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const d = buildSignOffDoc({ state: 'agreed', by: 'user', agreedAt: AT, baseline: agreedScope(r.items) }, r.items, r.projectType, [], '12 Dec 2026')!;
    expect(d.agreedLine).toBe('Marked as agreed by the freelancer on 12 Dec 2026');
    expect(d.agreedLine).not.toMatch(/client/u);
  });

  it('lists accepted and pending change requests, and the lock code changes when one is accepted', async () => {
    const r = await analyze({ text: REQUEST, doc: 'request', projectType: 'auto', chat: false, now: NOW });
    const baseline = agreedScope(r.items);
    const reply = await analyze({ text: 'Also make it 8 pages, and add a blog.', doc: 'reply-1', projectType: 'website', chat: false, now: NOW });
    const merged = mergeReply(r.items, reply.items, 'reply-1', AT, { baseline });
    const requests = merged.changes.filter((c) => c.kind === 'change_request');
    expect(requests.length).toBeGreaterThan(0);
    const a: ScopeAgreement = { state: 'agreed', by: 'user', agreedAt: AT, baseline };
    const before = buildSignOffDoc(a, merged.items, 'website', [{ doc: 'reply-1', changes: merged.changes }], 'x')!;
    expect(before.pendingChanges.length).toBe(requests.length);
    expect(before.acceptedChanges).toEqual([]);
    const acc = acceptChange(merged.items, baseline, requests[0], AT);
    const after = buildSignOffDoc({ ...a, baseline: acc.baseline }, acc.items, 'website',
      [{ doc: 'reply-1', changes: merged.changes, accepted: [acc.record] }], 'x')!;
    expect(after.acceptedChanges.map((c) => c.field)).toEqual([requests[0].field]);
    expect(after.pendingChanges.length).toBe(requests.length - 1);
    expect(after.lockCode).not.toBe(before.lockCode);
  });

  it('lock code ignores order and ids, and changes with any value', () => {
    fc.assert(fc.property(arbLedger, ({ items }) => {
      const scope = agreedScope(items);
      expect(lockCode([...scope].reverse().map((i, k) => ({ ...i, id: `other${k}` })))).toBe(lockCode(scope));
      if (scope.length > 0) {
        const changed = scope.map((i, k) => (k === 0 ? { ...i, value: `${i.value ?? ''}!`, userText: i.userText ? `${i.userText}!` : undefined } : i));
        expect(lockCode(changed)).not.toBe(lockCode(scope));
      }
    }));
  });

  it('property: only agreed client words, labelled user text and template text appear', () => {
    fc.assert(fc.property(arbLedger, ({ items, type }) => {
      const a: ScopeAgreement = { state: 'agreed', by: 'user', agreedAt: AT, baseline: agreedScope(items) };
      const text = docText(buildSignOffDoc(a, items, type, [], 'x')!);
      for (const i of items) {
        const agreed = i.userState !== 'dismissed' && (i.status === 'confirmed' || i.userText !== undefined);
        if (!agreed || i.userText !== undefined) expect(text).not.toContain(`zq${i.id.slice(1)}x`);
      }
    }));
  });
});
