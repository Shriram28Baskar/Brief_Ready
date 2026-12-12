'use client';
/**
 * Screenshot and voice-note intake (Round 3 improvement 1). Files are read on this device; each
 * result is shown in a card tagged "Transcribed — verify wording" and joins the request only after
 * the user ticks "I checked the wording". Analyse is refused while any card is unticked.
 */
import { useId, useRef, useState } from 'react';
import {
  CHAT_CLIENT, CHAT_ME, checkMediaFile, LOW_CONFIDENCE, TRANSCRIPT_TAG, type Transcript, type TranscriptSource,
} from '@/core/transcripts';
import { ImageIcon, MicIcon, NoteIcon } from '../marks';

export interface Job { id: string; source: TranscriptSource; fileName: string; progress: number | null; phase: string }

export type Reader = (file: File, progress: (p: number, phase?: string) => void, signal: AbortSignal) => Promise<{ text: string; confidence?: number; chat?: boolean }>;

interface Props {
  transcripts: Transcript[];
  onTranscripts: (update: (ts: Transcript[]) => Transcript[]) => void;
  /** Adds one checked transcript to the request box now. */
  onAdd: (t: Transcript) => void;
  announce: (m: string) => void;
  /** Optional leading intake tile (e.g. WhatsApp .txt export) rendered in the same strip. */
  leading?: React.ReactNode;
  readers: Partial<Record<TranscriptSource, { read: Reader; label: string; accept: string; hint: string; extra?: React.ReactNode }>>;
  blocked: boolean;
}

let seq = 0;
const SOURCE_NAME: Record<TranscriptSource, string> = { screenshot: 'Screenshot', voice: 'Voice note' };
const SOURCE_ICON: Record<TranscriptSource, React.ComponentType<{ className?: string }>> = { screenshot: ImageIcon, voice: MicIcon };

