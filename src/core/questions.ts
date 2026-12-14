/**
 * Questions (spec §6.6): template-generated in English and Hinglish, ranked, one per open field,
 * capped at 7. The only variable parts are the client's own words; no AI rephrasing.
 */
import { isRetailContext, typeForField } from './checklists';
import { dismissedClientFields } from './ledger';
import type { ThirdPartyMention } from './rules/third-party';
import { MAX_QUESTIONS } from './schemas';
import { FIELD_KEYS, type FieldKey, type LedgerItem, type ProjectType, type Question } from './types';

export { MAX_QUESTIONS };
export type Lang = 'en' | 'hinglish';
export type CopyFormat = 'whatsapp' | 'email' | 'plain';
interface Text { en: string; hinglish: string }

const WEIGHT: Partial<Record<FieldKey, number>> = {
  budget: 10, deliverable: 10, size: 9, features: 9, deadline: 9, data_source: 8, platform: 7, content_provider: 7,
  revisions: 6, definition_of_done: 6, design_style: 5, references: 5, technical_setup: 5, audience: 4,
};
const OTHER_WEIGHT = 3;
// technical_setup (CMS, hosting) drives cost more than reference links, so it wins their tie (both weigh 5).
const TIE_ORDER: readonly FieldKey[] = ['deliverable', 'size', 'features', 'deadline', 'budget', 'content_provider', 'revisions', 'definition_of_done', 'technical_setup'];
const P1_COUNT = 3;

const WHY: Partial<Record<FieldKey, Question['why']>> = {
  budget: 'price', deadline: 'deadline', size: 'scope', features: 'scope', deliverable: 'scope',
  content_provider: 'responsibility', responsibilities: 'responsibility',
};

const ASK: Record<FieldKey, Text> = {
  deliverable: { en: 'What exactly should I deliver at the end?', hinglish: 'End mein exactly kya deliver karna hai?' },
  size: { en: 'How many pages, screens or items do you need?', hinglish: 'Kitne pages, screens ya items chahiye?' },
  features: { en: 'Which features are a must-have?', hinglish: 'Kaun se features zaroori hain?' },
  content_provider: { en: 'Will you provide the text, images and logo, or should I?', hinglish: 'Text, images aur logo aap denge ya main banaun?' },
  design_style: { en: 'Could you share 2–3 websites whose look you like?', hinglish: '2–3 websites bhej sakte hain jinka look aapko pasand hai?' },
  references: { en: 'Are there any examples or competitors you like?', hinglish: 'Koi examples ya competitors hain jo aapko pasand hain?' },
  deadline: { en: 'What exact date do you need it by?', hinglish: 'Kis exact date tak chahiye?' },
  budget: { en: 'What budget do you have in mind, with currency (₹ or $)?', hinglish: 'Budget kitna socha hai, currency ke saath (₹ ya $)?' },
  revisions: { en: 'How many rounds of changes should the price include?', hinglish: 'Price mein kitne rounds ke changes include hone chahiye?' },
  definition_of_done: { en: 'When will you consider it finished: handover, launch or sign-off?', hinglish: 'Kab finished maanenge: handover, launch ya sign-off?' },
  technical_setup: { en: 'Any tools, hosting or technical setup I should use?', hinglish: 'Koi tools, hosting ya technical setup use karna hai?' },
  platform: { en: 'Where will it run or be published?', hinglish: 'Yeh kahan chalega ya publish hoga?' },
  audience: { en: 'Who will use it, and with which roles?', hinglish: 'Isse kaun use karega, aur kaunse roles honge?' },
  data_source: { en: 'What data will it use, and how do I access it?', hinglish: 'Kaunsa data use hoga, aur main use kaise access karun?' },
  responsibilities: { en: 'Who will handle which tasks?', hinglish: 'Kaunsa kaam kaun karega?' },
  constraints: { en: 'Any limits I should know about, like licences or brand rules?', hinglish: 'Koi limits hain, jaise licences ya brand rules?' },
};

