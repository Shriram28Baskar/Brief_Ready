import { describe, expect, it } from 'vitest';
import { mergeReply } from '../../src/core/ledger';
import { runAnalysis } from '../../src/ui/run-analysis';
import { MAX_SESSION_CHARS, parseSession, serializeSession, type Session } from '../../src/ui/session';

const now = () => new Date('2026-12-06T10:00:00Z');
const noFetch = (() => Promise.reject(new Error('offline'))) as typeof fetch;
const TEXT = 'Need a website with 5 pages by 20 Dec, budget ₹40,000. Call me on 98765 43210.';
const REPLY = 'Budget is ₹45,000 and we will send the content.';

async function makeSession(): Promise<Session> {
  const run = await runAnalysis({ text: TEXT, projectType: 'auto', chat: false, simulateAiDown: true }, { fetch: noFetch, now });
  const reply = await runAnalysis({ text: REPLY, doc: 'reply-1', projectType: run.result.projectType, chat: false, simulateAiDown: true }, { fetch: noFetch, now });
  const { items, changes } = mergeReply(run.result.items, reply.result.items, 'reply-1', now().toISOString());
  const edited = items.map((i) => (i.field === 'revisions' ? { ...i, userState: 'added' as const, userText: 'Two rounds' } : i));
  return {
    app: 'briefready', version: 1, savedAt: now().toISOString(), text: TEXT, chat: false, run, notes: 'Call on Friday',
    ledger: {
      items: edited,
      replies: [{ doc: 'reply-1', text: REPLY, result: reply.result, changes, undone: [], snapshot: run.result.items }],
      choices: [],
    },
  };
}

describe('session export / import (spec S4)', () => {
  it('round-trips a real session with a masked phone number and a reply', async () => {
    const s = await makeSession();
    expect(s.run.maskedCount).toBe(1);
    const back = parseSession(serializeSession(s));
    expect(back).toEqual({ ok: true, session: s });
  });

  it('refuses text that is not JSON, or not a BriefReady session', () => {
    expect(parseSession('not json')).toMatchObject({ ok: false, error: 'This file is not a saved BriefReady session.' });
    expect(parseSession(JSON.stringify({ app: 'other', version: 1 }))).toMatchObject({ ok: false, error: 'This file is not a saved BriefReady session.' });
  });

  it('refuses a session from a newer version', async () => {
    const raw = JSON.parse(serializeSession(await makeSession()));
    raw.version = 2;
    expect(parseSession(JSON.stringify(raw))).toMatchObject({ ok: false, error: 'This session was saved by a newer version of BriefReady.' });
  });

  it('refuses a file over the size cap', () => {
    expect(parseSession('x'.repeat(MAX_SESSION_CHARS + 1))).toMatchObject({ ok: false, error: 'This file is too large to be a BriefReady session.' });
  });

  // Words shown as the client's must still be the client's: re-check quote, value and display against the text.
  it.each([
    ['a quote no longer in the text', (s: Session) => { const i = s.ledger.items.find((x) => x.status === 'confirmed')!; i.quote = 'Budget is ₹50 lakh'; }],
    ['a value moved off its offsets', (s: Session) => { const i = s.ledger.items.find((x) => x.status === 'confirmed')!; i.value = 'something else'; }],
    ['a display line that is not the template for its value', (s: Session) => { const i = s.ledger.items.find((x) => x.status === 'confirmed')!; i.display = 'Size: 50 pages'; }],
    ['a reply item checked against the wrong text', (s: Session) => { s.ledger.replies[0].text = 'Something else entirely, nothing like the reply.'; }],
  ])('refuses %s', async (_name, tamper) => {
    const s = await makeSession();
    tamper(s);
    expect(parseSession(serializeSession(s))).toMatchObject({ ok: false, error: 'This session was changed after it was saved, so it can’t be trusted.' });
  });
});
