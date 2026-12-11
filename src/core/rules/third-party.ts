/**
 * Paid third-party services in the client's own words (Round 3, I2.c): payment gateways, app
 * stores, domains, hosting… Each costs money and needs an account someone owns, and freelancers
 * often find out after quoting. Rules only, zero AI calls. The output is the lexicon's own label
 * plus the client's words sliced from the text, so nothing is invented.
 */
import { phraseSource, WORD_CHAR } from '../lexicon';
import type { Segment, Span } from '../types';

export type ThirdPartyKey =
  | 'payment_gateway' | 'app_store' | 'domain' | 'hosting' | 'ssl' | 'whatsapp_api' | 'sms' | 'maps' | 'stock_media' | 'email_service';

export interface ThirdPartyEntry { key: ThirdPartyKey; label: string; terms: readonly string[] }

export const THIRD_PARTY: readonly ThirdPartyEntry[] = [
  { key: 'payment_gateway', label: 'payment gateway', terms: ['payment gateway', 'online payment', 'online payments', 'razorpay', 'stripe', 'payu', 'paytm gateway', 'cashfree', 'instamojo', 'ccavenue', 'upi gateway'] },
  { key: 'app_store', label: 'app store', terms: ['play store', 'google play', 'app store', 'apple developer', 'developer account'] },
  { key: 'domain', label: 'domain', terms: ['domain', 'domain name', 'डोमेन'] },
  { key: 'hosting', label: 'hosting', terms: ['hosting', 'web hosting', 'aws', 'vps', 'hostinger', 'godaddy', 'होस्टिंग'] },
  { key: 'ssl', label: 'SSL certificate', terms: ['ssl', 'ssl certificate'] },
  { key: 'whatsapp_api', label: 'WhatsApp Business API', terms: ['whatsapp business api', 'whatsapp api'] },
  { key: 'sms', label: 'SMS/OTP', terms: ['sms', 'otp'] },
  { key: 'maps', label: 'Google Maps', terms: ['google maps', 'maps api'] },
  { key: 'stock_media', label: 'stock media', terms: ['stock photos', 'stock images', 'stock footage', 'stock video', 'stock music', 'licensed music'] },
  { key: 'email_service', label: 'email service', terms: ['mailchimp', 'email marketing', 'newsletter tool', 'smtp'] },
];

/** The client already said who has or pays for it ("we already have a domain", "domain mera hai"). */
const OWNER_RE = new RegExp(
  `(?<!${WORD_CHAR})(?:already have|i have|we have|my own|our own|is mine|is ours|my account|our account|i will pay|i'll pay|we will pay|we'll pay|i pay|we pay|you (?:will )?pay|included|pehle se|already hai)(?!${WORD_CHAR})`,
  'iu',
);

/** "our domain", "my Razorpay", "hamara domain": the client's own. */
const POSSESSIVE_BEFORE = new RegExp(`(?<!${WORD_CHAR})(?:our|my|mera|meri|hamara|hamari|humara|humari)\\s+$`, 'iu');
/** "domain mera hai": the possessive right after the service. */
const POSSESSIVE_AFTER = new RegExp(`^\\s+(?:mera|meri|mere|hamara|hamari|humara|humari)(?!${WORD_CHAR})`, 'iu');

const BEFORE = `(?<!${WORD_CHAR})`;
const AFTER = `(?!${WORD_CHAR})`;
const MATCHERS = THIRD_PARTY.map((e) => ({
  entry: e,
  re: new RegExp(`${BEFORE}(?:${[...e.terms].sort((a, b) => b.length - a.length).map(phraseSource).join('|')})${AFTER}`, 'iu'),
}));

export interface ThirdPartyMention { key: ThirdPartyKey; label: string; words: string; span: Span }

/** One mention per service, in the order the client named them; client segments only. */
export function thirdPartyMentions(segments: readonly Segment[], clientSpeaker: string): ThirdPartyMention[] {
  const found: (ThirdPartyMention & { at: number })[] = [];
  const settled = new Set<ThirdPartyKey>();
  for (const s of segments) {
    if (s.speaker !== clientSpeaker) continue;
    const owned = OWNER_RE.test(s.text.replace(/[’‘]/gu, "'"));
    for (const { entry, re } of MATCHERS) {
      const m = re.exec(s.text);
      if (!m) continue;
      const before = s.text.slice(0, m.index);
      const after = s.text.slice(m.index + m[0].length);
      if (owned || POSSESSIVE_BEFORE.test(before) || POSSESSIVE_AFTER.test(after)) settled.add(entry.key);
      if (found.some((f) => f.key === entry.key)) continue;
      const start = s.span.start + m.index;
      found.push({ key: entry.key, label: entry.label, words: m[0], span: { doc: s.doc, start, end: start + m[0].length }, at: start });
    }
  }
  return found
    .filter((f) => !settled.has(f.key))
    .sort((a, b) => (a.span.doc === b.span.doc ? a.at - b.at : 0))
    .map((f) => ({ key: f.key, label: f.label, words: f.words, span: f.span }));
}

/**
 * Mentions across the request and its replies, each read with its own client speaker (the speaker
 * of its client items; 'client' outside chats; none if a chat has no client items yet). A reply
 * that says who owns a service settles it.
 */
export function mentionsAcross(results: readonly { segments: readonly Segment[]; items: readonly { source: string; speaker: string | null }[] }[]): ThirdPartyMention[] {
  const client: Segment[] = [];
  for (const r of results) {
    const named = r.items.find((i) => i.source === 'client' && i.speaker)?.speaker;
    const speaker = named ?? (r.segments.every((s) => s.speaker === 'client') ? 'client' : null);
    if (speaker) client.push(...r.segments.filter((s) => s.speaker === speaker).map((s) => ({ ...s, speaker: 'client' })));
  }
  return thirdPartyMentions(client, 'client');
}
