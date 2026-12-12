/**
 * Stateless client clarification link (Round 3 improvement 2, Round 2 PDF §12).
 *
 * The freelancer's open questions and the Confirmed summary travel in the link itself, after the
 * `#` (`/fill#…`), which browsers never send to a server: nothing is stored anywhere. The client
 * answers on the page and sends back a structured text reply; the freelancer pastes it into the
 * Reply tab, where it runs through the normal pipeline:
 *  - our header and question lines get a non-client speaker, so our words never count as theirs;
 *  - each answer is matched to its question by code (never by the AI), as a fallback candidate for
 *    that question's field when no rule or AI candidate already covers it; Layers 1–4 still decide.
 *
 * This module holds the payload contract and the reply format. Compression and the URL live in
 * the browser (src/ui/fill-link.ts). Pure TypeScript.
 */
import { z } from 'zod';
import { FIELD_LABELS } from './display';
import type { Candidate } from './rules/candidate';
import { FIELD_KEYS, type FieldKey, type Segment } from './types';

export const FILL_VERSION = 1;
export const FILL_HEADER = 'BriefReady reply · ref';
/** Speaker of the header and question lines in a pasted filled reply. Never the client. */
export const FILL_SPEAKER = 'briefready';
export const FILL_LIMITS = { questions: 7, confirmed: 40, chars: 300, project: 60 } as const;

const line = z.string().min(1).max(FILL_LIMITS.chars).refine((s) => !/[\r\n]/u.test(s), 'single line');

export const FillPayloadSchema = z.object({
  v: z.literal(FILL_VERSION),
  ref: z.string().regex(/^[A-Z0-9]{4,10}$/u),
  lang: z.enum(['en', 'hinglish']),
  project: z.string().max(FILL_LIMITS.project),
  confirmed: z.array(line).max(FILL_LIMITS.confirmed),
  questions: z.array(z.object({
    n: z.number().int().min(1).max(FILL_LIMITS.questions),
    field: z.enum(FIELD_KEYS),
    text: line,
    priority: z.enum(['P1', 'P2']),
  })).min(1).max(FILL_LIMITS.questions),
}).strict();

export type FillPayload = z.infer<typeof FillPayloadSchema>;

export type DecodedFill = { ok: true; payload: FillPayload } | { ok: false; error: 'bad_link' };

export const encodeFillPayload = (p: FillPayload): string => JSON.stringify(FillPayloadSchema.parse(p));

/** Untrusted input (anyone can edit a link): parsed and schema-checked, never trusted. */
export function decodeFillPayload(json: string): DecodedFill {
  if (json.length > 64 * 1024) return { ok: false, error: 'bad_link' };
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'bad_link' };
  }
  const r = FillPayloadSchema.safeParse(data);
  if (!r.success) return { ok: false, error: 'bad_link' };
  const ns = r.data.questions.map((q) => q.n);
  if (new Set(ns).size !== ns.length) return { ok: false, error: 'bad_link' };
  return { ok: true, payload: r.data };
}

const oneLine = (s: string) => s.replace(/\s+/gu, ' ').trim();

/**
 * The reply the client sends back. Exactly:
 *   BriefReady reply · ref <ref> · answered <k> of <n>   (the count is optional when parsing)
 *   Q<n> · <Field label>: <question>
 *   A<n>: <answer>
 * Unanswered questions are left out; an answer is one line.
 */
export function formatFillReply(p: FillPayload, answers: Readonly<Record<number, string>>): string {
  const out: string[] = [];
  for (const q of p.questions) {
    const a = oneLine(answers[q.n] ?? '');
    if (!a) continue;
    out.push(`Q${q.n} · ${FIELD_LABELS[q.field]}: ${oneLine(q.text)}`, `A${q.n}: ${a}`);
  }
  return [`${FILL_HEADER} ${p.ref} · answered ${out.length / 2} of ${p.questions.length}`, ...out].join('\n');
}

const HEADER_RE = /^[ \t]*BriefReady reply · ref ([A-Z0-9]{4,10})(?: · answered \d{1,2} of (\d{1,2}))?[ \t]*$/u;
const Q_RE = /^[ \t]*Q(\d{1,2}) · ([^:\n]{1,40}): /u;
const A_RE = /^[ \t]*A(\d{1,2}):[ \t]*/u;
const FIELD_BY_LABEL = new Map(Object.entries(FIELD_LABELS).map(([k, v]) => [v.toLowerCase(), k as FieldKey] as const));

export interface FillLine { kind: 'header' | 'question' | 'answer' | 'other'; start: number; end: number; msgStart: number; n?: number }

