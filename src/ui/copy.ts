/** Clipboard write with an honest result: the caller says "Copied" only when it really was. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Fallback when the clipboard is unavailable: select the element's text so Ctrl+C works. */
export function selectText(el: HTMLElement | null): void {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  el.focus();
}

/** True when the browser offers the OS share sheet (phones, some desktops). */
export function canShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export type ShareResult = 'shared' | 'cancelled' | 'unsupported' | 'failed';

/**
 * Hands the text to the OS share sheet; the user picks the app and the person, nothing is sent from here.
 * Only the text is passed (no title, no link). Closing the sheet is "cancelled", not an error.
 */
export async function shareText(text: string): Promise<ShareResult> {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
