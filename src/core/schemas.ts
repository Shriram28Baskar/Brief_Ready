/**
 * Zod schemas for the contract (spec §6.1, §7.2, §7.3).
 *
 * Model-facing schemas (ProposerModelSchema, VerifierModelSchema) are kept FLAT with
 * no length/regex/array limits: Gemini has schema-complexity limits, so limits are
 * enforced in code after parsing (spec §2.3, §7.3). They deliberately have no
 * status, claim or speaker field — the AI only points; code decides.
 */
import { z } from 'zod';
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from './limits';
import { ENGINES, FIELD_KEYS, HISTORY_KINDS, PROJECT_TYPES, REASON_CODES, STATUSES } from './types';

export { MAX_INPUT_CHARS, MIN_INPUT_CHARS };
export const MAX_QUESTIONS = 7;

/** Code-side limits applied to proposer output after parsing (§7.3). */
export const PROPOSER_LIMITS = { maxItems: 40, maxQuoteChars: 300, maxValueChars: 120 } as const;

// ---------- model-facing ----------

export const ProposerModelSchema = z.object({
  items: z.array(
    z.object({
      field: z.enum(FIELD_KEYS),
      segmentId: z.string(),
      quote: z.string(),
      value: z.string(),
    }),
  ),
  projectTypeGuess: z.enum(PROJECT_TYPES).nullable(),
});
export type ProposerModelOutput = z.infer<typeof ProposerModelSchema>;

export const VerifierModelSchema = z.object({
  verdicts: z.array(
    z.object({
      id: z.string(),
      verdict: z.enum(['supported', 'partial', 'unsupported']),
      reason: z.string(),
    }),
  ),
});
export type VerifierModelOutput = z.infer<typeof VerifierModelSchema>;

// ---------- contract ----------

const FieldKeySchema = z.enum(FIELD_KEYS);
const StatusSchema = z.enum(STATUSES);

export const DocIdSchema = z.union([z.literal('request'), z.templateLiteral(['reply-', z.number().int().positive()])]);

export const SpanSchema = z.object({
  doc: DocIdSchema,
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});

export const SegmentSchema = z.object({
  id: z.string(),
  doc: DocIdSchema,
  speaker: z.string(),
  span: SpanSchema,
  text: z.string(),
  transcribed: z.enum(['screenshot', 'voice']).optional(),
});

export const NormSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('count'), n: z.number(), unit: z.string() }),
  z.object({ kind: z.literal('date'), iso: z.string() }),
  z.object({ kind: z.literal('money'), amount: z.number(), currency: z.string().nullable() }),
  z.object({ kind: z.literal('text'), text: z.string() }),
]);

export const VerificationSchema = z.object({
  layer1: z.enum(['pass', 'repaired', 'n/a']),
  layer2: z.enum(['supported', 'partial', 'skipped', 'rules-only']),
  layer3: z.array(z.string()),
  level: z.enum(['ai-verified', 'rule-detected', 'rule-checked', 'none']),
});

export const HistoryEventSchema = z.object({
  at: z.string(),
  kind: z.enum(HISTORY_KINDS),
  from: StatusSchema.optional(),
  to: StatusSchema.optional(),
  note: z.string().optional(),
  doc: DocIdSchema.optional(),
});

export const LedgerItemSchema = z.object({
  id: z.string(),
  field: FieldKeySchema,
  status: StatusSchema,
  reasonCode: z.enum(REASON_CODES),
  reason: z.string(),
  value: z.string().nullable(),
  norm: NormSchema.nullable(),
  polarity: z.enum(['required', 'excluded']),
  quote: z.string().nullable(),
  quoteSpan: SpanSchema.nullable(),
  valueSpan: SpanSchema.nullable(),
  speaker: z.string().nullable(),
  display: z.string(),
  foundBy: z.array(z.enum(['rule', 'ai'])),
  source: z.enum(['client', 'checklist', 'user']),
  verification: VerificationSchema,
  userState: z.enum(['edited', 'added', 'dismissed', 'downgraded']).optional(),
  userText: z.string().optional(),
  transcribed: z.enum(['screenshot', 'voice']).optional(),
  questionIds: z.array(z.string()),
  history: z.array(HistoryEventSchema),
});

export const RejectionSchema = z.object({
  field: z.string(),
  quote: z.string().nullable(),
  value: z.string().nullable(),
  layer: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  reason: z.string(),
});

export const QuestionSchema = z.object({
  id: z.string(),
  field: FieldKeySchema,
  itemIds: z.array(z.string()),
  priority: z.enum(['P1', 'P2']),
  score: z.number(),
  text: z.object({ en: z.string(), hinglish: z.string() }),
  why: z.enum(['price', 'deadline', 'scope', 'responsibility']),
  selected: z.boolean(),
  userText: z.string().optional(),
});

export const AiFallbackSchema = z.object({
  reason: z.enum(['busy', 'timeout', 'error']),
  retryAfterS: z.number().int().nonnegative().optional(),
});

export const AnalysisResultSchema = z.object({
  projectType: z.enum(PROJECT_TYPES),
  // Results from Round 2 (sessions, an older server) have no list: it is then just the project type.
  projectTypes: z.array(z.enum(PROJECT_TYPES)).default([]),
  projectTypeSource: z.enum(['user', 'auto']),
  segments: z.array(SegmentSchema),
  items: z.array(LedgerItemSchema),
  rejections: z.array(RejectionSchema),
  questions: z.array(QuestionSchema).max(MAX_QUESTIONS),
  engine: z.enum(ENGINES),
  model: z.string().nullable(),
  notices: z.array(z.string()),
  timingsMs: z.record(z.string(), z.number()),
  aiFallback: AiFallbackSchema.optional(),
}).transform((r) => ({ ...r, projectTypes: r.projectTypes.length > 0 ? r.projectTypes : [r.projectType] }));

export const ScopeAgreementSchema = z.object({
  state: z.enum(['draft', 'sent', 'agreed']),
  by: z.enum(['client', 'user']).optional(),
  sentAt: z.string().optional(),
  agreedAt: z.string().optional(),
  agreedSpan: SpanSchema.optional(),
  agreedQuote: z.string().optional(),
  baseline: z.array(LedgerItemSchema).optional(),
});

// ---------- API (§7.2) ----------

export const AnalyzeRequestSchema = z.object({
  mode: z.enum(['initial', 'reply']),
  doc: DocIdSchema,
  maskedText: z.string().min(MIN_INPUT_CHARS).max(MAX_INPUT_CHARS),
  projectType: z.union([z.enum(PROJECT_TYPES), z.literal('auto')]),
  chat: z.boolean(),
  clientSpeaker: z.string().optional(),
  prior: z.object({ items: z.array(LedgerItemSchema), questions: z.array(QuestionSchema) }).optional(),
  forceEngine: z.literal('rules').optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeErrorSchema = z.object({
  error: z.enum(['too_long', 'too_short', 'rate_limited', 'bad_input']),
  message: z.string(),
});
export type AnalyzeError = z.infer<typeof AnalyzeErrorSchema>;

export const AnalyzeResponseSchema = z.union([AnalysisResultSchema, AnalyzeErrorSchema]);
