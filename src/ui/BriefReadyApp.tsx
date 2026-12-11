'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { detectChatSpeakers, isWhatsAppChat } from '@/core/text/segment';
import { ConfirmDialog } from './ConfirmDialog';
import { useEngineRulesParam } from './hooks';
import { engineLabel } from './labels';
import { ArrowLeftIcon, BrandMark, NoteIcon } from './marks';
import { PasteScreen, type PasteValues } from './PasteScreen';
import { LOAD_FAILED, validateInput, type InputCheck } from './input-check';
import type { RunOutput } from './run-analysis';
import type { Sample } from './samples';
import type { LedgerState } from './use-ledger';
import type { Session } from './session';
import { AUTOSAVE_KEY } from './autosave-keys';
import type { ScopeAgreement } from '@/core/types';

// The Review screen, the rules engine (run-analysis) and the session parser (zod) are only needed
// after the user presses Analyse or opens a file, so they load on demand and keep the paste
// screen's first load small. Typing, validation and the footer switch work before they arrive.
const loadAnalysis = () => import('./run-analysis');
const loadSession = () => import('./session');
const loadAutosave = () => import('./autosave');
const loadReview = () => import('./ReviewScreen');
const ReviewScreen = dynamic(() => loadReview().then((m) => m.ReviewScreen), {
  loading: () => (
    <div role="status" className="mx-auto w-full max-w-[90rem] px-4 py-10 sm:px-8">
      <p className="font-display text-xl">Loading your review…</p>
    </div>
  ),
});

const EMPTY: PasteValues = { text: '', projectType: 'auto', chat: false, clientSpeaker: '' };

