import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { RISK_TEXT, scopeRisks } from '../../src/core/risk';
import type { FieldKey, LedgerItem, ReasonCode, Status } from '../../src/core/types';

const NOW = new Date('2026-12-05T10:00:00Z');
const run = (text: string) => analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });

let n = 0;
function item(field: FieldKey, status: Status, reasonCode?: ReasonCode, extra: Partial<LedgerItem> = {}): LedgerItem {
  n += 1;
  const missing = status === 'missing';
  return {
    id: `i${n}`, field, status, reasonCode: reasonCode ?? (missing ? 'not_mentioned' : status === 'unclear' ? 'vague_term' : 'explicit'),
    reason: '', value: missing ? null : 'v', norm: null, polarity: 'required', quote: missing ? null : 'q', quoteSpan: null, valueSpan: null,
    speaker: missing ? null : 'client', display: '', foundBy: [], source: missing ? 'checklist' : 'client',
    verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' }, questionIds: [], history: [], ...extra,
  };
}
const ids = (items: LedgerItem[]) => scopeRisks(items).map((r) => r.id);

describe('scopeRisks: factual compound observations, never a verdict', () => {
  it('the exact wording', () => {
    expect(RISK_TEXT).toEqual({
      open_scope: 'Open scope with no revision limit — confirm both before quoting.',
      deadline_no_content: 'Exact deadline stated, but nobody confirmed who supplies text and images.',
      no_price_anchor: 'Both size and budget are unconfirmed — ask P1 questions before giving a fixed quote.',
      third_party_costs: 'Paid services mentioned ({labels}): nobody said who pays for or owns them.',
    });
  });

  it('open scope: features or size vague/hedged AND revisions Missing', () => {
    expect(ids([item('features', 'unclear', 'vague_term'), item('revisions', 'missing')])).toEqual(['open_scope']);
    expect(ids([item('size', 'unclear', 'hedged'), item('revisions', 'missing'), item('budget', 'confirmed')])).toEqual(['open_scope']);
    // A revision cap, or an Unclear that is not vague/hedged, does not trigger it.
    expect(ids([item('features', 'unclear', 'vague_term'), item('revisions', 'confirmed')])).toEqual([]);
    expect(ids([item('features', 'unclear', 'conflict'), item('revisions', 'missing')])).toEqual([]);
  });

  it('hard deadline + unknown content owner: deadline Confirmed AND content_provider Missing', () => {
    expect(ids([item('deadline', 'confirmed'), item('content_provider', 'missing')])).toEqual(['deadline_no_content']);
    expect(ids([item('deadline', 'unclear', 'vague_term'), item('content_provider', 'missing')])).toEqual([]);
    expect(ids([item('deadline', 'confirmed'), item('content_provider', 'confirmed')])).toEqual([]);
  });

  it('no price anchor: budget Missing or vague/unitless/unparsed AND size Missing or Unclear', () => {
    expect(ids([item('budget', 'missing'), item('size', 'missing')])).toEqual(['no_price_anchor']);
    for (const r of ['missing_unit', 'vague_term', 'unparsed_value'] as const) {
      expect(ids([item('budget', 'unclear', r), item('size', 'unclear', 'conflict')])).toEqual(['no_price_anchor']);
    }
    // F6 (2026-12-07): a hedged figure ("around 50k?") is not a confirmed price, so it does not anchor a quote.
    expect(ids([item('budget', 'unclear', 'hedged'), item('size', 'missing')])).toEqual(['no_price_anchor']);
    expect(ids([item('budget', 'unclear', 'hedged'), item('size', 'unclear', 'vague_term')])).toEqual(['no_price_anchor']);
    // ... but a conflict, or a size the client did state, still does not trigger it.
    expect(ids([item('budget', 'unclear', 'conflict'), item('size', 'missing')])).toEqual([]);
    expect(ids([item('budget', 'unclear', 'hedged'), item('size', 'confirmed')])).toEqual([]);
    expect(ids([item('budget', 'missing'), item('size', 'confirmed')])).toEqual([]);
  });

  it('dismissed notes are not active: a dismissed Missing field is "not needed"', () => {
    expect(ids([item('budget', 'missing', undefined, { userState: 'dismissed' }), item('size', 'missing')])).toEqual([]);
    expect(ids([item('deadline', 'confirmed', undefined, { userState: 'dismissed' }), item('content_provider', 'missing')])).toEqual([]);
  });

  it('"Not wanted" items never count as a confirmed deadline', () => {
    expect(ids([item('deadline', 'confirmed', undefined, { polarity: 'excluded' }), item('content_provider', 'missing')])).toEqual([]);
  });

  it('each risk names the fields it is about', () => {
    expect(scopeRisks([item('deadline', 'confirmed'), item('content_provider', 'missing')])[0].fields).toEqual(['deadline', 'content_provider']);
  });

  it('the clothing-brand request: open scope and no price anchor; a well-specified request: none', async () => {
    const r = await run(
      "Hi, I need a modern website for my clothing brand. Need around 5-6 pages, budget is flexible, and I want it done ASAP. I'll provide the product images.",
    );
    expect(ids(r.items)).toEqual(['open_scope', 'no_price_anchor']);
    const e = await run(
      'We need a website for our bakery with 5 pages, an online menu and a contact form. I will provide the content and photos. ' +
        'Deadline 20 Dec 2026, budget ₹40,000, 2 revisions. Build it in WordPress. Done means live on our domain.',
    );
    expect(ids(e.items)).toEqual([]);
  });

  it('a confirmed deadline with nothing said about content', async () => {
    const r = await run('Need a landing page by 20 Dec 2026, budget ₹30,000, 1 page, 2 revisions.');
    expect(ids(r.items)).toEqual(['deadline_no_content']);
  });
});
