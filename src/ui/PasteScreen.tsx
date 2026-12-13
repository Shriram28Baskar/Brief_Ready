'use client';
import { useEffect, useId, useMemo, useState } from 'react';
import { addTranscript, ANALYSE_BLOCKED, unverified, type Transcript } from '@/core/transcripts';
import { MAX_INPUT_CHARS } from '@/core/limits';
import { detectChatSpeakers } from '@/core/text/segment';
import type { ProjectType } from '@/core/types';
import { TYPE_CHIPS } from './labels';
import { BlankMark, ChevronIcon, FileTextIcon, NoteIcon, QueryMark, TickMark } from './marks';
import type { InputCheck } from './input-check';
import { SAMPLES, type Sample } from './samples';
import { MediaIntake, type Reader } from './transcribe/MediaIntake';

type SpeechLanguage = 'hindi' | 'english';
const voiceReader = (language: SpeechLanguage): Reader => async (file, progress, signal) => {
  progress(0, 'Loading the speech reader on this device…');
  const { readVoiceNote } = await import('./transcribe/speech');
  return readVoiceNote(file, language, progress, signal);
};

const readScreenshot: Reader = async (file, progress) => {
  progress(0, 'Loading the reader on this device (about 13 MB the first time)…');
  const { readScreenshot: read } = await import('./transcribe/ocr');
  return read(file, (p) => progress(p, 'Reading text…'));
};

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
  /** Runs the analysis; a patch carries transcripts added at the last moment. */
  onAnalyse: (patch?: Partial<PasteValues>) => void;
  busy: boolean;
  error: Extract<InputCheck, { ok: false }> | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Opens a session file saved from Review (spec S4). */
  onOpenSession: (file: File) => void;
  /** "Open a WhatsApp export (.txt)" (I3.b): read on this device, then the usual chat flow. */
  onOpenChat: (file: File) => void;
  /** What opening the export did, or why it could not. */
  chatNotice: string | null;
  sessionError: string | null;
  /** Work saved on this device (Round 3, I3.d); null when there is none. */
  resume: { ago: string; preview: string } | null;
  onResume: () => void;
  onDeleteSaved: () => void;
  autosave: boolean;
  onAutosave: (on: boolean) => void;
  /** One line about saving on this device (storage full, blocked, unreadable), or null. */
  saveNotice: string | null;
}

// Set at build time with AI_PROVIDER=gateway (docs/SERVICES.md), so the privacy note matches the server.
const ZERO_RETENTION = process.env.NEXT_PUBLIC_AI_ZDR === '1';

const LEGEND = [
  { key: 'confirmed', Mark: TickMark, ink: 'text-ok-ink', label: 'Confirmed', text: 'stated plainly by the client', note: '“5 page website” gives an exact deliverable and page count — ready for the brief.' },
  { key: 'unclear', Mark: QueryMark, ink: 'text-warn-ink', label: 'Unclear', text: 'vague, hedged or missing a unit', note: '“modern” is subjective — flagged Unclear and turned into a style question for the client.' },
  { key: 'missing', Mark: BlankMark, ink: 'text-miss-ink', label: 'Missing', text: 'never mentioned', note: 'No budget or content owner mentioned — flagged Missing so you ask before quoting.' },
] as const;

type PreviewKey = (typeof LEGEND)[number]['key'];

