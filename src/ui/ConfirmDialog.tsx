'use client';
/**
 * A modal question before an action that throws away the user's work (spec §9). Built on the
 * native <dialog>: focus is trapped, Escape cancels, and focus returns to the opener on close.
 * The safe choice comes first and takes focus.
 */
import { useEffect, useId, useRef } from 'react';

interface Props {
  open: boolean;
  title: string;
  body: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({ open, title, body, cancelLabel, confirmLabel, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault(); // keep React in charge of `open`
        onCancel();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-sheet-edge bg-sheet p-6 text-ink shadow-sheet backdrop:bg-ink/40"
    >
      <h2 id={titleId} className="text-2xl">
        {title}
      </h2>
      <p id={bodyId} className="mt-3">
        {body}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus onClick={onCancel} className="min-h-11 rounded-lg border border-shell-edge bg-shell px-5 font-semibold text-shell-ink hover:bg-shell/90">
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} className="min-h-11 rounded-lg border border-ink-muted px-5 font-semibold hover:bg-quote-bg">
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
