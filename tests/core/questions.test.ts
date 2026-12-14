import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import {
  askFor, attachQuestions, buildQuestions, formatQuestions, keepUserChoices, rememberChoice,
} from '../../src/core/questions';
import { AnalysisResultSchema } from '../../src/core/schemas';
import type { FieldKey, LedgerItem, Question, ReasonCode, Status } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');
const sampleA = await analyze({ text: 'Build a modern website quickly.', doc: 'request', projectType: 'auto', chat: false, now: NOW });

function item(field: FieldKey, status: Status, value: string | null, extra: Partial<LedgerItem> = {}): LedgerItem {
  const reasonCode: ReasonCode = status === 'missing' ? 'not_mentioned' : status === 'unclear' ? 'vague_term' : 'explicit';
  return {
    id: `${field}:${value ?? 'missing'}`, field, status, reasonCode, reason: '', value, norm: null, polarity: 'required',
    quote: value, quoteSpan: null, valueSpan: null, speaker: status === 'missing' ? null : 'client', display: '',
    foundBy: [], source: status === 'missing' ? 'checklist' : 'client',
    verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' }, questionIds: [], history: [], ...extra,
  };
}

describe('buildQuestions — ranking (spec §6.6)', () => {
  const qs = buildQuestions(sampleA.items, 'website');

  it('sample A: top 7 by weight × factor, ties by the spec order', () => {
    expect(qs.map((q) => q.field)).toEqual(['budget', 'size', 'features', 'deadline', 'content_provider', 'revisions', 'definition_of_done']);
    expect(qs.map((q) => q.score)).toEqual([10, 9, 9, 7.2, 7, 6, 6]);
  });
  it('P1 is exactly the first three; ids are unique q:<field>', () => {
    expect(qs.map((q) => q.priority)).toEqual(['P1', 'P1', 'P1', 'P2', 'P2', 'P2', 'P2']);
    expect(qs.map((q) => q.id)).toEqual(qs.map((q) => `q:${q.field}`));
  });
  it('why follows the field', () => {
    const why = Object.fromEntries(qs.map((q) => [q.field, q.why]));
    expect(why).toMatchObject({ budget: 'price', deadline: 'deadline', size: 'scope', features: 'scope', content_provider: 'responsibility', revisions: 'scope' });
  });
  it('every question starts selected and links its items', () => {
    expect(qs.every((q) => q.selected && q.itemIds.length > 0)).toBe(true);
  });
  it('an Unclear question quotes the client word', () => {
    const d = qs.find((q) => q.field === 'deadline')!;
    const ask = askFor('deadline', 'website');
    expect(d.text.en).toBe(`You said "quickly" — ${ask.en[0].toLowerCase()}${ask.en.slice(1)}`);
    expect(d.text.hinglish.startsWith('Aapne "quickly" likha — ')).toBe(true);
  });
  it('a Missing question is the field ask', () => {
    expect(qs.find((q) => q.field === 'budget')!.text).toEqual(askFor('budget', 'website'));
  });
  it('the design_style template matches the spec example', () => {
    const [q] = buildQuestions([item('design_style', 'unclear', 'modern')], 'website');
    expect(q.text.en).toBe('You said "modern" — could you share 2–3 websites whose look you like?');
    expect(q.text.hinglish).toBe('Aapne "modern" likha — 2–3 websites bhej sakte hain jinka look aapko pasand hai?');
  });
  it('size asks for pages on a website and screens on an app', () => {
    expect(askFor('size', 'website').en).toMatch(/pages/u);
    expect(askFor('size', 'mobile_app').en).toMatch(/screens/u);
  });
  it('the pipeline result carries valid questions', () => {
    expect(sampleA.questions.map((q) => q.field)).toEqual(qs.map((q) => q.field));
    expect(() => AnalysisResultSchema.parse(sampleA)).not.toThrow();
  });
});

describe('buildQuestions — merging and exclusions', () => {
  it('conflict: one question for the field, naming both values, factor 1.1', () => {
    const a = item('budget', 'unclear', '₹20,000', { reasonCode: 'conflict', id: 'b1' });
    const b = item('budget', 'unclear', '₹30,000', { reasonCode: 'conflict', id: 'b2' });
    const qs = buildQuestions([a, b], 'website');
    expect(qs).toHaveLength(1);
    expect(qs[0].itemIds).toEqual(['b1', 'b2']);
    expect(qs[0].score).toBeCloseTo(11);
    expect(qs[0].text.en.startsWith('You mentioned "₹20,000" and "₹30,000" — ')).toBe(true);
    expect(qs[0].text.hinglish.startsWith('Aapne "₹20,000" aur "₹30,000" dono likha — ')).toBe(true);
  });
  it('unresolved reference asks for the thing itself', () => {
    const [q] = buildQuestions([item('references', 'unclear', 'the PDF', { reasonCode: 'unresolved_reference' })], 'website');
    expect(q.text.en).toBe('You mentioned "the PDF" — could you send it or describe it here?');
  });
  it('dismissed items get no question', () => {
    // All dismissed: Missing fields are not asked; fields whose client notes were dismissed are asked generically.
    const xs = sampleA.items.map((i) => ({ ...i, userState: 'dismissed' as const }));
    const qs = buildQuestions(xs, 'website');
    expect(qs.map((q) => q.field).sort()).toEqual(['deadline', 'deliverable', 'design_style']);
    expect(qs.every((q) => q.itemIds.length === 0 && q.text.en === askFor(q.field, 'website').en)).toBe(true);
    const noBudget = sampleA.items.map((i) => (i.field === 'budget' ? { ...i, userState: 'dismissed' as const } : i));
    expect(buildQuestions(noBudget, 'website').map((q) => q.field)).not.toContain('budget');
  });
  it('Confirmed items never create questions', () => {
    expect(buildQuestions([item('deliverable', 'confirmed', 'website')], 'website')).toEqual([]);
  });
  it('a value holding a mask placeholder falls back to the field ask', () => {
    const [q] = buildQuestions([item('references', 'unclear', 'see [LINK_1]')], 'website');
    expect(q.text).toEqual(askFor('references', 'website'));
  });
});

