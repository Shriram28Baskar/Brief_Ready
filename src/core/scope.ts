/**
 * Agreed scope and change requests (Round 3, I1). Pure; dates arrive as display strings so the
 * core stays free of time zones.
 *
 * Every message here is built like the brief (spec §6.7): fixed template text, the display line or
 * quote of a Confirmed client item, or the user's own words with a label. Nothing else, and never
 * anything from the AI (property-tested in tests/core/scope.test.ts).
 */
import { buildBrief, DRAFT_BANNER, SCOPE_BOUNDARIES, openFields, type BriefLine } from './brief';
import { openFieldLabel } from './display';
import { isActive, type ReplyChange } from './ledger';
import type { CopyFormat, Lang } from './questions';
import { compareNorms } from './rules/layer3';
import { SINGLE_VALUED, type HistoryEvent, type LedgerItem, type ProjectType, type ScopeAgreement } from './types';

const T = {
  en: {
    open: 'Hi! Before I start, here is what I have from your messages:',
    none: 'Nothing confirmed yet',
    notIncluded: 'Not included:',
    stillToAgree: 'Still to agree:',
    close: 'Please reply YES if this is right, or tell me what to change.',
    subject: 'Subject: Confirming the scope before I start',
    hello: 'Hi,',
    bye: 'Thanks,',
    mine: '(added by me)',
  },
  hinglish: {
    open: 'Hi! Kaam shuru karne se pehle, aapke messages se maine yeh samjha hai:',
    none: 'Abhi kuch confirm nahi hua hai',
    notIncluded: 'Shaamil nahi:',
    stillToAgree: 'Abhi tay karna baaki hai:',
    close: 'Agar yeh sahi hai to YES reply kar dijiye, ya bataiye kya badalna hai.',
    subject: 'Subject: Kaam shuru karne se pehle scope confirm karna hai',
    hello: 'Hi,',
    bye: 'Dhanyavaad,',
    mine: '(maine joda)',
  },
} as const;

/** The items the client and user agreed to: Confirmed client facts and the user's labelled lines. */
export function agreedScope(items: readonly LedgerItem[]): LedgerItem[] {
  return items.filter((i) => isActive(i) && (i.status === 'confirmed' || i.userText !== undefined));
}

/** "Ask the client to confirm" (I1.a): what is agreed, what is not included, and what is still open. */
export function buildSignOff(items: readonly LedgerItem[], projectType: ProjectType, format: CopyFormat, lang: Lang): string {
  const t = T[lang];
  const byId = new Map(items.map((i) => [i.id, i] as const));
  const lineText = (l: BriefLine) => (l.kind === 'edited' || l.kind === 'added' ? `${l.text} ${t.mine}` : l.text);
  const facts: string[] = [];
  const excluded: string[] = [];
  for (const s of buildBrief(items, projectType, []).sections) {
    if (s.title === SCOPE_BOUNDARIES) continue;
    for (const l of s.lines) {
      if (l.kind !== 'client' && l.kind !== 'edited' && l.kind !== 'added') continue;
      const isExcluded = l.itemIds.length > 0 && l.itemIds.every((id) => byId.get(id)?.polarity === 'excluded');
      (isExcluded ? excluded : facts).push(lineText(l));
    }
  }
  const open = [...new Set(openFields(items, projectType).map((f) => openFieldLabel(f, projectType)))];
  const bullet = format === 'whatsapp' ? '• ' : '- ';
  const list = (xs: readonly string[]) => xs.map((x) => `${bullet}${x}`);
  const body = [
    t.open,
    ...list(facts.length > 0 ? facts : [t.none]),
    ...(excluded.length > 0 ? ['', t.notIncluded, ...list(excluded)] : []),
    ...(open.length > 0 ? ['', `${t.stillToAgree} ${open.join(', ')}`] : []),
    '',
    t.close,
  ];
  if (format !== 'email') return body.join('\n');
  return [t.subject, '', t.hello, '', ...body, '', t.bye, '[Your name]'].join('\n');
}

/** The polite answer to change requests (I1.e): template text and the client's own words only. */
export function buildChangeReply(changes: readonly ReplyChange[], agreedOn: string, lang: Lang): string {
  const quotes = [...new Set(changes.flatMap((c) => c.after.map((i) => i.quote ?? i.value)).filter((q): q is string => !!q))];
  const words = quotes.map((q) => `"${q}"`).join(' and ');
  // The client's quote may already end a sentence ("…for Instagram.").
  const stop = /[.!?]"$/u.test(words) ? ' ' : '. ';
  return lang === 'en'
    ? `Happy to help with ${words}${stop}It wasn’t in the scope we agreed on ${agreedOn}, so it’s extra work. Shall I send a price and time for it, or swap it for something already planned?`
    : `${words} — zaroor, help kar dunga. Yeh ${agreedOn} ko jo scope agree hua tha usmein nahi tha, isliye yeh extra kaam hai. Kya main iska price aur time bhej dun, ya kisi planned cheez ki jagah yeh kar dun?`;
}