/** Lines of a filled reply, or null when the text does not start with our header. */
export function fillLines(text: string): FillLine[] | null {
  const out: FillLine[] = [];
  let start = 0;
  let headerSeen = false;
  for (let i = 0; i <= text.length; i++) {
    if (i < text.length && text[i] !== '\n') continue;
    const end = i > start && text[i - 1] === '\r' ? i - 1 : i;
    const s = text.slice(start, end);
    if (!headerSeen) {
      if (s.trim() !== '') {
        const h = HEADER_RE.exec(s);
        if (!h) return null;
        headerSeen = true;
        out.push({ kind: 'header', start, end, msgStart: start });
      }
    } else {
      const q = Q_RE.exec(s);
      const a = q ? null : A_RE.exec(s);
      if (q) out.push({ kind: 'question', start, end, msgStart: start, n: Number(q[1]) });
      else if (a) out.push({ kind: 'answer', start, end, msgStart: start + a[0].length, n: Number(a[1]) });
      else out.push({ kind: 'other', start, end, msgStart: start });
    }
    start = i + 1;
  }
  return headerSeen ? out : null;
}

export interface FillAnswer { n: number; field: FieldKey; start: number; end: number }

/** The ref and each answer matched to its question's field (by the field label we wrote). */
export function parseFillReply(text: string): { ref: string; asked: number | null; answers: FillAnswer[] } | null {
  const lines = fillLines(text);
  if (!lines) return null;
  const header = lines.find((l) => l.kind === 'header')!;
  const h = HEADER_RE.exec(text.slice(header.start, header.end))!;
  const ref = h[1];
  const asked = h[2] === undefined ? null : Number(h[2]);
  const fields = new Map<number, FieldKey>();
  const answers: FillAnswer[] = [];
  for (const l of lines) {
    if (l.kind === 'question') {
      const label = Q_RE.exec(text.slice(l.start, l.end))![2].trim().toLowerCase();
      const f = FIELD_BY_LABEL.get(label);
      if (f) fields.set(l.n!, f);
    } else if (l.kind === 'answer') {
      const field = fields.get(l.n!);
      let end = l.end;
      while (end > l.msgStart && /\s/u.test(text[end - 1])) end--;
      if (field && end > l.msgStart && !answers.some((x) => x.n === l.n)) answers.push({ n: l.n!, field, start: l.msgStart, end });
    }
  }
  return { ref, asked, answers };
}

/**
 * For each answer, a candidate for its question's field from the answer's first sentence — only
 * when no rule or AI candidate for that field already sits inside the answer (the precise rule
 * value, e.g. "₹25,000", must win over the whole sentence).
 */
export function fillAnswerCandidates(text: string, segments: readonly Segment[], existing: readonly Candidate[]): Candidate[] {
  const parsed = parseFillReply(text);
  if (!parsed) return [];
  const out: Candidate[] = [];
  for (const a of parsed.answers) {
    const inAnswer = segments.filter((s) => s.span.start >= a.start && s.span.end <= a.end);
    if (inAnswer.length === 0) continue;
    const ids = new Set(inAnswer.map((s) => s.id));
    if (existing.some((c) => c.field === a.field && ids.has(c.segmentId))) continue;
    const seg = inAnswer[0];
    out.push({ field: a.field, segmentId: seg.id, quote: seg.text, value: seg.text, foundBy: ['rule'], valueHint: { start: seg.span.start, end: seg.span.end } });
  }
  return out;
}

export const FILL_NOTICE = 'Read as answers from your client link: each answer is matched to its question.';

/** The resolution count shown after a client-link reply is analysed. `asked` is null for an old reply without the count. */
export function fillNotice(c: { asked: number | null; answered: number; confirmed: number }): string {
  const of = c.asked === null ? `${c.answered} question${c.answered === 1 ? '' : 's'}` : `${c.answered} of ${c.asked} question${c.asked === 1 ? '' : 's'}`;
  const conf = c.confirmed === 0 ? 'none is Confirmed yet' : `${c.confirmed} ${c.confirmed === 1 ? 'is' : 'are'} now Confirmed`;
  return `Read as answers from your client link: your client answered ${of}; ${conf}. Check each one below.`;
}

const clip = (s: string) => {
  const t = oneLine(s);
  return t.length > FILL_LIMITS.chars ? `${t.slice(0, FILL_LIMITS.chars - 1)}…` : t;
};

/**
 * The link's contents from the current review: the brief's Confirmed client lines (what the client
 * already said) and the selected questions in message order, in the chosen language (or as the
 * user edited them). Nothing from Unclear, Missing or rejected items.
 */
export function buildFillPayload(
  briefClientLines: readonly string[],
  projectLabel: string,
  questions: readonly { field: FieldKey; priority: 'P1' | 'P2'; selected: boolean; text: { en: string; hinglish: string }; userText?: string }[],
  lang: 'en' | 'hinglish',
  ref: string,
): FillPayload {
  const chosen = questions.filter((q) => q.selected).slice(0, FILL_LIMITS.questions);
  return FillPayloadSchema.parse({
    v: FILL_VERSION,
    ref,
    lang,
    project: projectLabel.slice(0, FILL_LIMITS.project),
    confirmed: [...new Set(briefClientLines.map(clip).filter(Boolean))].slice(0, FILL_LIMITS.confirmed),
    questions: chosen.map((q, k) => ({ n: k + 1, field: q.field, text: clip(q.userText ?? q.text[lang]), priority: q.priority })),
  });
}