/** Apps: what drives cost is login, payments and other connected services, not "tools". */
const APP_SETUP_ASK: Text = {
  en: 'Do users need to log in, and should it take payments or connect to any other services?',
  hinglish: 'Users ko login karna hoga? Aur kya payments ya koi aur services connect karni hain?',
};

const LOGIN_RE = /(?<![\p{L}\p{N}])(log ?in|login|sign ?in|sign ?up|accounts?|लॉगिन)(?![\p{L}\p{N}])/iu;
const PAYMENT_RE = /(?<![\p{L}\p{N}])(payments?|pay|checkout|upi|razorpay|stripe|पेमेंट)(?![\p{L}\p{N}])/iu;

/** The app setup question without what the client's Confirmed features already settle (login, payments). */
function appSetupAsk(features: readonly string[]): Text {
  const login = features.some((f) => LOGIN_RE.test(f));
  const payments = features.some((f) => PAYMENT_RE.test(f));
  if (login && payments) {
    return {
      en: 'Should it connect to any other services besides login and payments, like maps, SMS or WhatsApp?',
      hinglish: 'Login aur payments ke alawa koi aur services connect karni hain, jaise maps, SMS ya WhatsApp?',
    };
  }
  if (payments) {
    return {
      en: 'Do users need to log in, and should it connect to any other services besides payments?',
      hinglish: 'Users ko login karna hoga? Aur payments ke alawa koi aur services connect karni hain?',
    };
  }
  if (login) return { en: 'Should it take payments or connect to any other services?', hinglish: 'Kya payments ya koi aur services connect karni hain?' };
  return APP_SETUP_ASK;
}

const ASK_BY_TYPE: Partial<Record<ProjectType, Partial<Record<FieldKey, Text>>>> = {
  website: { size: { en: 'How many pages do you need?', hinglish: 'Kitne pages chahiye?' } },
  mobile_app: {
    size: { en: 'How many screens do you need?', hinglish: 'Kitni screens chahiye?' },
    platform: { en: 'Should it be on iOS, Android or both?', hinglish: 'iOS, Android ya dono par chahiye?' },
    design_style: { en: 'Could you share 2–3 apps whose look you like?', hinglish: '2–3 apps bhej sakte hain jinka look aapko pasand hai?' },
    technical_setup: APP_SETUP_ASK,
  },
  web_app: {
    design_style: { en: 'Could you share 2–3 apps or websites whose look you like?', hinglish: '2–3 apps ya websites bhej sakte hain jinka look aapko pasand hai?' },
    technical_setup: APP_SETUP_ASK,
  },
  // Logos, videos and posters: the client may send footage or brand files, but never "the logo".
  creative: {
    size: {
      en: 'What length, size and format do you need (for example a 30-second 9:16 video or an A4 poster)?',
      hinglish: 'Kitni length, size aur kaunsa format chahiye (jaise 30-second 9:16 video ya A4 poster)?',
    },
    platform: { en: 'Where will it be posted?', hinglish: 'Yeh kahan post hoga?' },
    content_provider: {
      en: 'Will you send the footage, script, music or brand files, or should I arrange them?',
      hinglish: 'Footage, script, music ya brand files aap denge, ya main arrange karun?',
    },
    design_style: {
      en: 'Could you share 2–3 designs you like, and any brand colours or fonts?',
      hinglish: '2–3 designs bhej sakte hain jo aapko pasand hain, aur koi brand colours ya fonts?',
    },
  },
  dashboard: { data_source: { en: 'What data should it show, and how do I access it?', hinglish: 'Kaunsa data dikhana hai, aur main use kaise access karun?' } },
};

const REFERENCE_ASK: Text = { en: 'could you send it or describe it here?', hinglish: 'kya aap woh bhej sakte hain ya yahan bata sakte hain?' };
const PLACEHOLDER = /\[(?:EMAIL|LINK|PHONE)_\d+\]/u;

/** A website for a shop or brand: ask whether it sells online (see `isRetailContext`). */
const RETAIL_FEATURES_ASK: Text = {
  en: 'Do you need an online store with cart and payments, or a site that only shows your products?',
  hinglish: 'Online store chahiye, cart aur payments ke saath, ya sirf products dikhane wali site?',
};

