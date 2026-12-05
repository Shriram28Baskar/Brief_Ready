'use client';
import { useId, useMemo } from 'react';
import { MAX_INPUT_CHARS } from '@/core/schemas';
import { detectChatSpeakers } from '@/core/text/segment';
import type { ProjectType } from '@/core/types';
import { TYPE_CHIPS } from './labels';
import type { InputCheck } from './run-analysis';
import { SAMPLES, type Sample } from './samples';

export interface PasteValues {
  text: string;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker: string;
}

interface Props {
  values: PasteValues;
  onChange: (patch: Partial<PasteValues>) => void;
  onSample: (s: Sample) => void;
  onAnalyse: () => void;
  busy: boolean;
  error: Extract<InputCheck, { ok: false }> | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function PasteScreen({ values, onChange, onSample, onAnalyse, busy, error, textareaRef }: Props) {
  const ids = { text: useId(), count: useId(), privacy: useId(), error: useId(), speaker: useId() };
  const speakers = useMemo(() => (values.chat ? detectChatSpeakers(values.text) : []), [values.chat, values.text]);
  const length = values.text.length;
  const over = length > MAX_INPUT_CHARS;
  const describedBy = [ids.count, ids.privacy, error ? ids.error : null].filter(Boolean).join(' ');

  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header className="mb-8">
        <p className="font-serif text-lg font-semibold tracking-tight text-ink">BriefReady</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">
          Turn a client’s message into a checked brief — and the questions to ask next.
        </h1>
        <p className="mt-3 max-w-2xl text-ink-muted">
          Every line in your brief is the client’s own words, or it says <em className="font-serif">To be confirmed</em>.
        </p>
      </header>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onAnalyse();
        }}
        className="space-y-6"
      >
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor={ids.text} className="font-serif text-xl font-semibold">
              Client’s request
            </label>
            <span id={ids.count} className={`text-sm tabular-nums ${over ? 'font-semibold text-warn-ink' : 'text-ink-muted'}`}>
              {length.toLocaleString('en-IN')} / {MAX_INPUT_CHARS.toLocaleString('en-IN')} characters
            </span>
          </div>
          <textarea
            id={ids.text}
            ref={textareaRef}
            value={values.text}
            onChange={(e) => onChange({ text: e.target.value })}
            rows={10}
            spellCheck={false}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            placeholder="Paste the email, DM or WhatsApp chat exactly as the client sent it."
            className="block min-h-56 w-full resize-y rounded-md border border-rule bg-paper-raised p-4 font-mono text-[0.95rem] leading-relaxed text-ink shadow-[inset_0_1px_2px_rgb(0_0_0/0.04)] placeholder:text-ink-muted/80"
          />
          {error && (
            <div id={ids.error} className="mt-2 flex flex-wrap items-center gap-3 text-warn-ink">
              <p className="font-medium">{error.message}</p>
              {error.code === 'too_long' && (
                <button
                  type="button"
                  onClick={() => onChange({ text: values.text.slice(0, MAX_INPUT_CHARS) })}
                  className="min-h-11 rounded-md border border-warn-ink px-3 font-medium hover:bg-warn-mark"
                >
                  Trim to {MAX_INPUT_CHARS.toLocaleString('en-IN')} characters
                </button>
              )}
            </div>
          )}
          <p id={ids.privacy} className="mt-3 text-sm text-ink-muted">
            Don’t paste sensitive or personal details. Phone numbers, emails and links are masked before sending; names are not.
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-ink-muted" id="samples-label">
            No request handy? Try a sample:
          </p>
          <div role="group" aria-labelledby="samples-label" className="flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSample(s)}
                className="min-h-11 rounded-full border border-rule bg-paper-raised px-4 text-sm font-medium hover:border-ink"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 font-serif text-lg font-semibold">Project type</legend>
          <div className="flex flex-wrap gap-2">
            {TYPE_CHIPS.map((c) => (
              <label
                key={c.value}
                className="flex min-h-11 cursor-pointer items-center rounded-full border border-rule bg-paper-raised px-4 text-sm font-medium has-checked:border-accent has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
              >
                <input
                  type="radio"
                  name="projectType"
                  value={c.value}
                  checked={values.projectType === c.value}
                  onChange={() => onChange({ projectType: c.value })}
                  className="sr-only"
                />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="rounded-md border border-rule bg-paper-raised p-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
            <input
              type="checkbox"
              checked={values.chat}
              onChange={(e) => onChange({ chat: e.target.checked })}
              className="size-5 accent-[var(--ink)]"
            />
            This is a chat log (WhatsApp export or “Name: message” lines)
          </label>
          {values.chat && (
            <div className="mt-3">
              {speakers.length > 0 ? (
                <>
                  <label htmlFor={ids.speaker} className="mb-1 block text-sm font-medium">
                    Who is the client?
                  </label>
                  <select
                    id={ids.speaker}
                    value={speakers.includes(values.clientSpeaker) ? values.clientSpeaker : speakers[0]}
                    onChange={(e) => onChange({ clientSpeaker: e.target.value })}
                    className="min-h-11 w-full max-w-xs rounded-md border border-rule bg-paper px-3"
                  >
                    {speakers.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-sm text-ink-muted">Only the client’s lines can confirm anything.</p>
                </>
              ) : (
                <p className="text-sm text-ink-muted">No speakers found yet. Lines should start with a name, like “Priya: budget is 20k”.</p>
              )}
            </div>
          )}
        </div>

        <details className="rounded-md border border-rule p-4 text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-medium">About your data</summary>
          <div className="mt-2 space-y-2 text-ink-muted">
            <p>For adults (18+). Text is masked in your browser, then sent to our server for this one analysis. Nothing is stored and request text is never logged.</p>
            <p>When AI is on, the masked text is sent to Google’s Gemini API (free tier), which may use it to improve its products. Use “Simulate AI down” to keep everything in your browser.</p>
          </div>
        </details>

        <button
          type="submit"
          disabled={busy}
          aria-describedby={ids.privacy}
          className="min-h-12 w-full rounded-md bg-accent px-6 font-serif text-lg font-semibold text-accent-ink hover:opacity-90 disabled:cursor-progress disabled:opacity-70 sm:w-auto"
        >
          {busy ? 'Analysing…' : 'Analyse'}
        </button>
      </form>
    </main>
  );
}