export function MediaIntake({ transcripts, onTranscripts, onAdd, announce, leading, readers, blocked }: Props) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const aborts = useRef(new Map<string, AbortController>());
  const uid = useId();

  const run = async (source: TranscriptSource, files: File[]) => {
    const reader = readers[source];
    if (!reader) return;
    setErrors([]);
    for (const file of files) {
      const check = checkMediaFile(file, source);
      if (!check.ok) {
        setErrors((e) => [...e, check.message]);
        continue;
      }
      const id = `t${++seq}`;
      setJobs((j) => [...j, { id, source, fileName: file.name, progress: null, phase: 'Starting…' }]);
      announce(`Reading ${file.name} on this device…`);
      const ac = new AbortController();
      aborts.current.set(id, ac);
      try {
        const r = await reader.read(file, (p, phase) => setJobs((j) => j.map((x) => (x.id === id ? { ...x, progress: p, phase: phase ?? x.phase } : x))), ac.signal);
        if (!r.text.trim()) {
          setErrors((e) => [...e, `No words found in ${file.name}.`]);
          announce(`No words found in ${file.name}.`);
        } else {
          onTranscripts((ts) => [...ts, { id, source, fileName: file.name, text: r.text, verified: false, confidence: r.confidence, chat: r.chat }]);
          announce(`${file.name} read. Check the wording, then tick “I checked the wording”.`);
        }
      } catch (e) {
        if (ac.signal.aborted) {
          announce(`Stopped reading ${file.name}.`);
          continue;
        }
        console.warn('BriefReady: could not read a file on this device', e);
        const m = e instanceof Error && /longer than/u.test(e.message)
          ? `${file.name} is ${e.message}; send a shorter clip.`
          : `Could not read ${file.name} on this device. Try again, or type it in.`;
        setErrors((x) => [...x, m]);
        announce(m);
      } finally {
        aborts.current.delete(id);
        setJobs((j) => j.filter((x) => x.id !== id));
      }
    }
  };

  const patch = (id: string, p: Partial<Transcript>) => onTranscripts((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const discard = (t: Transcript) => {
    onTranscripts((ts) => ts.filter((x) => x.id !== t.id));
    announce(`Discarded the text from ${t.fileName}.`);
  };
  const firstUntickedId = transcripts.find((t) => !t.verified)?.id;

  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {leading}
        {(Object.entries(readers) as [TranscriptSource, NonNullable<Props['readers'][TranscriptSource]>][]).map(([source, r]) => {
          const Icon = SOURCE_ICON[source];
          return (
            <div key={source} className="flex flex-col justify-between rounded-lg border border-sheet-edge bg-sheet transition-colors hover:border-ink">
              <label className="group flex flex-1 cursor-pointer items-start gap-3 rounded-lg p-3.5 hover:bg-quote-bg/50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-pen">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-quote-bg text-ink">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink group-hover:underline">{r.label}</span>
                  <span id={`${uid}-${source}-hint`} className="mt-0.5 block text-[0.875rem] leading-snug text-ink-muted">{r.hint}</span>
                </span>
                <input
                  type="file"
                  accept={r.accept}
                  multiple
                  className="sr-only"
                  aria-describedby={`${uid}-${source}-hint`}
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])].slice(0, 5);
                    e.target.value = '';
                    if (files.length) void run(source, files);
                  }}
                />
              </label>
              {r.extra && <div className="border-t border-sheet-edge px-3.5 py-2">{r.extra}</div>}
            </div>
          );
        })}
      </div>

      {jobs.map((j) => (
        <p key={j.id} data-testid="transcribe-progress" className="flex flex-wrap items-center gap-3 rounded-lg border border-sheet-edge bg-sheet px-4 py-2.5 text-[0.95rem]">
          <span className="font-semibold">{SOURCE_NAME[j.source]} · {j.fileName}</span>
          <span className="text-ink-muted">{j.phase}</span>
          {j.progress !== null && (
            <progress max={1} value={j.progress} aria-label={`Reading ${j.fileName}`} className="h-2 w-40 accent-[var(--shell)]">
              {Math.round(j.progress * 100)}%
            </progress>
          )}
          <button type="button" onClick={() => aborts.current.get(j.id)?.abort()} className="min-h-11 rounded-md border border-ink px-3 font-semibold hover:bg-quote-bg">
            Cancel<span className="sr-only"> reading {j.fileName}</span>
          </button>
        </p>
      ))}

      {errors.map((m) => (
        <p key={m} role="alert" className="flex items-start gap-2 rounded-lg border border-sheet-edge bg-quote-bg px-4 py-2.5 text-[0.95rem] font-semibold">
          <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
          {m}
        </p>
      ))}

      {transcripts.length > 0 && (
        <ul className="space-y-3" aria-label="Transcribed text to check">
          {transcripts.map((t) => {
            const boxId = `${uid}-${t.id}-text`;
            const isFirst = t.id === firstUntickedId;
            return (
              <li key={t.id} data-testid="transcript" className={`rounded-lg border-2 bg-sheet px-4 py-3 shadow-sheet sm:px-5 ${blocked && !t.verified ? 'border-warn-line' : 'border-sheet-edge'}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label htmlFor={boxId} className="font-semibold">
                    {SOURCE_NAME[t.source]} · <span className="font-normal">{t.fileName}</span>
                  </label>
                  <span className="rounded-sm border border-warn-line/70 bg-warn-mark/45 px-2 py-0.5 text-[0.95rem] font-semibold">{TRANSCRIPT_TAG}</span>
                </div>
                {t.confidence !== undefined && t.confidence < LOW_CONFIDENCE && (
                  <p className="mt-1 text-[0.95rem] font-semibold">Low confidence ({t.confidence}%): read it against the original carefully.</p>
                )}
                {t.chat && (
                  <p className="mt-1 text-[0.95rem] text-ink-muted">
                    Read as a chat: messages on the left are “{CHAT_CLIENT}”, yours on the right are “{CHAT_ME}”. Only the client’s lines can confirm anything; fix any line on the wrong side.
                  </p>
                )}
                <textarea
                  id={boxId}
                  value={t.text}
                  rows={Math.min(8, Math.max(2, t.text.split('\n').length))}
                  onChange={(e) => patch(t.id, { text: e.target.value })}
                  spellCheck={false}
                  className="mt-2 block w-full resize-y rounded-md border border-sheet-edge bg-sheet px-3 py-2 font-mono text-[0.95rem] focus-visible:border-ink"
                />
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={t.verified}
                      onChange={(e) => patch(t.id, { verified: e.target.checked })}
                      className="size-5 accent-[var(--shell)]"
                      data-first-unticked={isFirst ? '' : undefined}
                    />
                    I checked the wording
                  </label>
                  <button
                    type="button"
                    disabled={!t.verified || !t.text.trim()}
                    onClick={() => onAdd(t)}
                    className="min-h-11 rounded-md border border-shell-edge bg-shell px-4 font-semibold text-shell-ink hover:bg-shell/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Add to request
                  </button>
                  <button type="button" onClick={() => discard(t)} className="min-h-11 rounded-md border border-ink px-3 font-semibold hover:bg-quote-bg">
                    Discard
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