/** Size, per deliverable, for a request with several (Round 3, I2.b). */
const SIZE_PART: Partial<Record<ProjectType, Text>> = {
  website: { en: 'how many pages do you need for the website', hinglish: 'Website ke liye kitne pages chahiye' },
  mobile_app: { en: 'how many screens do you need for the app', hinglish: 'App ke liye kitni screens chahiye' },
  creative: { en: 'what size and format for the logo, video or design', hinglish: 'logo, video ya design ka size aur format kya hoga' },
};

/** "How many pages for the website, and what size for the logo…?" when two deliverables each have a size. */
function bundledSizeAsk(types: readonly ProjectType[]): Text | null {
  const parts = types.map((t) => SIZE_PART[t]).filter((x): x is Text => !!x);
  if (parts.length < 2) return null;
  const [a, b] = parts;
  return {
    en: `${a.en.charAt(0).toUpperCase()}${a.en.slice(1)}, and ${b.en}?`,
    hinglish: `${a.hinglish}, aur ${b.hinglish}?`,
  };
}

/** Units that give each deliverable its size ("5 pages" is the website's); any other unit is a creative size. */
const SIZE_UNITS: Partial<Record<ProjectType, readonly string[]>> = { website: ['page', 'section'], mobile_app: ['screen'] };
const NON_CREATIVE_UNITS = Object.values(SIZE_UNITS).flat();
const coversType = (unit: string, t: ProjectType) => {
  const u = unit.replace(/s$/u, '');
  return t === 'creative' ? !NON_CREATIVE_UNITS.includes(u) : (SIZE_UNITS[t] ?? []).includes(u);
};

/**
 * A size is given for some deliverables but not others (I2.b): the first deliverable with no size,
 * and the client's size words to quote. Null unless every stated size is a parsed count, so a
 * free-text size ("small") never triggers a second question.
 */
function sizeGap(items: readonly LedgerItem[], types: readonly ProjectType[]): { type: ProjectType; said: string } | null {
  const sizes = items.filter((i) => i.field === 'size' && i.userState !== 'dismissed' && i.polarity === 'required' && i.status !== 'missing');
  if (types.length < 2 || sizes.length === 0) return null;
  const units: string[] = [];
  for (const i of sizes) {
    if (i.norm?.kind !== 'count' || !i.value) return null;
    units.push(i.norm.unit);
  }
  const open = types.find((t) => SIZE_PART[t] && !units.some((u) => coversType(u, t)));
  return open ? { type: open, said: sizes[0].value! } : null;
}

