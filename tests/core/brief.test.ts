import { describe, expect, it } from 'vitest';
import { buildBrief, buildChecklist, DRAFT_BANNER, formatBrief, formatChecklist, formatScopeBoundaries, SCOPE_BOUNDARIES, type Brief } from '../../src/core/brief';
import { PROJECT_TYPE_LABELS } from '../../src/core/display';
import { analyze } from '../../src/core/pipeline';
import { buildQuestions } from '../../src/core/questions';
import type { AnalysisResult, LedgerItem } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');
const run = (text: string) => analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
const A = await run('Build a modern website quickly.');

const section = (b: Brief, title: string) => b.sections.find((s) => s.title === title);
const brief = (r: AnalysisResult, items: LedgerItem[] = r.items) => buildBrief(items, r.projectType, buildQuestions(items, r.projectType));
const patch = (items: LedgerItem[], field: string, p: Partial<LedgerItem>) => items.map((i) => (i.field === field ? { ...i, ...p } : i));

describe('buildBrief — sample A', () => {
  const b = brief(A);
  const md = formatBrief(b, 'markdown', '');

  it('carries the draft banner', () => {
    expect(b.banner).toBe(DRAFT_BANNER);
    expect(DRAFT_BANNER).toBe('Draft — not agreed scope');
    expect(md).toContain('> **Draft — not agreed scope**');
  });
  it('opens with the project type as template text', () => {
    expect(b.sections[0]).toMatchObject({ title: 'Project', lines: [{ kind: 'template', text: `Type: ${PROJECT_TYPE_LABELS.website}` }] });
  });
  it('a Confirmed item is a client line with its quote', () => {
    expect(section(b, 'Deliverables')!.lines).toEqual([
      { kind: 'client', text: 'Deliverable: Website', quote: 'Build a modern website quickly.', itemIds: [A.items.find((i) => i.field === 'deliverable')!.id], questionNumber: null },
    ]);
    expect(md).toContain('- Deliverable: Website (client: "Build a modern website quickly.")');
  });
  it('an Unclear field stays To be confirmed and points to its question', () => {
    expect(section(b, 'Timeline')!.lines[0]).toMatchObject({ kind: 'tbc', text: 'Deadline: To be confirmed', questionNumber: 4 });
    expect(md).toContain('- Deadline: To be confirmed (see question 4)');
  });
  it('a field whose question was cut has no question number', () => {
    expect(section(b, 'Style & references')!.lines.find((l) => l.text.startsWith('Style'))).toMatchObject({ kind: 'tbc', questionNumber: null });
  });
  it('Unclear words never appear in any format', () => {
    for (const f of ['markdown', 'plain', 'whatsapp'] as const) {
      const out = formatBrief(b, f, '');
      expect(out).not.toMatch(/quickly(?!\.")/u); // only inside the Confirmed deliverable quote
      expect(out.replace('(client: "Build a modern website quickly.")', '')).not.toMatch(/modern|quickly/u);
    }
  });
});

describe('buildBrief — user changes', () => {
  it('an added answer on a Missing field is labelled Added by you', () => {
    const items = patch(A.items, 'budget', { userState: 'added', userText: '₹30k' });
    const b = brief(A, items);
    expect(section(b, 'Budget')!.lines).toEqual([expect.objectContaining({ kind: 'added', text: 'Budget: ₹30k' })]);
    expect(formatBrief(b, 'markdown', '')).toContain('- Budget: ₹30k _(Added by you)_');
    expect(formatBrief(b, 'plain', '')).toContain('- Budget: ₹30k (Added by you)');
  });
  it('an edited Confirmed item shows the user text, not the client words', () => {
    const items = patch(A.items, 'deliverable', { userState: 'edited', userText: 'Landing page' });
    const b = brief(A, items);
    expect(section(b, 'Deliverables')!.lines).toEqual([expect.objectContaining({ kind: 'edited', text: 'Deliverable: Landing page', quote: null })]);
    expect(formatBrief(b, 'markdown', '')).toContain('- Deliverable: Landing page _(Edited by you)_');
  });
  it('a dismissed Missing field leaves the brief', () => {
    const b = brief(A, patch(A.items, 'revisions', { userState: 'dismissed' }));
    expect(section(b, 'Revisions')).toBeUndefined();
  });
  it('a downgraded item is no longer a fact', () => {
    const items = patch(A.items, 'deliverable', { status: 'unclear', reasonCode: 'user_edited', userState: 'downgraded' });
    const b = brief(A, items);
    expect(section(b, 'Deliverables')!.lines[0]).toMatchObject({ kind: 'tbc', text: 'Deliverable: To be confirmed' });
  });
  it('excluded items land under Constraints', async () => {
    const r = await run('Need a website, no logo needed.');
    const c = section(brief(r), 'Constraints');
    expect(c?.lines.map((l) => l.text)).toContain('Not wanted: logo');
    expect(section(brief(r), 'Deliverables')!.lines.map((l) => l.text)).toEqual(['Deliverable: Website']);
  });
  it('notes become Added by you lines; blank notes are omitted', () => {
    const b = brief(A);
    const md = formatBrief(b, 'markdown', 'Call on Friday\n\n  \nSend invoice');
    expect(md).toContain('## Your notes\n- Call on Friday _(Added by you)_\n- Send invoice _(Added by you)_');
    expect(formatBrief(b, 'markdown', '  \n')).not.toContain('Your notes');
  });
});

describe('formatBrief — formats', () => {
  const b = brief(A);
  it('plain has no markdown', () => {
    const out = formatBrief(b, 'plain', '');
    expect(out.startsWith('PROJECT BRIEF\nDraft — not agreed scope\n')).toBe(true);
    expect(out).not.toMatch(/[#*>]/u);
  });
  it('whatsapp uses bold titles and bullets', () => {
    const out = formatBrief(b, 'whatsapp', '');
    expect(out.startsWith('*Project brief*\n_Draft — not agreed scope_\n')).toBe(true);
    expect(out).toContain('*Deliverables*\n• Deliverable: Website (client: "Build a modern website quickly.")');
  });
});

describe('buildChecklist', () => {
  it('sample A: the confirmed deliverable, then open fields in checklist order', () => {
    const c = buildChecklist(A.items, 'website');
    expect(c[0]).toEqual({ text: 'Deliverable: Website', open: false, userLabel: null });
    // Same labels and order as the brief's To be confirmed lines (deferred bug: "Size" vs "Pages", Style last).
    const tbc = brief(A).sections.flatMap((s) => s.lines).filter((l) => l.kind === 'tbc').map((l) => l.text);
    expect(c.slice(1).map((l) => l.text)).toEqual(tbc);
    expect(c.slice(1).map((l) => l.text)).toEqual([
      'Pages: To be confirmed', 'Features: To be confirmed', 'Content: To be confirmed', 'Style: To be confirmed',
      'References: To be confirmed', 'Deadline: To be confirmed', 'Budget: To be confirmed', 'Revisions: To be confirmed',
      'Definition of done: To be confirmed', 'Technical setup: To be confirmed',
    ]);
    expect(formatChecklist(c).split('\n')[0]).toBe('[ ] Deliverable: Website');
  });
  it('an added feature is a checklist line with its label', () => {
    const items = patch(A.items, 'features', { userState: 'added', userText: 'contact form' });
    const c = buildChecklist(items, 'website');
    expect(c).toContainEqual({ text: 'Features: contact form', open: false, userLabel: 'Added by you' });
    expect(formatChecklist(c)).toContain('[ ] Features: contact form (Added by you)');
  });
});

describe('review fixes', () => {
  it('an edited "Not wanted" item stays a constraint and never reaches the checklist', async () => {
    const r = await run('Need a website with 5 pages, no logo needed.');
    const items = r.items.map((i) => (i.polarity === 'excluded' ? { ...i, userState: 'edited' as const, userText: 'logo' } : i));
    const b = brief(r, items);
    expect(section(b, 'Constraints')!.lines).toContainEqual(expect.objectContaining({ kind: 'edited', text: 'Not wanted: logo' }));
    expect(section(b, 'Deliverables')!.lines.map((l) => l.text)).toEqual(['Deliverable: Website']);
    expect(formatChecklist(buildChecklist(items, r.projectType))).not.toMatch(/logo/u);
  });
  it('dismissing the only client item of a checklist field leaves it To be confirmed', async () => {
    const r = await run('Build a modern website quickly. Budget around 20k maybe.');
    for (const field of ['budget', 'deliverable']) {
      const items = patch(r.items, field, { userState: 'dismissed' });
      const b = brief(r, items);
      const line = b.sections.flatMap((s) => s.lines).find((l) => l.kind === 'tbc' && l.text.startsWith(field === 'budget' ? 'Budget' : 'Deliverable'));
      expect(line, field).toBeDefined();
      expect(line!.questionNumber, field).not.toBeNull();
      expect(buildChecklist(items, r.projectType).some((l) => l.open && l.text.startsWith(field === 'budget' ? 'Budget' : 'Deliverable'))).toBe(true);
    }
  });
  it('a field with a Confirmed and an Unclear item points its fact line to the question (deferred bug)', () => {
    const d = A.items.find((i) => i.field === 'deliverable')!;
    const confirmedDeadline: LedgerItem = { ...d, id: 'request:deadline:99', field: 'deadline', display: 'Deadline: 20 Dec', value: '20 Dec' };
    const items = [...A.items, confirmedDeadline];
    const qs = buildQuestions(items, 'website');
    const n = qs.filter((q) => q.selected).findIndex((q) => q.field === 'deadline') + 1;
    expect(n).toBeGreaterThan(0);
    const b = buildBrief(items, 'website', qs);
    const lines = section(b, 'Timeline')!.lines;
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ kind: 'client', text: 'Deadline: 20 Dec', questionNumber: n });
    expect(formatBrief(b, 'plain', '')).toContain(`- Deadline: 20 Dec (client: "Build a modern website quickly.") (see question ${n})`);
  });
  it('a Confirmed-only field has no question reference', () => {
    expect(section(brief(A), 'Deliverables')!.lines[0].questionNumber).toBeNull();
  });
  it('"see question N" follows the selected questions, as numbered in the message', () => {
    const qs = buildQuestions(A.items, 'website').map((q, i) => (i === 0 ? { ...q, selected: false } : q));
    const b = buildBrief(A.items, 'website', qs);
    expect(section(b, 'Timeline')!.lines[0].questionNumber).toBe(3);
    expect(section(b, 'Budget')!.lines[0].questionNumber).toBeNull();
  });
});

describe('Scope boundaries (template text + Confirmed client words + labelled user text)', () => {
  it('sample A: the last section lists open fields in brief order; no excluded line when nothing is excluded', () => {
    const b = brief(A);
    expect(b.sections.at(-1)).toEqual({
      title: SCOPE_BOUNDARIES,
      lines: [{
        kind: 'template',
        text: 'Not included until confirmed: Pages, Features, Content, Style, References, Deadline, Budget, Revisions, Definition of done, Technical setup',
        quote: null, itemIds: [], questionNumber: null,
      }],
    });
    expect(formatBrief(b, 'markdown', '')).toMatch(/## Scope boundaries\n- Not included until confirmed: Pages, .*Technical setup$/u);
  });

  // Exclusions like "no login" come from the AI proposer (rules only find deliverables, counts…).
  const withExclusions = (text: string) =>
    analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW }, {
      proposer: {
        engine: 'gemini', model: 'test',
        propose: async () => ({ projectTypeGuess: null, items: [
          { field: 'features', segmentId: 'S1', quote: text, value: 'login' },
          { field: 'features', segmentId: 'S1', quote: text, value: 'blog' },
        ] }),
      },
    });

  it('client exclusions are listed in their own words', async () => {
    const r = await withExclusions('Need a 3 page website, no login, no blog.');
    const lines = section(brief(r), SCOPE_BOUNDARIES)!.lines;
    expect(lines[0]).toMatchObject({ kind: 'template', text: 'Explicitly excluded: login, blog' });
    expect(lines[0].itemIds).toHaveLength(2);
  });

  it('an edited exclusion carries its label on the same line; a dismissed one is left out', async () => {
    const r = await withExclusions('Need a 3 page website, no login, no blog.');
    const [login, blog] = r.items.filter((i) => i.polarity === 'excluded');
    const items = r.items.map((i) =>
      i.id === login.id ? { ...i, userState: 'edited' as const, userText: 'user accounts' } : i.id === blog.id ? { ...i, userState: 'dismissed' as const } : i);
    expect(section(brief(r, items), SCOPE_BOUNDARIES)!.lines[0].text).toBe('Explicitly excluded: user accounts (Edited by you)');
  });

  it('nothing open and nothing excluded → no Scope boundaries section', async () => {
    const r = await run('Need a 3 page website.');
    const items = r.items.filter((i) => i.status === 'confirmed');
    expect(section(brief(r, items), SCOPE_BOUNDARIES)).toBeUndefined();
  });

  it('formatScopeBoundaries copies just that block, in each format', () => {
    const b = brief(A);
    expect(formatScopeBoundaries(b, 'plain')).toBe(`Scope boundaries\n- ${section(b, SCOPE_BOUNDARIES)!.lines[0].text}`);
    expect(formatScopeBoundaries(b, 'whatsapp').startsWith('*Scope boundaries*\n• Not included until confirmed: ')).toBe(true);
    expect(formatScopeBoundaries(b, 'markdown').startsWith('## Scope boundaries\n- ')).toBe(true);
  });
});
