import { describe, expect, it } from 'vitest';
import { checkReply, readReplyCases, runReplyCase } from '../../eval/replies';

// Spec §7.5 step 6: five scripted replies in eval/replies/ produce the expected transitions.
// Rules only here (deterministic); the eval also runs them with the recorded AI responses.
describe('scripted client replies (eval/replies)', () => {
  const cases = readReplyCases();
  it('there are at least five', () => expect(cases.length).toBeGreaterThanOrEqual(5));
  it.each(cases.map((c) => [c.id, c] as const))('%s', async (_id, c) => {
    const checks = checkReply(c, await runReplyCase(c, {}));
    expect(checks.filter((x) => !x.passed).map((x) => x.check)).toEqual([]);
  });
});
