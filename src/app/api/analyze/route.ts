/**
 * POST /api/analyze (spec §7.2). Receives MASKED text only; returns masked offsets.
 * Never logs request bodies. AI ports come from AI_MODE (src/ai/providers.ts); `forceEngine: 'rules'`
 * runs the rules only.
 */
import { aiDeps } from '@/ai/providers';
import { analyze } from '@/core/pipeline';
import { openQuestionContext } from '@/core/questions';
import { AnalyzeRequestSchema, MAX_INPUT_CHARS, MIN_INPUT_CHARS, type AnalyzeError } from '@/core/schemas';
import { analyzeLimiter } from './rate-limit';

export const maxDuration = 60;

/** Requests bigger than this can't be a valid 6,000-character analysis (prior ledgers included). */
const MAX_BODY_BYTES = 512 * 1024;

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });

const fail = (error: AnalyzeError['error'], message: string, status: number, headers?: Record<string, string>) =>
  json({ error, message } satisfies AnalyzeError, status, headers);

/**
 * Client IP from headers the platform sets. Vercel overwrites X-Forwarded-For and sets
 * x-vercel-forwarded-for / x-real-ip; elsewhere only the right-most XFF entry (added by the
 * nearest proxy) is used, never the client-supplied left-most one.
 */
function clientIp(request: Request): string {
  const h = request.headers;
  // Only Vercel's edge sets (and overwrites) these; elsewhere a client could forge them.
  if (process.env.VERCEL) {
    const direct = h.get('x-vercel-forwarded-for') ?? h.get('x-real-ip');
    if (direct?.trim()) return direct.split(',')[0].trim();
  }
  const xff = h.get('x-forwarded-for');
  return xff?.split(',').at(-1)?.trim() || 'unknown';
}

class BodyTooLarge extends Error {}

/** Reads the body as UTF-8, stopping as soon as it passes `max` bytes. */
async function readCapped(request: Request, max: number): Promise<string> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(all);
}

export async function POST(request: Request): Promise<Response> {
  const rate = analyzeLimiter.check(clientIp(request));
  if (!rate.ok) {
    return fail('rate_limited', 'Too many analyses in a short time. Wait a minute and try again.', 429, {
      'retry-after': String(rate.retryAfterS),
    });
  }

  const tooLong = () => fail('too_long', `Keep the text under ${MAX_INPUT_CHARS.toLocaleString('en-IN')} characters.`, 413);
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) return tooLong();

  let body: unknown;
  try {
    body = JSON.parse(await readCapped(request, MAX_BODY_BYTES));
  } catch (e) {
    if (e instanceof BodyTooLarge) return tooLong();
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

  const { mode, maskedText, doc, projectType, chat, clientSpeaker, forceEngine, prior } = parsed.data;
  if ((mode === 'reply') !== (doc !== 'request')) return fail('bad_input', 'A reply must use a reply document id.', 400);
  const deps = forceEngine === 'rules' ? {} : aiDeps({
    AI_MODE: process.env.AI_MODE, GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL,
    AI_PROVIDER: process.env.AI_PROVIDER, AI_PRIMARY_MODEL: process.env.AI_PRIMARY_MODEL, AI_BACKUP_MODEL: process.env.AI_BACKUP_MODEL,
    AI_REQUIRE_ZDR: process.env.AI_REQUIRE_ZDR,
  });
  // Reply mode: only the open fields are used, with template question text, so no client words
  // from the (unmasked) prior ledger are needed here. The merge itself runs in the browser.
  const type = projectType === 'auto' ? 'general' : projectType;
  const openQuestions = mode === 'reply' && prior ? openQuestionContext(prior.questions, type) : undefined;
  const result = await analyze({ text: maskedText, doc, projectType, chat, clientSpeaker, now: new Date(), openQuestions }, deps);
  return json(result);
}
