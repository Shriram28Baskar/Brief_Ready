/**
 * POST /api/analyze (spec §7.2). Receives MASKED text only; returns masked offsets.
 * Never logs request bodies. Rules-only until the AI providers land (Phase 5).
 */
import { analyze } from '@/core/pipeline';
import { AnalyzeRequestSchema, MAX_INPUT_CHARS, MIN_INPUT_CHARS, type AnalyzeError } from '@/core/schemas';
import { analyzeLimiter } from './rate-limit';

export const maxDuration = 60;

/** Requests bigger than this can't be a valid 6,000-character analysis (prior ledgers included). */
const MAX_BODY_BYTES = 512 * 1024;

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });

const fail = (error: AnalyzeError['error'], message: string, status: number, headers?: Record<string, string>) =>
  json({ error, message } satisfies AnalyzeError, status, headers);

function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  return fwd?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request: Request): Promise<Response> {
  const rate = analyzeLimiter.check(clientIp(request));
  if (!rate.ok) {
    return fail('rate_limited', 'Too many analyses in a short time. Wait a minute and try again.', 429, {
      'retry-after': String(rate.retryAfterS),
    });
  }

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) return fail('too_long', `Keep the text under ${MAX_INPUT_CHARS.toLocaleString('en-IN')} characters.`, 413);

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail('too_long', `Keep the text under ${MAX_INPUT_CHARS.toLocaleString('en-IN')} characters.`, 413);
    body = JSON.parse(raw);
  } catch {
    return fail('bad_input', 'The request could not be read.', 400);
  }

  // Length first, so the user gets the specific message.
  const text = (body as { maskedText?: unknown } | null)?.maskedText;
  if (typeof text === 'string') {
    if (text.trim().length < MIN_INPUT_CHARS) return fail('too_short', `Paste at least ${MIN_INPUT_CHARS} characters of the request.`, 400);
    if (text.length > MAX_INPUT_CHARS) return fail('too_long', `Keep the text under ${MAX_INPUT_CHARS.toLocaleString('en-IN')} characters.`, 413);
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) return fail('bad_input', 'The request was not in the expected format.', 400);

  const { maskedText, doc, projectType, chat, clientSpeaker } = parsed.data;
  const result = await analyze({ text: maskedText, doc, projectType, chat, clientSpeaker, now: new Date() });
  return json(result);
}
