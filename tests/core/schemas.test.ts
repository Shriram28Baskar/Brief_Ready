import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import {
  AnalysisResultSchema,
  AnalyzeRequestSchema,
  AnalyzeResponseSchema,
  MAX_INPUT_CHARS,
  MIN_INPUT_CHARS,
  ProposerModelSchema,
  VerifierModelSchema,
} from '../../src/core/schemas';
import type { AnalysisResult, DocId, LedgerItem, Question } from '../../src/core/types';
import { FIELD_KEYS, PROJECT_TYPES, SINGLE_VALUED } from '../../src/core/types';

const validResult: AnalysisResult = {
  projectType: 'website',
  projectTypes: ['website'],
  projectTypeSource: 'auto',
  segments: [{ id: 'S1', doc: 'request', speaker: 'client', span: { doc: 'request', start: 0, end: 31 }, text: 'Build a modern website quickly.' }],
  items: [],
  rejections: [],
  questions: [],
  engine: 'rules-only',
  model: null,
  notices: [],
  timingsMs: { total: 3 },
};

describe('contract constants', () => {
  it('has the 16 fields, 6 project types and 5 single-valued fields from §6.1', () => {
    expect(FIELD_KEYS).toHaveLength(16);
    expect(PROJECT_TYPES).toEqual(['website', 'mobile_app', 'web_app', 'dashboard', 'creative', 'general']);
    expect(SINGLE_VALUED).toEqual(['size', 'deadline', 'budget', 'revisions', 'content_provider']);
  });
});

describe('ProposerModelSchema (model-facing, §7.3)', () => {
  it('accepts field/segmentId/quote/value items', () => {
    const out = ProposerModelSchema.parse({
      items: [{ field: 'deliverable', segmentId: 'S1', quote: 'Build a modern website quickly.', value: 'website' }],
      projectTypeGuess: 'website',
    });
    expect(out.items[0]).toEqual({ field: 'deliverable', segmentId: 'S1', quote: 'Build a modern website quickly.', value: 'website' });
  });

  it('drops any status/claim/speaker the model tries to send', () => {
    const out = ProposerModelSchema.parse({
      items: [{ field: 'budget', segmentId: 'S2', quote: 'budget 1 crore', value: '1 crore', status: 'confirmed', claim: 'x', speaker: 'client' }],
      projectTypeGuess: null,
    });
    expect(Object.keys(out.items[0]).sort()).toEqual(['field', 'quote', 'segmentId', 'value']);
  });

  it('rejects unknown fields', () => {
    expect(ProposerModelSchema.safeParse({ items: [{ field: 'price', segmentId: 'S1', quote: 'q', value: 'v' }], projectTypeGuess: null }).success).toBe(false);
  });

  it('is flat: no length/pattern/item limits in the JSON schema sent to Gemini', () => {
    const json = JSON.stringify(z.toJSONSchema(ProposerModelSchema));
    for (const k of ['maxLength', 'minLength', 'pattern', 'maxItems', 'minItems', 'status', 'speaker', 'claim']) {
      expect(json).not.toContain(`"${k}"`);
    }
  });
});

describe('VerifierModelSchema', () => {
  it('accepts verdicts and rejects unknown verdict values', () => {
    expect(VerifierModelSchema.parse({ verdicts: [{ id: 'c1', verdict: 'partial', reason: 'only partly' }] }).verdicts).toHaveLength(1);
    expect(VerifierModelSchema.safeParse({ verdicts: [{ id: 'c1', verdict: 'yes', reason: '' }] }).success).toBe(false);
  });
});

describe('AnalyzeRequestSchema (§7.2)', () => {
  const base = { mode: 'initial', doc: 'request', maskedText: 'Build a modern website quickly.', projectType: 'auto', chat: false };

  it('accepts a valid initial request', () => {
    expect(AnalyzeRequestSchema.safeParse(base).success).toBe(true);
  });
  it('enforces the 15–6000 char window', () => {
    expect(MIN_INPUT_CHARS).toBe(15);
    expect(MAX_INPUT_CHARS).toBe(6000);
    expect(AnalyzeRequestSchema.safeParse({ ...base, maskedText: 'too short' }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ ...base, maskedText: 'a'.repeat(6001) }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ ...base, maskedText: 'a'.repeat(6000) }).success).toBe(true);
  });
  it('accepts reply-n docs only', () => {
    expect(AnalyzeRequestSchema.safeParse({ ...base, mode: 'reply', doc: 'reply-2' }).success).toBe(true);
    expect(AnalyzeRequestSchema.safeParse({ ...base, doc: 'reply-x' }).success).toBe(false);
  });
  it('only allows forceEngine "rules"', () => {
    expect(AnalyzeRequestSchema.safeParse({ ...base, forceEngine: 'rules' }).success).toBe(true);
    expect(AnalyzeRequestSchema.safeParse({ ...base, forceEngine: 'gemini' }).success).toBe(false);
  });
});

describe('AnalysisResultSchema / AnalyzeResponseSchema', () => {
  it('round-trips a valid result', () => {
    expect(AnalysisResultSchema.parse(validResult)).toEqual(validResult);
    expect(AnalyzeResponseSchema.safeParse(validResult).success).toBe(true);
  });
  it('accepts error responses', () => {
    expect(AnalyzeResponseSchema.safeParse({ error: 'too_long', message: 'Over 6,000 characters' }).success).toBe(true);
    expect(AnalyzeResponseSchema.safeParse({ error: 'boom', message: '' }).success).toBe(false);
  });
  it('caps questions at 7', () => {
    const q: Question = { id: 'q', field: 'budget', itemIds: [], priority: 'P1', score: 10, text: { en: 'a', hinglish: 'b' }, why: 'price', selected: true };
    expect(AnalysisResultSchema.safeParse({ ...validResult, questions: Array(8).fill(q) }).success).toBe(false);
  });
});

describe('schema types match types.ts', () => {
  it('infers the same shapes', () => {
    expectTypeOf<z.infer<typeof AnalysisResultSchema>>().toEqualTypeOf<AnalysisResult>();
    expectTypeOf<z.infer<typeof AnalysisResultSchema>['items'][number]>().toEqualTypeOf<LedgerItem>();
    expectTypeOf<z.infer<typeof AnalyzeRequestSchema>['doc']>().toEqualTypeOf<DocId>();
  });
});

describe('Round 3 contract (session v2)', () => {
  it('accepts a Round 2 result with no projectTypes and fills it from projectType', () => {
    const old: Partial<AnalysisResult> = { ...validResult };
    delete old.projectTypes;
    const r = AnalysisResultSchema.parse(old);
    expect(r.projectTypes).toEqual(['website']);
  });

  it('carries an AI fallback reason with retry-after seconds', () => {
    const r = AnalysisResultSchema.parse({ ...validResult, aiFallback: { reason: 'busy', retryAfterS: 7 } });
    expect(r.aiFallback).toEqual({ reason: 'busy', retryAfterS: 7 });
    expect(AnalysisResultSchema.safeParse({ ...validResult, aiFallback: { reason: 'nope' } }).success).toBe(false);
  });
});
