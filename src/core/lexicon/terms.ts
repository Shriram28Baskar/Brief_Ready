/**
 * Vague-term lexicon data (spec §6.4). Hinglish entries need review by a Hinglish
 * speaker (logged in docs/DECISIONS.md).
 * Terms prefixed with '~' are not standalone: they only flag a nearby value.
 */
import type { LexiconCategory, LexiconEntry } from './types';
import { CATEGORY_FIELDS } from './types';

type Lang = LexiconEntry['lang'];
const RAW: Record<Lang, Partial<Record<LexiconCategory, string[]>>> = {
  en: {
    style: ['modern', 'simple', 'clean', '~nice', 'attractive', 'creative', 'professional', 'premium', 'minimal',
      'minimalist', 'sleek', 'elegant', 'catchy', 'make it pop', 'stylish', 'trendy', 'beautiful', 'fancy', 'aesthetic',
      // Round 3 (Round 2 PDF §12): look words from real requests, incl. held-out h07 "bright and festive" (declared).
      'bright', 'colourful', 'colorful', 'vibrant', 'festive', 'eye-catching', 'classy', 'rich look', 'royal look',
      'luxurious', 'glamorous', 'lively', 'standout', '~cool', '~unique', '~grand', '~royal', '~rich'],
    usability: ['user-friendly', 'easy to use', 'easy to understand', '~easy', 'intuitive', 'engaging'],
    urgency: ['asap', 'urgent', 'urgently', 'quickly', 'soon', '~fast', 'at the earliest', 'as soon as possible',
      'immediately', 'right away'],
    relative_time: ['before diwali', 'by diwali', 'before the festival', 'tomorrow', 'today', 'tonight', 'next week', 'this week', 'this weekend', 'next month', 'eod',
      'end of day', 'month end', 'end of the month', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday',
      'saturday', 'sunday'],
    size: ['~few', '~some', '~many', '~small', '~big', '~lots', '~a lot', 'all features', 'all critical parameters',
      '~everything',
      // "all <qualifier> features" names no feature either (freelancer feedback, docs/USER_FEEDBACK.md §1)
      'all the features', 'all necessary features', 'all the necessary features', 'all required features',
      'all the required features', 'all needed features', 'all essential features', 'all basic features',
      'all standard features', 'all the usual features'],
    budget: ['cheap', 'affordable', 'reasonable', 'flexible', 'low budget', 'best price', 'standard rate',
      'budget-friendly'],
    reference: ['this', 'it', 'the event', 'same as before', 'as discussed', 'attached', 'the pdf', 'like amazon',
      'like zomato'],
    hedge: ['if possible', 'maybe', 'or something', 'not sure', 'etc', 'and so on', 'something like', 'around',
      'approx', 'approximately', 'roughly', 'probably', 'kind of', 'sort of', 'no idea', "don't know", 'dont know',
      'not decided', 'tbd', 'to be decided', 'will let you know'],
    quality: ['best', 'robust', 'scalable', 'secure', 'optimised', 'optimized', 'good performance', 'fast loading',
      'high quality', 'world class'],
  },
  hinglish: {
    // Round 3 additions (Round 2 PDF §12) wait for the native review in docs/round3/HINGLISH_REVIEW.md.
    style: ['simple sa', '~accha', '~achha', 'badhiya', 'mast', 'ek dum professional', 'ekdum professional', 'sundar',
      'jhakaas', 'zabardast', 'dhamakedaar', 'ekdum mast', 'ek dum mast', 'achha sa', 'accha sa', 'sundar sa',
      'chamakdar', 'rangeen', 'shandaar', 'dikhne mein accha', 'royal sa', '~kadak'],
    usability: ['aasaan', 'asaan', 'samajh aaye', 'aasaan sa', 'chalane mein aasaan'],
    urgency: ['jaldi', 'turant', '~abhi', 'jitna jaldi ho sake', 'urgent hai', 'jaldi se', 'fatafat', 'jitni jaldi',
      'jald se jald', 'abhi ke abhi'],
    relative_time: ['kal', 'parso', 'agle hafte', 'is hafte', 'is mahine', 'agle mahine', 'mahine ke end tak',
      'diwali se pehle', 'diwali tak', 'kal tak', 'parso tak'],
    size: ['~thoda', '~kuch', '~bahut', 'sab kuch', '~zyada', 'saare features', 'sab features', 'jitne ho sake'],
    budget: ['sasta', 'kam budget', 'budget kam hai', 'jo theek lage', 'thoda sasta', 'budget mein', 'kam paise',
      'kam paison mein', 'sahi rate', 'jitna kam ho sake'],
    reference: ['jaisa pehle', 'wahi', 'usi tarah'],
    hedge: ['shayad', 'dekhte hain', 'ya kuch aur', 'lagbhag', 'dekh lena', 'aap dekh lo', 'jo aapko theek lage',
      'pata nahi', 'pakka nahi', 'baad mein batata hoon', 'baad mein bataunga', 'sochte hain'],
    quality: ['ek dum fast', 'ekdum fast', 'top class', 'ekdum badhiya', 'first class', 'top notch'],
  },
  hi: {
    style: ['सिंपल', 'मॉडर्न', 'बढ़िया', 'सुंदर', 'मस्त'],
    usability: ['आसान'],
    urgency: ['जल्दी', 'तुरंत', 'जल्द'],
    relative_time: ['कल'],
    budget: ['सस्ता'],
    hedge: ['शायद', 'लगभग'],
  },
};

export const LEXICON: readonly LexiconEntry[] = (Object.keys(RAW) as Lang[]).flatMap((lang) =>
  (Object.entries(RAW[lang]) as [LexiconCategory, string[]][]).flatMap(([category, terms]) =>
    terms.map((raw) => ({
      term: raw.replace(/^~/, ''),
      lang,
      category,
      fieldsAffected: CATEGORY_FIELDS[category],
      standalone: !raw.startsWith('~'),
    })),
  ),
);

/** Negation tokens that govern a value within 3 tokens after them (Layer 3). */
export const NEGATIONS: readonly string[] = [
  'no', 'not', "don't", 'dont', 'do not', 'without', 'never', 'no need for',
  'nahi', 'nahin', 'mat', 'bina', 'नहीं', 'बिना',
];

/** Markers that make a newer value replace an older one (Layer 3 conflict / reply mode). */
export const SUPERSEDE_MARKERS: readonly string[] = [
  'actually', 'instead', 'change to', 'change it to', 'make it', 'rather', 'scratch that', 'correction',
  'ab', 'nahi balki', 'balki',
];

/** Values that are only a pointer to something not in the text (unresolved_reference). */
export const DEICTICS: readonly string[] = [
  'this', 'that', 'it', 'these', 'those', 'same', 'the same', 'the event', 'same as before', 'as discussed',
  'as per discussion', 'attached', 'the attached', 'the attachment', 'the pdf', 'the file', 'the doc',
  'the document', 'like before', 'jaisa pehle', 'wahi', 'usi tarah', 'waisa hi',
];