export function askFor(field: FieldKey, type: ProjectType, retail = false, types: readonly ProjectType[] = [type]): Text {
  if (field === 'size') {
    const bundled = bundledSizeAsk(types);
    if (bundled) return bundled;
  }
  if (retail && type === 'website' && field === 'features') return RETAIL_FEATURES_ASK;
  return ASK_BY_TYPE[type]?.[field] ?? ASK[field];
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const isOpen = (i: LedgerItem) => i.userState !== 'dismissed' && (i.status === 'unclear' || i.status === 'missing');
const factor = (i: LedgerItem) => (i.status === 'missing' ? 1 : i.reasonCode === 'conflict' ? 1.1 : 0.8);
const tieRank = (f: FieldKey) => {
  const k = TIE_ORDER.indexOf(f);
  return k >= 0 ? k : TIE_ORDER.length + FIELD_KEYS.indexOf(f);
};

function questionText(field: FieldKey, type: ProjectType, items: readonly LedgerItem[], retail: boolean, types: readonly ProjectType[]): Text {
  const ask = askFor(field, type, retail, types);
  const unclear = items.filter((i) => i.status === 'unclear' && i.value);
  const values = [...new Set(unclear.map((i) => i.value!))];
  if (values.length === 0 || values.some((v) => PLACEHOLDER.test(v))) return ask;
  // An amount was given ("40k"): acknowledge it and ask only for what is missing, the exact figure and currency.
  const stated = field === 'budget' ? unclear.find((i) => i.norm?.kind === 'money') : undefined;
  if (stated && values.length === 1) {
    return {
      en: `You said "${stated.value}" — can you confirm the exact amount and currency (₹ or $)?`,
      hinglish: `Aapne "${stated.value}" likha — kya aap exact amount aur currency (₹ ya $) confirm kar sakte hain?`,
    };
  }
  const tail = unclear.every((i) => i.reasonCode === 'unresolved_reference') ? REFERENCE_ASK : { en: lowerFirst(ask.en), hinglish: lowerFirst(ask.hinglish) };
  if (values.length > 1) {
    const [a, b] = values;
    return { en: `You mentioned "${a}" and "${b}" — ${tail.en}`, hinglish: `Aapne "${a}" aur "${b}" dono likha — ${tail.hinglish}` };
  }
  const v = values[0];
  const lead = unclear[0].reasonCode === 'unresolved_reference' ? `You mentioned "${v}"` : `You said "${v}"`;
  return { en: `${lead} — ${tail.en}`, hinglish: `Aapne "${v}" likha — ${tail.hinglish}` };
}

/** Third on the list: who pays for and owns the paid services the client named (I2.c). */
export const THIRD_PARTY_QUESTION_ID = 'q:third-party';
const THIRD_PARTY_RANK = 2;
const joinAnd = (xs: readonly string[], and: string) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${and} ${xs.at(-1)}`);

function thirdPartyQuestion(mentions: readonly ThirdPartyMention[]): Question {
  const words = mentions.map((m) => `"${m.words}"`);
  const labels = mentions.map((m) => m.label);
  const accounts = mentions.length === 1 ? 'account' : 'accounts';
  const hiLabels = joinAnd(labels, 'aur');
  return {
    id: THIRD_PARTY_QUESTION_ID,
    field: 'responsibilities',
    itemIds: [],
    priority: 'P1',
    score: 0,
    text: {
      en: `You mentioned ${joinAnd(words, 'and')}. Who will pay for and own the ${joinAnd(labels, 'and')} ${accounts}?`,
      hinglish: `Aapne ${joinAnd(words, 'aur')} likha. ${hiLabels.charAt(0).toUpperCase()}${hiLabels.slice(1)} ${accounts} ka kharcha kaun dega, aur woh kiske naam par ${mentions.length === 1 ? 'hoga' : 'honge'}?`,
    },
    why: 'price',
    selected: true,
  };
}

export function buildQuestions(
  items: readonly LedgerItem[], projectType: ProjectType, types: readonly ProjectType[] = [projectType],
  thirdParty: readonly ThirdPartyMention[] = [],
): Question[] {
  const byField = new Map<FieldKey, LedgerItem[]>();
  for (const i of items.filter(isOpen)) byField.set(i.field, [...(byField.get(i.field) ?? []), i]);
  for (const f of dismissedClientFields(items, projectType)) if (!byField.has(f)) byField.set(f, []);
  // One deliverable's size given, another's not: ask for the missing one (I2.b).
  const gap = byField.has('size') ? null : sizeGap(items, types);
  if (gap) byField.set('size', []);
  const ranked = [...byField].map(([field, xs]) => ({
    field, xs, score: Math.round((WEIGHT[field] ?? OTHER_WEIGHT) * (xs.length > 0 ? Math.max(...xs.map(factor)) : 1) * 100) / 100,
  }));
  ranked.sort((a, b) => b.score - a.score || tieRank(a.field) - tieRank(b.field));
  const retail = isRetailContext(items);
  const features = items.filter((i) => i.field === 'features' && i.status === 'confirmed' && i.userState !== 'dismissed' && i.polarity !== 'excluded')
    .map((i) => i.userText ?? i.value ?? '');
  const textFor = (field: FieldKey, xs: LedgerItem[]): Text => {
    const t = questionText(field, typeForField(types, field), xs, retail, types);
    return t === APP_SETUP_ASK ? appSetupAsk(features) : t;
  };
  const list: Question[] = ranked.map(({ field, xs, score }) => ({
    id: `q:${field}`,
    field,
    itemIds: xs.map((i) => i.id),
    priority: 'P1' as const,
    score,
    text: field === 'size' && gap ? sizeGapText(gap.said, gap.type) : textFor(field, xs),
    why: WHY[field] ?? 'scope',
    selected: true,
  }));
  if (thirdParty.length > 0) list.splice(Math.min(THIRD_PARTY_RANK, list.length), 0, thirdPartyQuestion(thirdParty));
  return list.slice(0, MAX_QUESTIONS).map((q, k) => ({ ...q, priority: k < P1_COUNT ? 'P1' : 'P2' }));
}

function sizeGapText(said: string, type: ProjectType): Text {
  const part = SIZE_PART[type]!;
  return { en: `You said "${said}" — ${part.en}?`, hinglish: `Aapne "${said}" likha — ${part.hinglish.charAt(0).toLowerCase()}${part.hinglish.slice(1)}?` };
}

export function attachQuestions(
  items: readonly LedgerItem[], projectType: ProjectType, types: readonly ProjectType[] = [projectType],
  thirdParty: readonly ThirdPartyMention[] = [],
): { items: LedgerItem[]; questions: Question[] } {
  const questions = buildQuestions(items, projectType, types, thirdParty);
  const linked = items.map((i) => ({ ...i, questionIds: questions.filter((q) => q.itemIds.includes(i.id)).map((q) => q.id) }));
  return { items: linked, questions };
}

export function keepUserChoices(next: readonly Question[], prev: readonly Question[]): Question[] {
  const old = new Map(prev.map((q) => [q.id, q] as const));
  return next.map((q) => {
    const p = old.get(q.id);
    if (!p) return q;
    const out: Question = { ...q, selected: p.selected };
    if (p.userText !== undefined) out.userText = p.userText;
    return out;
  });
}

/**
 * The user's choices after a change to question(s) `id`: the shown questions (with the patch)
 * plus every remembered choice for a question not shown now, e.g. one whose item is dismissed.
 */
export function rememberChoice(
  prev: readonly Question[], shown: readonly Question[], id: string | readonly string[], patch: Partial<Pick<Question, 'selected' | 'userText'>>,
): Question[] {
  const ids = new Set(shown.map((q) => q.id));
  const targets = new Set(typeof id === 'string' ? [id] : id);
  return [...prev.filter((q) => !ids.has(q.id)), ...shown.map((q) => (targets.has(q.id) ? { ...q, ...patch } : q))];
}

const COPY = {
  whatsappHello: { en: 'Hi! A few quick questions before I quote:', hinglish: 'Hi! Quote dene se pehle kuch quick sawaal:' },
  whatsappBye: 'Rough answers are fine 🙂',
  emailSubject: 'Subject: A few questions before I quote',
  emailIntro: { en: 'Before I quote, could you help me with these?', hinglish: 'Quote dene se pehle, kya aap in sawaalon mein help kar sakte hain?' },
} as const;

export function formatQuestions(questions: readonly Question[], format: CopyFormat, lang: Lang): string {
  const lines = questions.filter((q) => q.selected).map((q, k) => `${k + 1}. ${q.userText ?? q.text[lang]}`);
  if (lines.length === 0) return '';
  switch (format) {
    case 'plain': return lines.join('\n');
    case 'whatsapp': return [COPY.whatsappHello[lang], '', ...lines, '', COPY.whatsappBye].join('\n');
    case 'email': return [COPY.emailSubject, '', 'Hi,', '', COPY.emailIntro[lang], '', ...lines, '', 'Thanks,', '[Your name]'].join('\n');
  }
}

/**
 * Proposer context for a reply (spec §7.5): the selected open fields with their template
 * question (no client words), in rank order. Used by the API and by the eval/record scripts.
 */
export function openQuestionContext(questions: readonly Pick<Question, 'field' | 'selected'>[], type: ProjectType): { field: FieldKey; text: string }[] {
  return [...new Set(questions.filter((q) => q.selected).map((q) => q.field))].map((field) => ({ field, text: askFor(field, type).en }));
}
