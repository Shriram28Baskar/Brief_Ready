import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { checklistFor, CHECKLISTS, detectProjectTypes } from '../../src/core/checklists';
import { mergeReply } from '../../src/core/ledger';
import { analyze } from '../../src/core/pipeline';
import { buildQuestions } from '../../src/core/questions';
import { acceptChange, agreedScope } from '../../src/core/scope';
import { PROJECT_TYPES, type FieldKey, type ProjectType } from '../../src/core/types';

const NOW = new Date('2026-12-12T10:00:00Z');
const run = (text: string, projectType: ProjectType | 'auto' = 'auto', doc: 'request' | 'reply-1' = 'request') =>
  analyze({ text, doc, projectType, chat: false, now: NOW });
const deliverable = (value: string, extra: Partial<{ status: string; polarity: 'required' | 'excluded' }> = {}) =>
  ({ field: 'deliverable' as FieldKey, value, polarity: 'required' as const, status: 'confirmed', ...extra });

describe('detectProjectTypes (I2.a): every deliverable the client named', () => {
  it('primary first, then each other type backed by a client deliverable, de-duplicated', () => {
    expect(detectProjectTypes([deliverable('website'), deliverable('video'), deliverable('logo')], 'website')).toEqual(['website', 'creative']);
    expect(detectProjectTypes([deliverable('app'), deliverable('dashboard')], 'mobile_app')).toEqual(['mobile_app', 'dashboard']);
  });
  it('the user\'s chosen type stays first; a "Not wanted" or Missing deliverable adds nothing', () => {
    expect(detectProjectTypes([deliverable('website'), deliverable('logo')], 'creative')).toEqual(['creative', 'website']);
    expect(detectProjectTypes([deliverable('website'), deliverable('logo', { polarity: 'excluded' })], 'website')).toEqual(['website']);
    expect(detectProjectTypes([deliverable('website'), { field: 'deliverable', value: null, polarity: 'required', status: 'missing' }], 'website')).toEqual(['website']);
  });
  it('the bare word "app" never adds a second type ("a landing page for our app launch")', async () => {
    expect(detectProjectTypes([deliverable('landing page'), deliverable('app'), deliverable('video')], 'website')).toEqual(['website', 'creative']);
    expect((await run('Landing page for our app launch plus a promo video for Instagram.')).projectTypes).toEqual(['website', 'creative']);
    expect(detectProjectTypes([deliverable('website'), deliverable('mobile app')], 'website')).toEqual(['website', 'mobile_app']);
  });
  it('a deliverable with no type of its own (bug fix, API on a web app) adds nothing new', () => {
    expect(detectProjectTypes([deliverable('web app'), deliverable('API'), deliverable('bug fix')], 'web_app')).toEqual(['web_app']);
  });
});

describe('checklistFor (I2.a): one checklist for all deliverables', () => {
  it('is the union, primary fields first, commercial fields once', () => {
    expect(checklistFor(['website', 'creative'])).toEqual([...CHECKLISTS.website, 'platform', 'constraints']);
    expect(checklistFor(['website'])).toEqual(CHECKLISTS.website);
  });
  it('property: no field twice, and every listed type\'s fields are in it', () => {
    fc.assert(fc.property(fc.uniqueArray(fc.constantFrom(...PROJECT_TYPES), { minLength: 1 }), (types) => {
      const list = checklistFor(types);
      expect(new Set(list).size).toBe(list.length);
      for (const t of types) for (const f of CHECKLISTS[t]) expect(list).toContain(f);
    }));
  });
});