export function PasteScreen({
  values, onChange, onSample, onAnalyse, busy, error, textareaRef, onOpenSession, sessionError, onOpenChat, chatNotice,
  resume, onResume, onDeleteSaved, autosave, onAutosave, saveNotice,
}: Props) {
  const ids = { text: useId(), count: useId(), privacy: useId(), error: useId(), speaker: useId(), samples: useId(), resume: useId(), saving: useId() };
  const speakers = useMemo(() => (values.chat ? detectChatSpeakers(values.text) : []), [values.chat, values.text]);
  const client = speakers.includes(values.clientSpeaker) ? values.clientSpeaker : speakers[0];
  const length = values.text.length;
  const over = length > MAX_INPUT_CHARS;
  const describedBy = [ids.count, ids.privacy, error ? ids.error : null].filter(Boolean).join(' ');
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [blocked, setBlocked] = useState(false);
  const [live, setLive] = useState('');
  const [speechLang, setSpeechLang] = useState<SpeechLanguage>('english');
  const [previewKey, setPreviewKey] = useState<PreviewKey | null>(null);
  const readVoice = useMemo(() => voiceReader(speechLang), [speechLang]);
  const pendingCount = unverified(transcripts).length;
  const showBlocked = blocked && pendingCount > 0;

  const addOne = (t: Transcript) => {
    const { droppedMine, ...patch } = addTranscript({ text: values.text, chat: values.chat }, t);
    onChange(patch);
    setTranscripts((ts) => ts.filter((x) => x.id !== t.id));
    setLive(droppedMine ? `Added the client’s lines from ${t.fileName}; ${droppedMine} of your own messages left out.` : `Added the text from ${t.fileName} to the request.`);
  };

  const submit = () => {
    if (pendingCount > 0) {
      setBlocked(true);
      setLive(ANALYSE_BLOCKED);
      document.querySelector<HTMLInputElement>('[data-first-unticked]')?.focus();
      return;
    }
    if (transcripts.length === 0) return onAnalyse();
    let box = { text: values.text, chat: values.chat };
    let patch: Partial<PasteValues> = {};
    for (const t of transcripts) {
      const r = addTranscript(box, t);
      box = { text: r.text, chat: r.chat ?? box.chat };
      patch = { ...patch, text: r.text, ...(r.chat ? { chat: true, clientSpeaker: r.clientSpeaker } : {}) };
    }
    setTranscripts([]);
    onChange(patch);
    onAnalyse(patch);
  };

  // Text typed or pasted before React attached (slow hydration, seen in WebKit) is in the box but
  // never reached state; the next render would wipe it. Adopt it once the screen is live.
  useEffect(() => {
    const el = textareaRef.current;
    if (el && el.value !== values.text) onChange({ text: el.value });
  }, [textareaRef, values.text, onChange]);

  return (
    <main id="main" className="mx-auto w-full max-w-[90rem] px-4 pb-16 pt-6 sm:px-8 sm:pt-10">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_23rem]"
      >
        <div className="min-w-0">
          <h1 className="max-w-[22ch] text-[2.5rem] leading-[1.08] sm:text-[3.4rem]">Mark up a client’s request before you quote.</h1>
          <p className="mt-2.5 max-w-[68ch] text-[1.02rem] text-ink-muted sm:mt-3 sm:text-lg">
            Paste the message as it came. Every point the client made is marked, vague words are flagged, and the brief is built only from their own words. Anything else says <span className="font-display italic text-ink">To be confirmed</span>.
          </p>

          {/* One live-marked example line: interactive preview of how BriefReady marks client text. */}
          <figure className="mt-4 overflow-hidden rounded-lg border border-sheet-edge bg-sheet sm:mt-5">
            <div className="ruled sheet-text relative pl-[calc(var(--gutter)+1rem)] pr-5">
              <span aria-hidden="true" className="absolute left-0 top-0 h-[var(--sheet-line)] w-[var(--gutter)]">
                <TickMark draw delayMs={150} className="absolute left-[0.3rem] top-1/2 size-5 -translate-y-1/2 text-ok-ink" />
                <QueryMark draw delayMs={330} className="absolute left-[calc(0.3rem+var(--mark-step))] top-1/2 size-5 -translate-y-1/2 text-warn-ink" />
              </span>
              Need a{' '}
              <mark className={`hl hl-confirmed ${previewKey === 'confirmed' ? 'hl-focused' : ''}`}>
                <button
                  type="button"
                  aria-pressed={previewKey === 'confirmed'}
                  onClick={() => setPreviewKey((k) => (k === 'confirmed' ? null : 'confirmed'))}
                  className="hl-btn"
                >
                  5 page website<span className="hl-num" aria-hidden="true">1</span>
                </button>
              </mark>{' '}
              by 20 Dec, something{' '}
              <mark className={`hl hl-unclear ${previewKey === 'unclear' ? 'hl-focused' : ''}`}>
                <button
                  type="button"
                  aria-pressed={previewKey === 'unclear'}
                  onClick={() => setPreviewKey((k) => (k === 'unclear' ? null : 'unclear'))}
                  className="hl-btn"
                >
                  modern<span className="hl-num" aria-hidden="true">2</span>
                </button>
              </mark>
              .
            </div>
            <figcaption className="border-t border-sheet-edge px-4 py-2 sm:px-5">
              <span className="sr-only">Example of a marked request. </span>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.95rem] sm:gap-x-5 sm:text-base" aria-label="How points are marked">
                  {LEGEND.map(({ key, Mark, ink, label, text }) => (
                    <li key={label} className="flex items-center gap-1.5 sm:gap-2">
                      <Mark className={`size-5 ${ink}`} />
                      {key === 'missing' ? (
                        <button
                          type="button"
                          aria-pressed={previewKey === 'missing'}
                          onClick={() => setPreviewKey((k) => (k === 'missing' ? null : 'missing'))}
                          className={`rounded px-1 text-left hover:bg-quote-bg ${previewKey === 'missing' ? 'bg-quote-bg font-semibold' : ''}`}
                        >
                          <span className={`font-semibold ${ink}`}>{label}</span> <span className="text-ink-muted">— {text}</span>
                        </button>
                      ) : (
                        <span>
                          <span className={`font-semibold ${ink}`}>{label}</span> <span className="text-ink-muted">— {text}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {previewKey && (
                <p className="mt-2 rounded-md border border-sheet-edge bg-quote-bg px-3 py-1.5 text-[0.92rem] text-ink">
                  <span className={`font-semibold ${LEGEND.find((x) => x.key === previewKey)!.ink}`}>
                    {LEGEND.find((x) => x.key === previewKey)!.label}:
                  </span>{' '}
                  {LEGEND.find((x) => x.key === previewKey)!.note}
                </p>
              )}
            </figcaption>
          </figure>

          {saveNotice && (
            <p data-testid="save-notice" className="mt-5 flex items-start gap-2 rounded-lg border border-warn-line/60 bg-warn-mark/35 px-4 py-2.5">
              <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
              <span>{saveNotice}</span>
            </p>
          )}

          {resume && (
            <section aria-labelledby={ids.resume} data-testid="resume-card" className="mt-5 rounded-lg border-2 border-shell bg-sheet px-5 py-4 shadow-sheet sm:px-6">
              <h2 id={ids.resume} className="text-2xl">Resume your last request</h2>
              <p className="text-ink-muted">Saved on this device {resume.ago}.</p>
              <p className="mt-1 truncate font-mono text-[0.95rem]">{resume.preview}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={onResume} className="min-h-11 rounded-lg border border-shell-edge bg-shell px-6 font-semibold text-shell-ink hover:bg-shell/90">
                  Resume
                </button>
                <button type="button" onClick={onDeleteSaved} className="min-h-11 rounded-lg border border-ink px-4 font-semibold hover:bg-quote-bg">
                  Delete saved work
                </button>
              </div>
            </section>
          )}

          <div className="mt-5 overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sheet-edge px-5 py-2.5 sm:px-6">
              <div className="flex items-center gap-2.5">
                <label htmlFor={ids.text} className="font-display text-2xl">
                  Client’s request
                </label>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sheet-edge bg-quote-bg px-2.5 py-0.5 text-[0.95rem] font-semibold text-ink-muted">
                  <span aria-hidden="true" className={`size-2 rounded-full ${busy ? 'bg-warn-ink' : over ? 'bg-warn-ink' : 'bg-ok-ink'}`} />
                  {busy ? 'Marking…' : over ? 'Over limit' : values.chat ? 'Chat log' : 'Ready'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {values.text.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ text: '' });
                      textareaRef.current?.focus();
                    }}
                    className="inline-flex min-h-11 items-center rounded-md px-2.5 text-[0.95rem] font-medium text-ink-muted hover:bg-quote-bg hover:text-ink"
                  >
                    Clear
                  </button>
                )}
                <span id={ids.count} className={`text-sm tabular-nums ${over ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
                  {length.toLocaleString('en-IN')} / {MAX_INPUT_CHARS.toLocaleString('en-IN')} characters
                </span>
              </div>
            </div>
            <textarea
              id={ids.text}
              ref={textareaRef}
              value={values.text}
              onChange={(e) => onChange({ text: e.target.value })}
              rows={6}
              spellCheck={false}
              aria-describedby={describedBy}
              aria-invalid={error ? true : undefined}
              placeholder="Paste the email, DM or WhatsApp chat exactly as the client sent it…"
              className="ruled sheet-text block min-h-[calc(var(--sheet-line)*6)] w-full resize-y border-0 py-0 pl-[calc(var(--gutter)+1rem)] pr-5 text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none sm:min-h-[calc(var(--sheet-line)*8)] sm:pr-6"
            />
            {showBlocked && (
              <p role="alert" data-testid="analyse-blocked" className="flex items-center gap-2 border-t border-sheet-edge bg-quote-bg px-5 py-3 font-semibold sm:px-6">
                <NoteIcon className="size-5 shrink-0" />
                {ANALYSE_BLOCKED}
              </p>
            )}
            {error && (
              <div id={ids.error} className="flex flex-wrap items-center gap-3 border-t border-sheet-edge bg-quote-bg px-5 py-3 sm:px-6">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  <NoteIcon className="size-5 shrink-0" />
                  {error.message}
                </p>
                {error.code === 'too_long' && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ text: values.text.slice(0, MAX_INPUT_CHARS) });
                      // This button disappears once the text fits; keep keyboard focus in the box (spec §4.3).
                      textareaRef.current?.focus({ preventScroll: true });
                    }}
                    className="min-h-11 rounded-md border border-ink px-4 font-semibold text-ink hover:bg-sheet"
                  >
                    Trim to {MAX_INPUT_CHARS.toLocaleString('en-IN')} characters
                  </button>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sheet-edge px-5 py-3 sm:px-6">
              <p className="text-[0.95rem] text-ink-muted" aria-live="polite">
                {values.chat && speakers.length > 0 ? (
                  <>
                    Chat log: only <span className="font-semibold text-ink">{client}</span>’s lines can confirm anything. Change who the client is under “This is a chat log”.
                  </>
                ) : (
                  'Project type and chat options are optional; Auto handles most requests.'
                )}
              </p>
              <button
                type="submit"
                disabled={busy}
                aria-describedby={ids.privacy}
                className="min-h-12 rounded-lg border border-shell-edge bg-shell px-7 font-sans text-[1.0625rem] font-semibold text-shell-ink shadow-sheet hover:bg-shell/90 disabled:cursor-progress disabled:opacity-80 max-sm:w-full"
              >
                {busy ? 'Marking…' : 'Analyse'}
              </button>
            </div>
          </div>
          <div role="status" aria-live="polite" className="sr-only">{live}</div>
          <MediaIntake
            transcripts={transcripts}
            onTranscripts={setTranscripts}
            onAdd={addOne}
            announce={setLive}
            blocked={showBlocked}
            leading={
              <div className="flex flex-col justify-between rounded-lg border border-sheet-edge bg-sheet transition-colors hover:border-ink">
                <label className="group flex flex-1 cursor-pointer items-start gap-3 rounded-lg p-3.5 hover:bg-quote-bg/50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-pen">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-quote-bg text-ink">
                    <FileTextIcon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink group-hover:underline">Open a WhatsApp export (.txt)</span>
                    <span id="chat-import-hint" className="mt-0.5 block text-[0.95rem] leading-snug text-ink-muted">Export chat → Without media. Read locally.</span>
                  </span>
                  <input
                    type="file"
                    accept=".txt,text/plain"
                    className="sr-only"
                    aria-describedby="chat-import-hint"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ''; // the same file can be picked again
                      if (file) onOpenChat(file);
                    }}
                  />
                </label>
              </div>
            }
            readers={{
              screenshot: { read: readScreenshot, label: 'Read a screenshot', accept: 'image/png,image/jpeg,image/webp', hint: 'Chat or email image. Read locally.' },
              voice: {
                read: readVoice,
                label: 'Transcribe a voice note',
                accept: 'audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac,.webm',
                hint: 'Up to 5 min, heard on device (~80 MB first use).',
                extra: (
                  <label className="flex min-h-11 items-center justify-between gap-2 text-[0.95rem] text-ink-muted">
                    <span className="shrink-0 font-medium">Spoken in</span>
                    <select value={speechLang} onChange={(e) => setSpeechLang(e.target.value as SpeechLanguage)} className="min-h-11 min-w-0 flex-1 rounded-md border border-sheet-edge bg-desk px-2 text-[0.95rem] text-ink">
                      <option value="english">English only</option>
                      <option value="hindi">Hindi or Hinglish (any Hindi words)</option>
                    </select>
                  </label>
                ),
              },
            }}
          />
          {chatNotice && (
            <p data-testid="chat-notice" className="mt-2 max-w-[70ch] text-[0.95rem] font-semibold">
              {chatNotice}
            </p>
          )}
          <p id={ids.privacy} className="mt-3 max-w-[70ch] text-[0.95rem] text-ink-muted">
            Don’t paste sensitive or personal details. Phone numbers, emails and links are masked before sending; names are not.
          </p>
        </div>

        <aside className="flex min-w-0 flex-col gap-7 lg:pt-2">
          <section aria-labelledby={ids.samples}>
            <h2 id={ids.samples} className="text-2xl">
              Try a sample
            </h2>
            <p className="text-ink-muted">Invented requests, analysed instantly.</p>
            <ul className="mt-3 divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet">
              {SAMPLES.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onSample(s)}
                    disabled={busy}
                    className="group flex min-h-14 w-full flex-col px-4 py-2.5 text-left hover:bg-quote-bg disabled:cursor-progress"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold group-hover:underline">{s.label}</span>
                      <span className="shrink-0 rounded-full border border-sheet-edge bg-quote-bg px-2.5 py-0.5 text-[0.95rem] font-medium text-ink-muted">{s.kind}</span>
                    </span>
                    <span className="truncate font-mono text-sm text-ink-muted">{s.text.split('\n')[0]}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet">
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-[0.95rem]">
                <span className="text-ink-muted">Why not just ask an AI chat?</span>
                <a href="/evidence#baseline" className="inline-flex min-h-11 items-center rounded-md px-2 font-semibold text-ink hover:bg-quote-bg">
                  See the side-by-side <span aria-hidden="true" className="ml-1">→</span>
                </a>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2.5 font-semibold hover:bg-quote-bg has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-pen">
                <span>Open a saved session</span>
                <span className="text-[0.95rem] font-normal text-ink-muted">.briefready.json</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  aria-describedby={sessionError ? 'session-error' : undefined}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = ''; // the same file can be picked again
                    if (file) onOpenSession(file);
                  }}
                />
              </label>
            </div>
            {sessionError && (
              <p id="session-error" className="mt-2 rounded-md border border-sheet-edge bg-quote-bg px-3 py-2 text-[0.95rem] font-semibold">
                {sessionError}
              </p>
            )}
          </section>

          <fieldset>
            <legend className="font-display text-2xl">Project type</legend>
            <p className="text-ink-muted">Auto picks the checklist from the request.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {TYPE_CHIPS.map((c) => (
                <label
                  key={c.value}
                  className="flex min-h-11 cursor-pointer items-center rounded-md border border-sheet-edge bg-sheet px-3.5 font-medium hover:border-ink has-checked:border-shell has-checked:bg-shell has-checked:text-shell-ink dark:has-checked:border-shell-muted/50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-pen"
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

          <div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={values.chat}
                onChange={(e) => onChange({ chat: e.target.checked })}
                className="mt-1 size-5 shrink-0 accent-[var(--shell)]"
              />
              <span>
                <span className="font-semibold">This is a chat log</span>
                <span className="block text-ink-muted">A WhatsApp export or “Name: message” lines.</span>
              </span>
            </label>
            {values.chat && (
              <div className="mt-3 rounded-lg border border-sheet-edge bg-sheet p-4">
                {speakers.length > 0 ? (
                  <>
                    <label htmlFor={ids.speaker} className="block font-semibold">
                      Who is the client?
                    </label>
                    <select
                      id={ids.speaker}
                      value={client}
                      onChange={(e) => onChange({ clientSpeaker: e.target.value })}
                      className="mt-1.5 min-h-11 w-full rounded-md border border-sheet-edge bg-desk px-3"
                    >
                      {speakers.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[0.95rem] text-ink-muted">Only the client’s lines can confirm anything.</p>
                  </>
                ) : (
                  <p className="text-[0.95rem] text-ink-muted">No speakers found yet. Lines should start with a name, like “Priya: budget is 20k”.</p>
                )}
              </div>
            )}
          </div>

          <div>
            <details className="group rounded-lg border border-sheet-edge bg-sheet text-[0.95rem]">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 font-semibold hover:bg-quote-bg [&::-webkit-details-marker]:hidden">
                <ChevronIcon className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                About your data
              </summary>
              <div className="space-y-2 border-t border-sheet-edge px-4 py-3 text-ink-muted">
                <p>For adults (18+). Text is masked in your browser, then sent to our server for this one analysis. Nothing is stored on our server and request text is never logged.</p>
                {ZERO_RETENTION ? (
                  <p>When AI is on, the masked text goes through Vercel AI Gateway only to AI providers with a zero-data-retention agreement (Gemini, or Claude as a backup); they do not keep or train on it. Switch on “Simulate AI down” to keep everything in your browser.</p>
                ) : (
                  <p>When AI is on, the masked text goes to Google’s Gemini API (free tier), which may use it to improve its products. Switch on “Simulate AI down” to keep everything in your browser.</p>
                )}
                <label className="flex min-h-11 cursor-pointer items-start gap-3 pt-1 text-ink">
                  <input
                    type="checkbox"
                    checked={autosave}
                    onChange={(e) => onAutosave(e.target.checked)}
                    aria-describedby={ids.saving}
                    className="mt-1 size-5 shrink-0 accent-[var(--shell)]"
                  />
                  <span className="font-semibold">Save my work on this device</span>
                </label>
                <p id={ids.saving}>Saved only in this browser on this device. Never sent anywhere. Anyone using this browser can see it. Deleted after 7 days.</p>
                <button type="button" onClick={onDeleteSaved} className="min-h-11 rounded-md border border-ink px-3 font-semibold text-ink hover:bg-quote-bg">
                  Delete saved work now
                </button>
              </div>
            </details>
          </div>
        </aside>
      </form>
    </main>
  );
}
