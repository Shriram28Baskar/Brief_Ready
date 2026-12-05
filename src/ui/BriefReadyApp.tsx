'use client';
import { useEffect, useRef, useState } from 'react';
import { useEngineRulesParam } from './hooks';
import { engineLabel } from './labels';
import { PasteScreen, type PasteValues } from './PasteScreen';
import { ReviewScreen } from './ReviewScreen';
import { runAnalysis, validateInput, type InputCheck, type RunOutput } from './run-analysis';
import type { Sample } from './samples';

const EMPTY: PasteValues = { text: '', projectType: 'auto', chat: false, clientSpeaker: '' };

export function BriefReadyApp() {
  const rulesParam = useEngineRulesParam();
  const [simulateOverride, setSimulateOverride] = useState<boolean | null>(null);
  const simulateAiDown = simulateOverride ?? rulesParam;

  const [values, setValues] = useState<PasteValues>(EMPTY);
  const [phase, setPhase] = useState<'paste' | 'review'>('paste');
  const [output, setOutput] = useState<{ run: RunOutput; text: string; chat: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Extract<InputCheck, { ok: false }> | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // Keyboard and screen-reader users land on the new screen's heading / the textarea.
  useEffect(() => {
    if (phase === 'review') headingRef.current?.focus();
  }, [phase, output]);

  const analyse = async (v: PasteValues = values) => {
    const check = validateInput(v.text);
    if (!check.ok) {
      setError(check);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    setAnnouncement('Analysing…');
    try {
      const run = await runAnalysis(
        { text: v.text, projectType: v.projectType, chat: v.chat, clientSpeaker: v.chat ? v.clientSpeaker || undefined : undefined, simulateAiDown },
        { fetch: (...a) => fetch(...a), now: () => new Date() },
      );
      const c = (s: string) => run.result.items.filter((i) => i.status === s).length;
      setOutput({ run, text: v.text, chat: v.chat });
      setPhase('review');
      setAnnouncement(`Analysis complete: ${c('confirmed')} confirmed, ${c('unclear')} unclear, ${c('missing')} missing.`);
    } finally {
      setBusy(false);
    }
  };

  const onSample = (s: Sample) => {
    const v: PasteValues = { text: s.text, projectType: s.projectType, chat: s.chat, clientSpeaker: s.clientSpeaker ?? '' };
    setValues(v);
    void analyse(v);
  };

  const startOver = () => {
    setValues(EMPTY);
    setOutput(null);
    setError(null);
    setPhase('paste');
    setAnnouncement('Started over.');
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-paper-raised focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      <div className="flex-1">
        {phase === 'review' && output ? (
          <ReviewScreen
            output={output.run}
            text={output.text}
            chat={output.chat}
            headingRef={headingRef}
            onEdit={() => {
              setPhase('paste');
              requestAnimationFrame(() => textareaRef.current?.focus());
            }}
          />
        ) : (
          <PasteScreen
            values={values}
            onChange={(patch) => {
              setValues((v) => ({ ...v, ...patch }));
              if (patch.text !== undefined) setError(null);
            }}
            onSample={onSample}
            onAnalyse={() => void analyse()}
            busy={busy}
            error={error}
            textareaRef={textareaRef}
          />
        )}
      </div>

      <footer className="border-t border-rule bg-paper-sunk">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-6">
          {phase === 'review' && output && (
            <p data-testid="engine-badge">
              <span className="text-ink-muted">Engine: </span>
              <span className="rounded border border-rule bg-paper-raised px-2 py-0.5 font-mono">
                {engineLabel(output.run.result.engine)}
                {output.run.ranOn === 'browser' ? ' · in your browser' : ''}
              </span>
            </p>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              role="switch"
              checked={simulateAiDown}
              onChange={(e) => setSimulateOverride(e.target.checked)}
              className="size-5 accent-[var(--ink)]"
            />
            Simulate AI down
          </label>
          {phase === 'review' && (
            <button type="button" onClick={startOver} className="ml-auto min-h-11 font-medium underline decoration-rule underline-offset-4 hover:decoration-ink">
              Start over
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
