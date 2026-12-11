import { describe, expect, it } from 'vitest';
import { duplicateReplyMessage, isDuplicateReply } from '../../src/ui/reply-guard';

const replies = [
  { doc: 'reply-1' as const, text: '5 pages, I will send the content.' },
  { doc: 'reply-2' as const, text: 'Budget is ₹25,000' },
];

describe('the same reply twice changes nothing (J)', () => {
  it('finds an earlier identical reply, ignoring spacing and case', () => {
    expect(isDuplicateReply('  5 PAGES,  I will send\nthe content. ', replies)).toBe('reply-1');
    expect(isDuplicateReply('Budget is ₹25,000', replies)).toBe('reply-2');
  });

  it('a different reply is not a duplicate', () => {
    expect(isDuplicateReply('Budget is ₹30,000', replies)).toBeNull();
    expect(isDuplicateReply('anything', [])).toBeNull();
  });

  it('says so in plain words', () => {
    expect(duplicateReplyMessage('reply-1')).toBe('No new information in this reply — it is the same as Reply 1.');
  });
});