describe('attachQuestions', () => {
  it('fills questionIds on the linked items only', () => {
    const { items, questions } = attachQuestions(sampleA.items, 'website');
    for (const q of questions) for (const id of q.itemIds) expect(items.find((i) => i.id === id)!.questionIds).toEqual([q.id]);
    expect(items.find((i) => i.field === 'deliverable')!.questionIds).toEqual([]);
    expect(items.find((i) => i.field === 'design_style')!.questionIds).toEqual([]); // cut by the cap
  });
});

describe('keepUserChoices', () => {
  it('carries selection and user text over by id, never resurrecting dropped ids', () => {
    const qs = buildQuestions(sampleA.items, 'website');
    const prev: Question[] = [
      { ...qs[0], selected: false },
      { ...qs[1], userText: 'How many pages, roughly?' },
      { ...qs[0], id: 'q:gone', field: 'audience' },
    ];
    const next = keepUserChoices(qs, prev);
    expect(next[0].selected).toBe(false);
    expect(next[1].userText).toBe('How many pages, roughly?');
    expect(next.map((q) => q.id)).toEqual(qs.map((q) => q.id));
  });
});

describe('rememberChoice', () => {
  it('patches a shown question and keeps choices for questions not shown now (deferred bug: dismissed edits lost)', () => {
    const qs = buildQuestions(sampleA.items, 'website');
    const hidden: Question = { ...qs[2], userText: 'Which features, exactly?' };
    const shown = qs.filter((q) => q.id !== hidden.id);
    const out = rememberChoice([hidden], shown, shown[0].id, { userText: 'Rough budget?' });
    expect(out.find((q) => q.id === hidden.id)?.userText).toBe('Which features, exactly?');
    expect(out.find((q) => q.id === shown[0].id)?.userText).toBe('Rough budget?');
    // The hidden question's edit comes back when its item is restored.
    expect(keepUserChoices(qs, out).find((q) => q.id === hidden.id)?.userText).toBe('Which features, exactly?');
  });
  it('a shown question replaces its older remembered copy', () => {
    const qs = buildQuestions(sampleA.items, 'website');
    const out = rememberChoice([{ ...qs[0], selected: false }], qs, qs[0].id, { selected: true });
    expect(out.filter((q) => q.id === qs[0].id)).toHaveLength(1);
    expect(out.find((q) => q.id === qs[0].id)?.selected).toBe(true);
  });
  it('patches all given question ids in one call (Select all / Deselect all) without losing edits or hidden choices', () => {
    const qs = buildQuestions(sampleA.items, 'website');
    const hidden: Question = { ...qs[2], userText: 'Which features, exactly?' };
    const shown = qs.filter((q) => q.id !== hidden.id).map((q, k) => (k === 0 ? { ...q, userText: 'Rough budget?' } : q));
    const deselected = rememberChoice([hidden], shown, shown.map((q) => q.id), { selected: false });
    expect(deselected.filter((q) => shown.some((s) => s.id === q.id)).every((q) => !q.selected)).toBe(true);
    expect(deselected.find((q) => q.id === shown[0].id)?.userText).toBe('Rough budget?');
    expect(deselected.find((q) => q.id === hidden.id)?.userText).toBe('Which features, exactly?');
    const reselected = rememberChoice(deselected, deselected.filter((q) => q.id !== hidden.id), shown.map((q) => q.id), { selected: true });
    expect(reselected.filter((q) => shown.some((s) => s.id === q.id)).every((q) => q.selected)).toBe(true);
  });
});