/** One accepted change request, enough to undo it exactly. */
export interface AcceptRecord {
  changeId: string;
  /** The ledger change the acceptance made (Undo reverses it with undoChange). */
  applied: ReplyChange;
  /** Agreed items the acceptance replaced (a new budget replaces the agreed one). */
  agreedBefore: LedgerItem[];
}

/**
 * "Accept into scope" (I1.d): the requested item joins the ledger and the agreed scope. For a
 * single-valued field the new value replaces the agreed one (the user has accepted the change;
 * it is not a conflict). Labelled in history as accepted_into_scope.
 */
export function acceptChange(
  items: readonly LedgerItem[], baseline: readonly LedgerItem[], change: ReplyChange, at: string,
): { items: LedgerItem[]; baseline: LedgerItem[]; record: AcceptRecord } {
  const r = change.after[0];
  // A new value replaces the agreed one it competes with: "8 pages" replaces "5 pages" but leaves "3 videos" (I2.b).
  const competes = (i: LedgerItem) => !(i.norm?.kind === 'count' && r.norm?.kind === 'count') || compareNorms(i.norm, r.norm) !== 'unrelated';
  const replaces = SINGLE_VALUED.includes(r.field) && r.polarity === 'required'
    ? items.filter((i) => i.field === r.field && i.polarity === 'required' && isActive(i) && competes(i))
    : [];
  const was = replaces.map((i) => `"${i.value ?? i.userText ?? ''}"`).join(', ');
  const event: HistoryEvent = { at, kind: 'accepted_into_scope', doc: change.doc, to: r.status, ...(was ? { note: `Accepted into scope; replaced ${was}` } : { note: 'Accepted into scope' }) };
  const next: LedgerItem = { ...r, history: [...r.history, event] };
  const out = [...items];
  if (replaces.length > 0) {
    const k = out.indexOf(replaces[0]);
    for (const o of replaces) out.splice(out.indexOf(o), 1);
    out.splice(k, 0, next);
  } else out.push(next);
  const applied: ReplyChange = {
    id: `${change.id}:accepted`, kind: replaces.length > 0 ? 'superseded' : 'created', field: r.field, doc: change.doc,
    from: replaces[0]?.status ?? null, to: r.status, before: replaces, after: [next],
  };
  const replacedIds = new Set(replaces.map((i) => i.id));
  const agreedBefore = baseline.filter((b) => replacedIds.has(b.id));
  return {
    items: out,
    baseline: [...baseline.filter((b) => !replacedIds.has(b.id)), next],
    record: { changeId: change.id, applied, agreedBefore },
  };
}

/** Undo of "Accept into scope": the ledger and the agreed scope go back exactly. */
export function undoAccept(
  items: readonly LedgerItem[], baseline: readonly LedgerItem[], record: AcceptRecord,
): { items: LedgerItem[]; baseline: LedgerItem[] } {
  const afterIds = new Set(record.applied.after.map((i) => i.id));
  const out: LedgerItem[] = [];
  let restored = false;
  for (const i of items) {
    if (afterIds.has(i.id)) {
      if (!restored) out.push(...record.applied.before);
      restored = true;
    } else out.push(i);
  }
  const keptBaseline = baseline.filter((b) => !afterIds.has(b.id));
  // Put replaced agreed items back where they were in the agreed list.
  const agreed = record.agreedBefore.length > 0 ? [...keptBaseline, ...record.agreedBefore] : keptBaseline;
  const order = new Map(out.map((i, k) => [i.id, k] as const));
  agreed.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return { items: out, baseline: agreed };
}

/** The brief's banner for each agreement state. Never says "client" unless the client said yes. */
export function agreementBanner(a: ScopeAgreement, dateLabel: string): string {
  if (a.state === 'sent') return `Draft — sent to the client to confirm on ${dateLabel}`;
  if (a.state === 'agreed' && a.by === 'client' && a.agreedQuote) return `Agreed with the client on ${dateLabel} (client: "${a.agreedQuote}")`;
  if (a.state === 'agreed') return `Marked agreed by you on ${dateLabel}`;
  return DRAFT_BANNER;
}
