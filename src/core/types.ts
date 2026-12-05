/**
 * The BriefReady data contract (spec §6.1). Everyone codes against these types.
 * Pure TypeScript: no React, Next or AI SDK imports in src/core.
 *
 * Literal unions are derived from `as const` arrays so the Zod schemas in
 * schemas.ts can reuse the same values (z.enum needs a runtime list).
 */

export const STATUSES = ['confirmed', 'unclear', 'missing'] as const;
export type Status = (typeof STATUSES)[number];

export const PROJECT_TYPES = ['website', 'mobile_app', 'web_app', 'dashboard', 'creative', 'general'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const REASON_CODES = [
  'explicit', 'vague_term', 'hedged', 'relative_date', 'missing_unit', 'unparsed_value',
  'conflict', 'unresolved_reference', 'partial_support', 'not_mentioned', 'user_edited',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

export const FIELD_KEYS = [
  'deliverable', 'size', 'features', 'content_provider', 'design_style',
  'references', 'deadline', 'budget', 'revisions', 'definition_of_done',
  'technical_setup', 'platform', 'audience', 'data_source', 'responsibilities',
  'constraints',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

/** Fields where two different values = conflict. All others are lists. */
export const SINGLE_VALUED: FieldKey[] = ['size', 'deadline', 'budget', 'revisions', 'content_provider'];

export type DocId = 'request' | `reply-${number}`;
/** Offsets into the MASKED text of `doc` on the server; the browser converts to original offsets. */
export interface Span { doc: DocId; start: number; end: number }

export interface Segment { id: string; doc: DocId; speaker: string; span: Span; text: string }

export type Norm =
  | { kind: 'count'; n: number; unit: string }            // 5 pages, 3 screens
  | { kind: 'date'; iso: string }                          // absolute only
  | { kind: 'money'; amount: number; currency: string | null }
  | { kind: 'text'; text: string };                        // normalised lowercase text

export interface Verification {
  layer1: 'pass' | 'repaired' | 'n/a';                     // 'repaired' = matched only after normalisation
  layer2: 'supported' | 'partial' | 'skipped' | 'rules-only';
  layer3: string[];                                        // e.g. ['vague:modern', 'hedge:maybe']
  level: 'ai-verified' | 'rule-detected' | 'rule-checked' | 'none';
}

export interface HistoryEvent {
  at: string;
  kind: 'created' | 'status_changed' | 'edited' | 'dismissed' | 'superseded' | 'confirmed_by_reply' | 'undone';
  from?: Status; to?: Status; note?: string; doc?: DocId;
}

export interface LedgerItem {
  id: string;
  field: FieldKey;
  status: Status;
  reasonCode: ReasonCode;
  reason: string;                 // template text
  value: string | null;           // verbatim client words; null for Missing
  norm: Norm | null;
  polarity: 'required' | 'excluded';   // 'excluded' when a negation governs the value ("no login")
  quote: string | null;           // sliced from source text by offsets (NEVER the AI's string)
  quoteSpan: Span | null;
  valueSpan: Span | null;
  speaker: string | null;
  display: string;                // template output, e.g. "Pages: 5 pages" / "Budget: To be confirmed"
  foundBy: Array<'rule' | 'ai'>;
  source: 'client' | 'checklist' | 'user';
  verification: Verification;
  userState?: 'edited' | 'added' | 'dismissed' | 'downgraded';
  userText?: string;              // what the user typed; shown with "Edited by you"
  questionIds: string[];
  history: HistoryEvent[];
}

export interface Rejection {
  field: string; quote: string | null; value: string | null;
  layer: 1 | 2 | 3; reason: string;     // e.g. 'Quote not found in the request'
}

export interface Question {
  id: string; field: FieldKey; itemIds: string[];
  priority: 'P1' | 'P2'; score: number;
  text: { en: string; hinglish: string };
  why: 'price' | 'deadline' | 'scope' | 'responsibility';
  selected: boolean; userText?: string;
}

export const ENGINES = ['gemini', 'groq', 'rules-only', 'replay'] as const;

export interface AnalysisResult {
  projectType: ProjectType;
  projectTypeSource: 'user' | 'auto';
  segments: Segment[];
  items: LedgerItem[];
  rejections: Rejection[];        // trust panel
  questions: Question[];          // ranked, max 7
  engine: (typeof ENGINES)[number];
  model: string | null;
  notices: string[];
  timingsMs: Record<string, number>;
}
