import { afterEach, describe, expect, it, vi } from 'vitest';
import { canShare, shareText } from '../../src/ui/copy';

afterEach(() => vi.unstubAllGlobals());

describe('shareText (native share sheet)', () => {
  it('is unsupported when the browser has no share sheet', async () => {
    vi.stubGlobal('navigator', {});
    expect(canShare()).toBe(false);
    expect(await shareText('hello')).toBe('unsupported');
  });

  it('shares only the text, with no title or link, and reports success', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    expect(canShare()).toBe(true);
    expect(await shareText('hello')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: 'hello' });
  });

  it('treats closing the share sheet as cancelled, not as an error', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')) });
    expect(await shareText('hello')).toBe('cancelled');
  });

  it('reports any other failure', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('denied')) });
    expect(await shareText('hello')).toBe('failed');
  });
});
