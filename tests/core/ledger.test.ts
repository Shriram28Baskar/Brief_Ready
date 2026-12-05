import { describe, expect, it } from 'vitest';
import { dismissItem, downgradeItem, editItem, isActive, MAX_USER_TEXT, restoreItem, revertItem } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import { DOWNGRADE_REASON } from '../../src/core/rules/status';
import type { LedgerItem } from '../../src/core/types';

const AT = '2026-12-05T12:00:00.000Z';
const A = await analyze({ text: 'Build a modern website quickly.', doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-05T10:00:00Z') });
const deepFreeze = (i: LedgerItem) => Object.freeze({ ...i, history: Object.freeze([...i.history]) }) as LedgerItem;
const get = (field: string) => deepFreeze(A.items.find((i) => i.field === field)!);

const ok = (r: ReturnType<typeof editItem>) => {
  if (!r.ok) throw new Error(r.error);
  return r.item;
};

describe('editItem', () => {
  it('a Confirmed item keeps its status and becomes Edited by you', () => {
    const before = get('deliverable');
    const after = ok(editItem(before, '  Landing page ', AT));
    expect(after).toMatchObject({ status: 'confirmed', userState: 'edited', userText: 'Landing page', value: before.value, quote: before.quote });
    expect(after.history.at(-1)).toEqual({ at: AT, kind: 'edited', note: 'Landing page' });
  });
  it('a Missing item stays Missing and becomes Added by you', () => {
    expect(ok(editItem(get('budget'), '₹30k', AT))).toMatchObject({ status: 'missing', userState: 'added', userText: '₹30k' });
  });
  it('refuses empty and whitespace-only text', () => {
    expect(editItem(get('budget'), ' \n\t ', AT)).toEqual({ ok: false, error: 'empty' });
  });
  it(`refuses text over ${MAX_USER_TEXT} characters`, () => {
    expect(editItem(get('budget'), 'x'.repeat(MAX_USER_TEXT + 1), AT)).toEqual({ ok: false, error: 'too_long' });
    expect(editItem(get('budget'), 'x'.repeat(MAX_USER_TEXT), AT).ok).toBe(true);
  });
});

describe('dismissItem', () => {
  it('marks any item dismissed without changing its status', () => {
    for (const f of ['deliverable', 'design_style', 'budget']) {
      const before = get(f);
      const after = ok(dismissItem(before, AT));
      expect(after).toMatchObject({ status: before.status, userState: 'dismissed' });
      expect(after.history.at(-1)).toEqual({ at: AT, kind: 'dismissed' });
      expect(isActive(after)).toBe(false);
    }
    expect(isActive(get('budget'))).toBe(true);
  });
});

describe('downgradeItem', () => {
  it('a Confirmed item becomes Unclear, marked by you', () => {
    const after = ok(downgradeItem(get('deliverable'), AT));
    expect(after).toMatchObject({ status: 'unclear', reasonCode: 'user_edited', reason: DOWNGRADE_REASON, userState: 'downgraded' });
    expect(DOWNGRADE_REASON).toBe('Marked Unclear by you.');
    expect(after.history.at(-1)).toEqual({ at: AT, kind: 'status_changed', from: 'confirmed', to: 'unclear', note: 'downgraded by user' });
  });
  it('is not allowed on Unclear or Missing items', () => {
    expect(downgradeItem(get('design_style'), AT)).toEqual({ ok: false, error: 'not_allowed' });
    expect(downgradeItem(get('budget'), AT)).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe('revertItem', () => {
  it('restores the original and records the undo', () => {
    const original = get('deliverable');
    const changed = ok(editItem(ok(downgradeItem(original, AT)), 'Landing page', AT));
    const back = revertItem(changed, original, AT);
    const { history, ...rest } = back;
    const { history: h0, ...orig } = original;
    expect(rest).toEqual(orig);
    expect(back.userState).toBeUndefined();
    expect(back.userText).toBeUndefined();
    expect(history).toEqual([...h0, ...changed.history.slice(h0.length), { at: AT, kind: 'undone' }]);
  });
});

describe('restoreItem', () => {
  it('undoes only the dismissal, keeping earlier edits', () => {
    const edited = ok(dismissItem(ok(editItem(get('budget'), '₹30k', AT)), AT));
    expect(restoreItem(edited, AT)).toMatchObject({ userState: 'added', userText: '₹30k', status: 'missing' });
    const down = ok(dismissItem(ok(downgradeItem(get('deliverable'), AT)), AT));
    expect(restoreItem(down, AT)).toMatchObject({ userState: 'downgraded', status: 'unclear' });
    const plain = restoreItem(ok(dismissItem(get('design_style'), AT)), AT);
    expect(plain.userState).toBeUndefined();
    expect(isActive(plain)).toBe(true);
    expect(plain.history.at(-1)).toEqual({ at: AT, kind: 'undone', note: 'restored' });
  });
  it('leaves an active item unchanged', () => {
    const i = get('budget');
    expect(restoreItem(i, AT)).toBe(i);
  });
});

describe('review fixes', () => {
  it('user text is kept on one line', () => {
    expect(ok(editItem(get('budget'), '₹30k\nfor  the\tsite', AT)).userText).toBe('₹30k for the site');
  });
  it('an edited item cannot be downgraded (the edit would be hidden)', () => {
    expect(downgradeItem(ok(editItem(get('deliverable'), 'Landing page', AT)), AT)).toEqual({ ok: false, error: 'not_allowed' });
  });
});