describe('formatQuestions (spec §6.6 copy formats)', () => {
  const base = buildQuestions(sampleA.items, 'website');
  const two = base.map((q, i) => ({ ...q, selected: i < 2 }));

  it('WhatsApp: greeting, numbered, no markdown, friendly ending', () => {
    const out = formatQuestions(two, 'whatsapp', 'en');
    expect(out).toBe(['Hi! A few quick questions before I quote:', '', `1. ${base[0].text.en}`, `2. ${base[1].text.en}`, '', 'Rough answers are fine 🙂'].join('\n'));
    expect(out).not.toMatch(/[*#_]/u);
  });
  it('Email: subject, greeting, numbered, sign-off', () => {
    const out = formatQuestions(two, 'email', 'en');
    expect(out.startsWith('Subject: A few questions before I quote\n\nHi,\n\n')).toBe(true);
    expect(out).toContain(`1. ${base[0].text.en}`);
    expect(out.endsWith('Thanks,\n[Your name]')).toBe(true);
  });
  it('Plain: numbered lines only', () => {
    expect(formatQuestions(two, 'plain', 'en')).toBe(`1. ${base[0].text.en}\n2. ${base[1].text.en}`);
  });
  it('Hinglish uses the Hinglish text; user text wins in both', () => {
    const edited = two.map((q, i) => (i === 1 ? { ...q, userText: 'Kitne pages?' } : q));
    const out = formatQuestions(edited, 'plain', 'hinglish');
    expect(out).toBe(`1. ${base[0].text.hinglish}\n2. Kitne pages?`);
  });
  it('nothing selected → empty string', () => {
    expect(formatQuestions(base.map((q) => ({ ...q, selected: false })), 'whatsapp', 'en')).toBe('');
  });
});

describe('review fixes', () => {
  it('a checklist field whose client items were all dismissed is still asked, generically', () => {
    const items = sampleA.items.map((i) => (i.field === 'deliverable' ? { ...i, userState: 'dismissed' as const } : i));
    const q = buildQuestions(items, 'website').find((x) => x.field === 'deliverable');
    expect(q).toBeDefined();
    expect(q!.text).toEqual(askFor('deliverable', 'website'));
  });
  it('a dismissed Missing item is not asked', () => {
    const items = sampleA.items.map((i) => (i.field === 'budget' ? { ...i, userState: 'dismissed' as const } : i));
    expect(buildQuestions(items, 'website').map((q) => q.field)).not.toContain('budget');
  });
});

describe('askFor — wording fits the project type (expert review, persona walkthrough)', () => {
  it('creative: the content question asks for footage, script, music or brand files — never "the logo"', () => {
    const q = askFor('content_provider', 'creative');
    expect(q.en).not.toMatch(/logo/iu);
    expect(q.en).toMatch(/footage/u);
    expect(q.en).toMatch(/music/u);
    expect(q.hinglish).toMatch(/footage/iu);
  });
  it('style examples name the right kind of thing: websites, apps, or designs and colours', () => {
    expect(askFor('design_style', 'website').en).toMatch(/websites/u);
    expect(askFor('design_style', 'mobile_app').en).toMatch(/apps/u);
    expect(askFor('design_style', 'creative').en).not.toMatch(/websites/u);
    expect(askFor('design_style', 'creative').en).toMatch(/colou?rs/u);
  });
  it('apps: technical setup asks about login, payments and connected services', () => {
    for (const type of ['mobile_app', 'web_app'] as const) {
      const q = askFor('technical_setup', type);
      expect(q.en).toMatch(/log in/u);
      expect(q.en).toMatch(/payments/u);
      expect(q.hinglish).toMatch(/payments/u);
    }
  });
  it('creative: the size question gives video and print examples', () => {
    expect(askFor('size', 'creative').en).toMatch(/9:16/u);
  });
  it('every type-specific question still ends with a question mark, in both languages', () => {
    for (const type of ['creative', 'mobile_app', 'web_app'] as const) {
      for (const f of ['content_provider', 'design_style', 'technical_setup', 'size'] as const) {
        const q = askFor(f, type);
        expect(q.en.endsWith('?')).toBe(true);
        expect(q.hinglish.endsWith('?')).toBe(true);
      }
    }
  });
});

describe('app setup question skips what the client already said', () => {
  // Only open technical_setup plus confirmed features, so the setup question is in the top 7.
  const setupQ = (features: string[]) => {
    const items = [item('technical_setup', 'missing', null), ...features.map((f) => item('features', 'confirmed', f))];
    return buildQuestions(items, 'mobile_app').find((q) => q.field === 'technical_setup')?.text;
  };

  it('nothing said: asks about login, payments and other services', () => {
    expect(setupQ([])?.en).toBe('Do users need to log in, and should it take payments or connect to any other services?');
    expect(setupQ(['class booking'])?.en).toBe('Do users need to log in, and should it take payments or connect to any other services?');
  });

  it('payments confirmed: does not ask about payments again', () => {
    const t = setupQ(['class booking', 'payments']);
    expect(t?.en).toBe('Do users need to log in, and should it connect to any other services besides payments?');
    expect(t?.hinglish).toBe('Users ko login karna hoga? Aur payments ke alawa koi aur services connect karni hain?');
  });

  it('login confirmed: asks about payments and other services only', () => {
    expect(setupQ(['user login'])?.en).toBe('Should it take payments or connect to any other services?');
  });

  it('login and payments confirmed: asks only about other services', () => {
    expect(setupQ(['sign in', 'online payment'])?.en).toBe('Should it connect to any other services besides login and payments, like maps, SMS or WhatsApp?');
  });
});