export function BriefReadyApp() {
  const rulesParam = useEngineRulesParam();
  const [simulateOverride, setSimulateOverride] = useState<boolean | null>(null);
  const simulateAiDown = simulateOverride ?? rulesParam;

  const [values, setValues] = useState<PasteValues>(EMPTY);
  const [phase, setPhase] = useState<'paste' | 'review'>('paste');
  const [output, setOutput] = useState<{
    run: RunOutput; text: string; chat: boolean; key: number; initial?: { ledger: LedgerState; notes: string; agreement: ScopeAgreement };
  } | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Extract<InputCheck, { ok: false }> | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // A repeated message would leave the live region unchanged and go unread; a trailing no-break
  // space alternates so screen readers hear it again.
  const announce = (msg: string) => setAnnouncement((prev) => (prev === msg ? `${msg} ` : msg));
  const [trustRequest, setTrustRequest] = useState(0);
  // Leaving Review loses the user's edits, replies and notes, so ask first (spec §9).
  const [unsaved, setUnsaved] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<'edit' | 'startOver' | 'retry' | null>(null);
  // The analysis in flight; aborted when the user leaves, so a late answer is never applied (J).
  const inFlight = useRef<AbortController | null>(null);
  const cancelInFlight = () => {
    inFlight.current?.abort();
    inFlight.current = null;
  };

  // Work saved on this device (I3.d). Read once after the page is live; the module loads on demand.
  const [saved, setSaved] = useState<{ session: Session; ago: string } | null>(null);
  const [autosave, setAutosaveOn] = useState(true);
  const autosaveRef = useRef(true);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const refreshSaved = useCallback(() => {
    loadAutosave().then((m) => {
      const store = m.browserStorage();
      const r = m.loadSaved(store, new Date());
      const on = m.autosaveEnabled(store);
      autosaveRef.current = on;
      setAutosaveOn(on);
      setSaved(r.kind === 'ok' && on ? { session: r.session, ago: m.savedAgo(r.session.savedAt, new Date()) } : null);
      if (r.kind === 'error') setSaveNotice(m.SAVE_NOTICES[r.error]);
    }, (e: unknown) => console.warn('BriefReady: could not load saving on this device', e));
  }, []);
  useEffect(() => refreshSaved(), [refreshSaved]);

  // Two tabs on one device: the latest save wins, and the tab that is now behind says so.
  // (A storage event only reaches the other tabs, never the one that wrote.)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== AUTOSAVE_KEY) return;
      if (phaseRef.current === 'review') {
        loadAutosave().then((m) => setSaveNotice(m.SAVE_NOTICES.otherTab), (err: unknown) => console.warn('BriefReady: could not load saving', err));
      } else refreshSaved();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refreshSaved]);

  const onSnapshot = useCallback((session: Session) => {
    if (!autosaveRef.current) return;
    loadAutosave().then((m) => {
      const r = m.saveSession(m.browserStorage(), session);
      if (!r.ok) setSaveNotice(m.SAVE_NOTICES[r.error]);
    }, (e: unknown) => console.warn('BriefReady: could not load saving on this device', e));
  }, []);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Chat mode follows the pasted text (a WhatsApp export turns it on) until the user ticks or
  // unticks the box; read as plain text, a freelancer's price would count as the client's.
  const chatTouched = useRef(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  // On the first keystroke, fetch the engine and Review screen in the background so Analyse is quick.
  // A failed prefetch is not reported here: Analyse loads the same modules again and reports its own failure.
  const warmed = useRef(false);
  const warm = () => {
    if (warmed.current) return;
    warmed.current = true;
    for (const load of [loadAnalysis, loadReview]) load().then(undefined, (e: unknown) => console.warn('BriefReady: prefetch failed', e));
  };

  const analyse = async (v: PasteValues = values, retrying = false) => {
    const check = validateInput(v.text);
    if (!check.ok) {
      setError(check);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    cancelInFlight();
    const ctrl = new AbortController();
    inFlight.current = ctrl;
    setBusy(true);
    setAnnouncement(retrying ? 'Retrying with AI…' : 'Analysing…');
    try {
      const { runAnalysis, isAbort } = await loadAnalysis();
      let run: RunOutput;
      try {
        run = await runAnalysis(
          { text: v.text, projectType: v.projectType, chat: v.chat, clientSpeaker: v.chat ? v.clientSpeaker || undefined : undefined, simulateAiDown },
          { fetch: (...a) => fetch(...a), now: () => new Date(), signal: ctrl.signal },
        );
      } catch (e) {
        if (isAbort(e)) return; // the user left; whatever they are doing now stands
        throw e;
      }
      if (ctrl.signal.aborted) return;
      const c = (s: string) => run.result.items.filter((i) => i.status === s).length;
      setOutput((o) => ({ run, text: v.text, chat: v.chat, key: (o?.key ?? 0) + 1 }));
      setPhase('review');
      setAnnouncement(
        retrying && run.retry
          ? 'The AI is still not available. The rules-only result stays; you can retry again.'
          : `Analysis complete: ${c('confirmed')} confirmed, ${c('unclear')} unclear, ${c('missing')} missing.`,
      );
    } catch (e) {
      // runAnalysis handles network and server failures itself, so only a failed script load lands here.
      console.error('BriefReady: could not load the analyser', e);
      setError(LOAD_FAILED);
      setAnnouncement(LOAD_FAILED.message);
    } finally {
      if (inFlight.current === ctrl) {
        inFlight.current = null;
        setBusy(false);
      }
    }
  };

  const retryWithAi = () => {
    if (output) void analyse({ ...values, text: output.text, chat: output.chat }, true);
  };

  const onSample = (s: Sample) => {
    const v: PasteValues = { text: s.text, projectType: s.projectType, chat: s.chat, clientSpeaker: s.clientSpeaker ?? '' };
    setValues(v);
    void analyse(v);
  };

  const [chatNotice, setChatNotice] = useState<string | null>(null);
  // I3.b: a WhatsApp export is read here, then it is exactly like a pasted chat.
  const openChat = async (file: File) => {
    const { readChatExport } = await import('./chat-import');
    const r = await readChatExport(file);
    if (!r.ok) {
      setChatNotice(r.message);
      setAnnouncement(r.message);
      return;
    }
    chatTouched.current = true;
    setValues((v) => ({ ...v, text: r.text, chat: true }));
    const message = r.trimmedFrom
      ? `Opened the chat. It is long, so only the most recent messages were loaded (from ${r.trimmedFrom}). Check who the client is, then press Analyse.`
      : 'Opened the chat. Check who the client is, then press Analyse.';
    setChatNotice(message);
    setAnnouncement(message);
  };

  // I3.c: register the share worker (or remove it: kill switch), then open anything shared to us.
  // Runs once per load: the first run clears ?shared, so a StrictMode re-run finds nothing to do.
  useEffect(() => {
    void import('./share-receive').then(async (m) => {
      await m.syncShareWorker(process.env.NEXT_PUBLIC_SHARE_TARGET !== 'off').catch((e: unknown) => console.warn('BriefReady: share worker not set up', e));
      const flag = new URLSearchParams(window.location.search).get('shared');
      if (!flag) return;
      window.history.replaceState(null, '', '/');
      const r = flag === '1' ? await m.fromShare(await m.takeShared()) : { ok: false as const, message: flag === 'unavailable' ? m.SHARE_MESSAGES.unavailable : m.SHARE_MESSAGES.failed };
      if (r.ok) {
        chatTouched.current = true;
        setValues((v) => ({ ...v, text: r.text, chat: r.chat }));
      }
      setChatNotice(r.message);
      setAnnouncement(r.message);
    }, (e: unknown) => console.error('BriefReady: could not open what was shared', e));
  }, []);

  const openSession = async (file: File) => {
    let session: Awaited<ReturnType<typeof loadSession>>;
    try {
      session = await loadSession();
    } catch (e) {
      console.error('BriefReady: could not load the session reader', e);
      setSessionError(LOAD_FAILED.message);
      setAnnouncement(LOAD_FAILED.message);
      return;
    }
    const { MAX_SESSION_CHARS, parseSession, SESSION_ERRORS } = session;
    // UTF-8 is at most 4 bytes a character; checked before reading the file at all.
    const parsed = file.size > MAX_SESSION_CHARS * 4 ? { ok: false as const, error: SESSION_ERRORS.tooLarge } : parseSession(await file.text());
    if (!parsed.ok) {
      setSessionError(parsed.error);
      setAnnouncement(parsed.error);
      return;
    }
    showSession(parsed.session, `Opened the session saved on ${new Date(parsed.session.savedAt).toLocaleString()}.`);
  };

  const showSession = (s: Session, message: string) => {
    setSessionError(null);
    setError(null);
    const r = s.run.result;
    setValues({ text: s.text, projectType: r.projectTypeSource === 'user' ? r.projectType : 'auto', chat: s.chat, clientSpeaker: '' });
    setOutput((o) => ({ run: s.run, text: s.text, chat: s.chat, key: (o?.key ?? 0) + 1, initial: { ledger: s.ledger, notes: s.notes, agreement: s.agreement } }));
    setPhase('review');
    setAnnouncement(message);
  };

  const resume = () => {
    if (saved) showSession(saved.session, 'Resumed the request saved on this device.');
  };

  const deleteSaved = () => {
    loadAutosave().then((m) => {
      const ok = m.clearSaved(m.browserStorage());
      setSaved(null);
      setSaveNotice(ok ? null : m.SAVE_NOTICES.unavailable);
      announce(ok ? 'Deleted the work saved on this device.' : m.SAVE_NOTICES.unavailable);
    }, (e: unknown) => console.warn('BriefReady: could not load saving on this device', e));
  };

  const toggleAutosave = (on: boolean) => {
    loadAutosave().then((m) => {
      const r = m.setAutosave(m.browserStorage(), on);
      if (!r.ok) {
        setSaveNotice(m.SAVE_NOTICES[r.error]);
        return;
      }
      autosaveRef.current = on;
      setAutosaveOn(on);
      if (!on) setSaved(null);
      setSaveNotice(null);
      announce(on ? 'Your work will be saved on this device.' : 'Saving on this device is off, and saved work was deleted.');
    }, (e: unknown) => console.warn('BriefReady: could not load saving on this device', e));
  };

  const backToPaste = () => {
    cancelInFlight();
    setBusy(false);
    setUnsaved(false);
    setPhase('paste');
    refreshSaved();
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const startOver = () => {
    cancelInFlight();
    setBusy(false);
    chatTouched.current = false;
    setUnsaved(false);
    setValues(EMPTY);
    setOutput(null);
    setError(null);
    setPhase('paste');
    refreshSaved();
    setAnnouncement('Started over.');
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const reviewing = phase === 'review' && output;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-sheet focus:px-4 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </a>
      <div aria-live="polite" role="status" data-testid="announcer" className="sr-only">
        {announcement}
      </div>

      <header className="bg-shell text-shell-ink print-brief:hidden">
        <div className="mx-auto flex min-h-16 w-full max-w-[90rem] items-center gap-4 px-4 sm:px-8">
          <p className="flex items-center gap-2.5">
            <BrandMark className="size-7 text-shell-ink sm:size-8" />
            <span className="font-display text-[1.3rem] leading-none tracking-tight sm:text-[1.55rem]">BriefReady</span>
          </p>
          {reviewing && (
            <nav aria-label="Review actions" className="ml-auto flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => (unsaved ? setConfirmLeave('edit') : backToPaste())}
                className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-2 font-medium text-shell-ink hover:bg-white/10 sm:px-3"
              >
                <ArrowLeftIcon className="size-5" />
                Edit<span className="max-sm:sr-only"> request</span>
              </button>
              <button type="button" onClick={() => (unsaved ? setConfirmLeave('startOver') : startOver())} className="min-h-11 whitespace-nowrap rounded-md border border-shell-muted/50 px-3 font-medium hover:bg-white/10">
                Start over
              </button>
            </nav>
          )}
        </div>
      </header>

      <div className="flex-1">
        {reviewing && saveNotice && (
          <p data-testid="save-notice" className="mx-auto mt-4 flex w-full max-w-[90rem] items-start gap-2 px-4 sm:px-8">
            <NoteIcon className="mt-0.5 size-5 shrink-0 text-warn-ink" />
            <span>{saveNotice}</span>
          </p>
        )}
        {reviewing ? (
          <ReviewScreen
            key={output.key}
            output={output.run}
            text={output.text}
            chat={output.chat}
            headingRef={headingRef}
            announce={announce}
            trustRequest={trustRequest}
            onUnsavedChange={setUnsaved}
            onSnapshot={onSnapshot}
            {...(output.run.retry && !simulateAiDown
              ? { retry: { afterS: output.run.retry.afterS, busy, onRetry: () => (unsaved ? setConfirmLeave('retry') : retryWithAi()) } }
              : {})}
            {...(output.initial ? { initial: output.initial } : {})}
            replySpeaker={(text) => {
              // As the analysis decides it: the named client, else the chat's first speaker.
              const speakers = output.chat ? detectChatSpeakers(text) : [];
              return speakers.length > 0 ? values.clientSpeaker || speakers[0] : 'client';
            }}
            onReply={async (text, doc, openQuestions) => {
              // A reply is the client's own words (spec §7.5); it is read as a chat only if it is one.
              const chat = output.chat && detectChatSpeakers(text).length > 0;
              const { runAnalysis } = await loadAnalysis();
              return runAnalysis(
                { text, doc, openQuestions, projectType: output.run.result.projectType, chat, clientSpeaker: chat ? values.clientSpeaker || undefined : undefined, simulateAiDown },
                { fetch: (...a) => fetch(...a), now: () => new Date() },
              );
            }}
          />
        ) : (
          <PasteScreen
            values={values}
            onChange={(patch) => {
              warm();
              if (patch.chat !== undefined) chatTouched.current = true;
              else if (patch.text !== undefined && !chatTouched.current) patch = { ...patch, chat: isWhatsAppChat(patch.text) };
              setValues((v) => ({ ...v, ...patch }));
              if (patch.text !== undefined) setError(null);
            }}
            onSample={onSample}
            onAnalyse={() => void analyse()}
            busy={busy}
            error={error}
            textareaRef={textareaRef}
            onOpenSession={(f) => void openSession(f)}
            onOpenChat={(f) => void openChat(f)}
            chatNotice={chatNotice}
            sessionError={sessionError}
            resume={saved ? { ago: saved.ago, preview: saved.session.text.split('\n')[0] } : null}
            onResume={resume}
            onDeleteSaved={deleteSaved}
            autosave={autosave}
            onAutosave={toggleAutosave}
            saveNotice={saveNotice}
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmLeave !== null}
        title={confirmLeave === 'startOver' ? 'Start over and lose your edits?' : confirmLeave === 'retry' ? 'Retry with AI and lose your edits?' : 'Edit the request and lose your edits?'}
        body="Re-analysing replaces your edits. Use Reply to add the client’s answer instead."
        cancelLabel="Keep my edits"
        confirmLabel={confirmLeave === 'startOver' ? 'Start over' : confirmLeave === 'retry' ? 'Retry with AI' : 'Edit request'}
        onCancel={() => setConfirmLeave(null)}
        onConfirm={() => {
          const what = confirmLeave;
          setConfirmLeave(null);
          if (what === 'startOver') startOver();
          else if (what === 'retry') retryWithAi();
          else backToPaste();
        }}
      />

      <footer className="border-t border-sheet-edge bg-desk print-brief:hidden">
        <div className="mx-auto flex w-full max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 text-[0.95rem] sm:px-8">
          {reviewing && (
            <p data-testid="engine-badge" className="flex items-center gap-2">
              <span className="text-ink-muted">Engine</span>
              <span className="rounded-md border border-sheet-edge bg-sheet px-2 py-0.5 font-mono text-sm">
                {engineLabel(output.run.result.engine)}
                {output.run.ranOn === 'browser' ? ' · in your browser' : ''}
              </span>
            </p>
          )}
          {reviewing && (
            <button
              type="button"
              onClick={() => setTrustRequest((n) => n + 1)}
              className="min-h-11 rounded-md px-2 font-medium underline decoration-ink-muted underline-offset-4 hover:bg-quote-bg"
            >
              Trust panel ({output.run.result.rejections.length} rejected)
            </button>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
            <span className="relative inline-flex">
              <input
                type="checkbox"
                role="switch"
                checked={simulateAiDown}
                onChange={(e) => setSimulateOverride(e.target.checked)}
                className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0"
              />
              <span
                aria-hidden="true"
                className="relative h-6 w-10 rounded-full border-[1.5px] border-ink-muted bg-sheet transition-colors peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pen after:absolute after:left-[1px] after:top-[1px] after:size-[1.15rem] after:rounded-full after:bg-ink-muted after:shadow peer-checked:after:bg-sheet after:transition-transform peer-checked:after:translate-x-4"
              />
            </span>
            Simulate AI down
          </label>
          <a href="/evidence" className="inline-flex min-h-11 items-center rounded-md px-2 font-medium underline decoration-ink-muted underline-offset-4 hover:bg-quote-bg">
            How we know it works
          </a>
          <p className="text-ink-muted sm:ml-auto">Nothing is stored on our server. Request text is never logged.</p>
        </div>
      </footer>
    </div>
  );
}

