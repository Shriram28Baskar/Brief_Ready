import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../../src/core/pipeline';
import { buildQuestions } from '../../../src/core/questions';
import { scopeRisks } from '../../../src/core/risk';
import { THIRD_PARTY, thirdPartyMentions } from '../../../src/core/rules/third-party';
import { segmentText } from '../../../src/core/text/segment';

const mentions = (text: string, chat = false, client = 'client') => thirdPartyMentions(segmentText(text, 'request', { chat }), client);
const keys = (text: string) => mentions(text).map((m) => m.key);

describe('paid third-party services in the client\'s words (I2.c)', () => {
  it.each([
    ['Need Razorpay payments on the site', 'payment_gateway', 'Razorpay'],
    ['stripe checkout chahiye', 'payment_gateway', 'stripe'],
    ['online payment bhi lena hai', 'payment_gateway', 'online payment'],
    ['publish it on the Play Store', 'app_store', 'Play Store'],
    ['App Store and Play Store both', 'app_store', 'App Store'],
    ['domain bhi chahiye', 'domain', 'domain'],
    ['host it on AWS', 'hosting', 'AWS'],
    ['need hosting too', 'hosting', 'hosting'],
    ['OTP login via SMS', 'sms', 'OTP'],
    ['WhatsApp Business API for order updates', 'whatsapp_api', 'WhatsApp Business API'],
    ['show our shop on Google Maps', 'maps', 'Google Maps'],
    ['use stock footage for the video', 'stock_media', 'stock footage'],
    ['SSL certificate is a must', 'ssl', 'SSL certificate'],
    ['need SSL', 'ssl', 'SSL'],
  ])('%s → %s', (text, key, words) => {
    const m = mentions(text);
    expect(m.map((x) => x.key)).toContain(key);
    const hit = m.find((x) => x.key === key)!;
    expect(hit.words).toBe(words);
    expect(text.slice(hit.span.start, hit.span.end)).toBe(words);
  });

  it('nothing when the client says who has it or pays', () => {
    expect(keys('We already have a domain and hosting')).toEqual([]);
    expect(keys('Razorpay account is mine, I will pay the fees')).toEqual([]);
    expect(keys('domain mera hai')).toEqual([]);
    expect(keys('Done means live on our domain.')).toEqual([]);
    expect(keys('use my Razorpay and our hosting')).toEqual([]);
    expect(keys('hamara domain hai, hosting chahiye')).toEqual(['hosting']);
  });

  it('nothing for ordinary words that contain a term', () => {
    expect(keys('Need a website for my homestay, smsahay is our brand, the maps of our trek')).toEqual([]);
    expect(keys('pay attention to the colours')).toEqual([]);
  });

  it('only the client\'s words count, not the freelancer\'s in a chat', () => {
    const chat = '12/12/2026, 10:00 - Ravi: I can add Razorpay\n12/12/2026, 10:01 - Priya: ok, and a domain';
    expect(mentions(chat, true, 'Priya').map((m) => m.key)).toEqual(['domain']);
  });

  it('one per service, in the order the client named them', () => {
    expect(keys('Razorpay or Stripe, plus a domain and Razorpay again')).toEqual(['payment_gateway', 'domain']);
  });

  it('every lexicon term is found on its own', () => {
    for (const e of THIRD_PARTY) for (const t of e.terms) expect(keys(`we need ${t} for this`), t).toContain(e.key);
  });
});

describe('the question and the risk (I2.c)', () => {
  it('asks who pays for and owns the accounts, quoting the client, in English and Hinglish', async () => {
    const r = await analyze({ text: 'Need a website with Razorpay payments and a domain. Budget ₹30,000.', doc: 'request', projectType: 'auto', chat: false, now: new Date('2026-12-12') });
    const q = r.questions.find((x) => x.id === 'q:third-party')!;
    expect(q.text.en).toBe('You mentioned "Razorpay" and "domain". Who will pay for and own the payment gateway and domain accounts?');
    expect(q.text.hinglish).toBe('Aapne "Razorpay" aur "domain" likha. Payment gateway aur domain accounts ka kharcha kaun dega, aur woh kiske naam par honge?');
    expect(q.priority).toBe('P1');
    expect(r.questions.length).toBeLessThanOrEqual(7);
  });

  it('a "Before you quote" risk names the services (template words only)', () => {
    const m = mentions('Need Razorpay and hosting');
    expect(scopeRisks([], m).map((x) => x.text)).toEqual(['Paid services mentioned (payment gateway, hosting): nobody said who pays for or owns them.']);
    expect(scopeRisks([], [])).toEqual([]);
  });

  it('property: the question only quotes the client\'s own words', () => {
    fc.assert(fc.property(fc.subarray([...THIRD_PARTY.flatMap((e) => e.terms)], { minLength: 1, maxLength: 4 }), (terms) => {
      const text = `Need ${terms.join(' and ')} please`;
      const m = mentions(text);
      const q = buildQuestions([], 'website', ['website'], m).find((x) => x.id === 'q:third-party');
      if (!q) return;
      for (const quoted of q.text.en.match(/"[^"]+"/gu) ?? []) expect(text).toContain(quoted.slice(1, -1));
    }));
  });
});
