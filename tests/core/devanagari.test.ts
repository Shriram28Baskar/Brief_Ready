import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/pipeline';
import { findCounts, findDates, findMoney } from '../../src/core/rules/parsers';

// Round 3: Hindi voice notes come back from Whisper in Devanagari, so the rules must read it too.
const NOW = new Date('2026-12-12T00:00:00Z');
const run = (text: string) => analyze({ text, doc: 'request', projectType: 'auto', chat: false, now: NOW });
const got = async (text: string) => (await run(text)).items.filter((i) => i.status !== 'missing').map((i) => `${i.field}:${i.status}:${i.value}`);

describe('Devanagari parsers', () => {
  it('counts with digits or Hindi number words, units mapped to the English keys', () => {
    expect(findCounts('5 पेज').map((c) => c.value)).toEqual([{ n: 5, unit: 'page' }]);
    expect(findCounts('पाँच पेज').map((c) => c.value)).toEqual([{ n: 5, unit: 'page' }]);
    expect(findCounts('पांच स्क्रीन और 3 पोस्टर').map((c) => c.value)).toEqual([{ n: 5, unit: 'screen' }, { n: 3, unit: 'poster' }]);
    expect(findCounts('दो वीडियो').map((c) => c.value)).toEqual([{ n: 2, unit: 'video' }]);
  });

  it('romanised Hindi numbers as Whisper spells them, only next to a unit', () => {
    expect(findCounts('punch pages').map((c) => c.value)).toEqual([{ n: 5, unit: 'page' }]);
    expect(findCounts('panch screens, saat posters, das videos').map((c) => c.value.n)).toEqual([5, 7, 10]);
    expect(findCounts('a punch line on the page')).toEqual([]);
  });

  it('Hindi month names', () => {
    expect(findDates('20 दिसंबर तक', NOW).map((d) => d.value)).toEqual(['2026-12-20']);
    expect(findDates('15 जनवरी 2027', NOW).map((d) => d.value)).toEqual(['2027-01-15']);
    expect(findDates('5 सितम्बर', NOW).map((d) => d.value)).toEqual(['2027-09-05']);
  });

  it('हज़ार / लाख / करोड़ and रुपये, in both nukta spellings', () => {
    const decomposed = '20 हज\u093Cार रुपये';
    const precomposed = '20 ह\u095Bार रुपये';
    for (const t of [decomposed, precomposed, '20 हजार रुपए']) expect(findMoney(t).map((m) => m.value)).toEqual([{ amount: 20000, currency: 'INR' }]);
    expect(findMoney('2 लाख').map((m) => m.value)).toEqual([{ amount: 200000, currency: null }]);
    expect(findMoney('बजट 8000 रुपये').map((m) => m.value)).toEqual([{ amount: 8000, currency: 'INR' }]);
    expect(findMoney('1 करोड़ रु').map((m) => m.value)).toEqual([{ amount: 10000000, currency: 'INR' }]);
  });
});

describe('Devanagari requests end to end (rules only)', () => {
  it('website, size, budget and deadline', async () => {
    expect(await got('मुझे अपनी बेकरी के लिए एक वेबसाइट चाहिए। 5 पेज। बजट 20 हज़ार रुपये। 20 दिसंबर तक चाहिए।')).toEqual(expect.arrayContaining([
      'deliverable:confirmed:वेबसाइट', 'size:confirmed:5 पेज', 'budget:confirmed:20 हज़ार रुपये', 'deadline:confirmed:20 दिसंबर',
    ]));
  });

  it('logo with vague style, and a vague deadline', async () => {
    const r = await run('हमें एक लोगो चाहिए, कुछ मॉडर्न और सुंदर सा, बजट ₹8,000, जल्दी चाहिए।');
    expect(r.projectType).toBe('creative');
    expect(r.items.find((i) => i.field === 'deliverable')?.value).toBe('लोगो');
  });

  it('mobile app on Android, lakh budget hedged, relative deadline unclear', async () => {
    const items = await got('एक मोबाइल ऐप बनाना है एंड्रॉइड के लिए, बजट लगभग 2 लाख, अगले महीने तक।');
    expect(items).toEqual(expect.arrayContaining(['deliverable:confirmed:मोबाइल ऐप', 'platform:confirmed:एंड्रॉइड']));
    expect(items.some((i) => i.startsWith('budget:unclear'))).toBe(true);
    expect(items.some((i) => i.startsWith('deadline:unclear'))).toBe(true);
  });

  it('content provided by the client; a negated feature is not wanted', async () => {
    const r = await run('वेबसाइट में पाँच पेज होने चाहिए और कंटेंट हम देंगे। लॉगिन नहीं चाहिए।');
    expect(r.items.find((i) => i.field === 'content_provider')?.status).toBe('confirmed');
    expect(r.items.find((i) => i.field === 'size')?.value).toBe('पाँच पेज');
  });
});