describe('a bundled request through the pipeline (I2.a/b)', () => {
  const BUNDLE = 'Need a website with 5 pages and 3 videos for Instagram, plus a logo. Budget ₹40,000.';

  it('reports both types and asks for every field of both, once', async () => {
    const r = await run(BUNDLE);
    expect(r.projectType).toBe('website');
    expect(r.projectTypes).toEqual(['website', 'creative']);
    const missing = r.items.filter((i) => i.status === 'missing').map((i) => i.field);
    expect(missing).toContain('design_style');
    expect(missing).toContain('constraints');
    expect(new Set(missing).size).toBe(missing.length);
  });

  it('"5 pages" and "3 videos" are two sizes, never a conflict (I2.b)', async () => {
    const sizes = (await run(BUNDLE)).items.filter((i) => i.field === 'size');
    expect(sizes.map((i) => [i.value, i.status])).toEqual([['5 pages', 'confirmed'], ['3 videos', 'confirmed']]);
  });

  it('a reply with a new page count supersedes only the page count', async () => {
    const r = await run(BUNDLE);
    const reply = await run('Make it 8 pages', 'website', 'reply-1');
    const { items } = mergeReply(r.items, reply.items, 'reply-1', NOW.toISOString());
    const sizes = items.filter((i) => i.field === 'size' && i.userState !== 'dismissed').map((i) => i.value);
    expect(sizes).toContain('3 videos');
    expect(sizes).toContain('8 pages');
    expect(sizes).not.toContain('5 pages');
  });

  it('accepting a new page count into the agreed scope keeps the agreed video count', async () => {
    const r = await run(BUNDLE);
    const baseline = agreedScope(r.items);
    const reply = await run('Make it 8 pages', 'website', 'reply-1');
    const { changes } = mergeReply(r.items, reply.items, 'reply-1', NOW.toISOString(), { baseline });
    const cr = changes.find((c) => c.kind === 'change_request' && c.field === 'size')!;
    const a = acceptChange(r.items, baseline, cr, NOW.toISOString());
    expect(a.items.filter((i) => i.field === 'size').map((i) => i.value).sort()).toEqual(['3 videos', '8 pages']);
    expect(a.baseline.filter((i) => i.field === 'size').map((i) => i.value).sort()).toEqual(['3 videos', '8 pages']);
  });

  it('the size question names each deliverable when there are several', async () => {
    const r = await run('Need a website and a logo.');
    const q = buildQuestions(r.items, r.projectType, r.projectTypes).find((x) => x.field === 'size')!;
    expect(q.text.en).toBe('How many pages do you need for the website, and what size and format for the logo, video or design?');
    expect(q.text.hinglish).toBe('Website ke liye kitne pages chahiye, aur logo, video ya design ka size aur format kya hoga?');
    expect(r.questions.find((x) => x.field === 'size')!.text.en).toBe(q.text.en);
  });
});

describe('removing an "Also:" type (I2.a)', () => {
  it('a type is removed when every Missing point only it brought is dismissed; questions then follow the rest', async () => {
    const { activeProjectTypes, fieldsOnlyFrom } = await import('../../src/core/checklists');
    const r = await run('Need a website and a logo.');
    expect(activeProjectTypes(r.items, r.projectTypes)).toEqual(['website', 'creative']);
    const only = fieldsOnlyFrom(r.projectTypes, 'creative');
    expect(only).toEqual(['platform', 'constraints']);
    const dismissed = r.items.map((i) => (i.status === 'missing' && only.includes(i.field) ? { ...i, userState: 'dismissed' as const } : i));
    expect(activeProjectTypes(dismissed, r.projectTypes)).toEqual(['website']);
    expect(buildQuestions(dismissed, 'website', ['website']).find((q) => q.field === 'size')!.text.en).toBe('How many pages do you need?');
  });
  it('the primary type is never removed this way', async () => {
    const { activeProjectTypes } = await import('../../src/core/checklists');
    const r = await run('Need a website and a logo.');
    const all = r.items.map((i) => (i.status === 'missing' ? { ...i, userState: 'dismissed' as const } : i));
    expect(activeProjectTypes(all, r.projectTypes)[0]).toBe('website');
  });
});

describe('per-deliverable size: a size given for one deliverable leaves the other\'s open (I2.b)', () => {
  it('"5 pages" covers the website; the question asks for the logo\'s size, quoting the client', async () => {
    const r = await run('Need a website with 5 pages and a logo.');
    const q = r.questions.find((x) => x.field === 'size')!;
    expect(q.text.en).toBe('You said "5 pages" — what size and format for the logo, video or design?');
    expect(q.text.hinglish).toBe('Aapne "5 pages" likha — logo, video ya design ka size aur format kya hoga?');
  });
  it('no size question once every deliverable has one, or for a single deliverable', async () => {
    expect((await run('Need a website with 5 pages and 3 videos.')).questions.some((x) => x.field === 'size')).toBe(false);
    expect((await run('Need a website with 5 pages.')).questions.some((x) => x.field === 'size')).toBe(false);
  });
  it('stops asking when the user removes the logo from the request', async () => {
    const r = await run('Need a website with 5 pages and a logo.');
    const { fieldsOnlyFrom } = await import('../../src/core/checklists');
    const only = fieldsOnlyFrom(r.projectTypes, 'creative');
    const xs = r.items.map((i) => (i.status === 'missing' && only.includes(i.field) ? { ...i, userState: 'dismissed' as const } : i));
    expect(buildQuestions(xs, 'website', ['website']).some((x) => x.field === 'size')).toBe(false);
  });
});
