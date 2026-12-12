'use client';
/**
 * The page the client opens from the freelancer's link (Round 3 improvement 2). Reads the questions
 * from the URL fragment, lets the client answer, and builds a structured reply to send back.
 * There is no fetch on this page: nothing is stored, nothing is sent except by the client.
 */
import { useEffect, useId, useMemo, useState } from 'react';
import { formatFillReply, type FillPayload } from '@/core/fill';
import { copyText, shareText } from './copy';
import { readFillFragment } from './fill-link';
import { useCanShare } from './hooks';
import { BrandMark, CopyIcon, NoteIcon, ShareIcon, TickMark } from './marks';
import { ThemeToggle } from './ThemeToggle';

const T = {
  en: {
    heading: 'A few questions about your project',
    intro: 'Your freelancer needs these answers before they can quote. Short answers are fine.',
    understood: 'What they have understood so far',
    noneYet: 'Nothing confirmed yet.',
    p1: 'Needed before a quote',
    p2: 'Helpful',
    notSure: 'Not sure yet',
    placeholder: 'Your answer',
    preview: 'Your reply',
    copy: 'Copy reply',
    copied: 'Copied — now paste it in your chat with them',
    share: 'Send…',
    empty: 'Answer at least one question to build your reply.',
    privacy: 'Your answers stay on this device until you send them. Nothing is saved on any server.',
    bad: 'This link is incomplete or damaged. Ask your freelancer to send it again.',
    loading: 'Opening your questions…',
    blocked: 'Your browser blocked copying. Select the reply above and copy it.',
  },
  hinglish: {
    heading: 'Aapke project ke baare mein kuch sawaal',
    intro: 'Quote dene se pehle aapke freelancer ko yeh jawab chahiye. Chhote jawab bhi chalenge.',
    understood: 'Ab tak unhone yeh samjha hai',
    noneYet: 'Abhi kuch confirm nahi hua hai.',
    p1: 'Quote se pehle zaroori',
    p2: 'Madad karega',
    notSure: 'Abhi pakka nahi',
    placeholder: 'Aapka jawab',
    preview: 'Aapka reply',
    copy: 'Reply copy karein',
    copied: 'Copy ho gaya — ab unki chat mein paste karein',
    share: 'Bhejein…',
    empty: 'Reply banane ke liye kam se kam ek sawaal ka jawab dein.',
    privacy: 'Aapke jawab bhejne tak isi device par rehte hain. Kisi server par kuch save nahi hota.',
    bad: 'Yeh link adhoora ya kharab hai. Apne freelancer se dobara bhejne ko kahein.',
    loading: 'Aapke sawaal khul rahe hain…',
    blocked: 'Browser ne copy rok diya. Upar ka reply select karke copy karein.',
  },
} as const;

type State = { kind: 'loading' } | { kind: 'bad' } | { kind: 'ready'; payload: FillPayload };

export function FillForm() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const canShare = useCanShare();
  const uid = useId();

  useEffect(() => {
    let live = true;
    const read = () => readFillFragment(window.location.hash).then((r) => {
      if (live) setState(r.ok ? { kind: 'ready', payload: r.payload } : { kind: 'bad' });
    }, (e: unknown) => {
      console.warn('BriefReady: could not read the link', e);
      if (live) setState({ kind: 'bad' });
    });
    void read();
    window.addEventListener('hashchange', read);
    return () => {
      live = false;
      window.removeEventListener('hashchange', read);
    };
  }, []);

  const payload = state.kind === 'ready' ? state.payload : null;
  const t = T[payload?.lang ?? 'en'];
  const reply = useMemo(() => (payload ? formatFillReply(payload, answers) : ''), [payload, answers]);
  const answeredCount = payload ? payload.questions.filter((q) => (answers[q.n] ?? '').trim() !== '').length : 0;

  const copy = async () => {
    if (await copyText(reply)) {
      setCopied(true);
      setStatus(t.copied);
      setTimeout(() => setCopied(false), 2500);
    } else setStatus(t.blocked);
  };
  const send = async () => {
    const r = await shareText(reply);
    if (r === 'failed') setStatus(t.blocked);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-shell text-shell-ink">
        <div className="mx-auto flex min-h-16 w-full max-w-3xl items-center gap-2.5 px-4 sm:px-8">
          <BrandMark className="size-7 text-shell-ink" />
          <span className="font-display text-[1.3rem] leading-none tracking-tight">BriefReady</span>
          <ThemeToggle className="ml-auto" />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8">
        <div role="status" aria-live="polite" className="sr-only">{status}</div>
        {state.kind === 'loading' && <p className="font-display text-xl">{T.en.loading}</p>}
        {state.kind === 'bad' && (
          <p data-testid="fill-error" className="flex items-start gap-2 rounded-lg border border-sheet-edge bg-sheet px-5 py-4 text-lg shadow-sheet">
            <NoteIcon className="mt-1 size-5 shrink-0 text-warn-ink" />
            {T.en.bad}
            {' '}
            <span lang="hi-Latn">{T.hinglish.bad}</span>
          </p>
        )}
        {payload && (
          <div className="space-y-7" lang={payload.lang === 'hinglish' ? 'hi-Latn' : 'en'}>
            <div>
              {payload.project && (
                <p className="inline-block rounded-md border border-sheet-edge bg-sheet px-2.5 py-0.5 text-[0.95rem] font-semibold text-ink-muted">
                  {payload.project}
                </p>
              )}
              <h1 className="mt-2 text-[2.1rem] leading-tight sm:text-[2.6rem]">{t.heading}</h1>
              <p className="mt-2 text-ink-muted">{t.intro}</p>
            </div>

            <section aria-labelledby={`${uid}-understood`} className="rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet sm:px-6">
              <h2 id={`${uid}-understood`} className="text-[1.35rem] leading-tight">{t.understood}</h2>
              {payload.confirmed.length === 0 ? (
                <p className="mt-1 text-ink-muted">{t.noneYet}</p>
              ) : (
                <ul data-testid="fill-confirmed" className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                  {payload.confirmed.map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <TickMark className="mt-0.5 size-5 shrink-0 text-ok-ink" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {(['P1', 'P2'] as const).map((pri) => {
              const groupQs = payload.questions.filter((q) => q.priority === pri);
              if (groupQs.length === 0) return null;
              return (
                <section key={pri} aria-labelledby={`${uid}-${pri}`} className="space-y-2.5">
                  <h2 id={`${uid}-${pri}`} className="text-[1.35rem] leading-tight sm:text-[1.5rem]">
                    {pri === 'P1' ? t.p1 : t.p2}
                  </h2>
                  <ol className="divide-y divide-sheet-edge overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
                    {groupQs.map((q) => {
                      const id = `${uid}-q${q.n}`;
                      const notSure = (answers[q.n] ?? '') === t.notSure;
                      return (
                        <li key={q.n} className="px-5 py-4 sm:px-6">
                          <label htmlFor={id} className="flex items-baseline gap-2.5">
                            <span className="font-display text-[1.25rem] text-ink-muted">{q.n}.</span>
                            <span className="text-[1.0625rem] font-semibold">{q.text}</span>
                          </label>
                          <div className="mt-2.5 pl-6">
                            <textarea
                              id={id}
                              rows={2}
                              maxLength={300}
                              value={answers[q.n] ?? ''}
                              onChange={(e) => setAnswers((a) => ({ ...a, [q.n]: e.target.value }))}
                              placeholder={t.placeholder}
                              className="block w-full resize-y rounded-md border border-sheet-edge bg-sheet px-3 py-2 placeholder:text-ink-muted focus-visible:border-ink"
                            />
                            <button
                              type="button"
                              onClick={() => setAnswers((a) => ({ ...a, [q.n]: t.notSure }))}
                              className={`mt-2 inline-flex min-h-11 items-center rounded-md border px-3 text-[0.95rem] font-medium transition-colors ${
                                notSure
                                  ? 'border-ink bg-quote-bg font-semibold text-ink'
                                  : 'border-sheet-edge bg-quote-bg/55 text-ink-muted hover:border-ink hover:bg-quote-bg hover:text-ink'
                              }`}
                            >
                              {t.notSure}<span className="sr-only"> ({q.n})</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}

            <section aria-labelledby={`${uid}-preview`} className="overflow-hidden rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sheet-edge px-5 py-3 sm:px-6">
                <h2 id={`${uid}-preview`} className="text-[1.35rem] leading-tight">{t.preview}</h2>
                <div className="flex items-center gap-3">
                  <div aria-hidden="true" className="h-2 w-24 overflow-hidden rounded-sm border border-sheet-edge bg-desk">
                    <div className="h-full bg-ok-ink" style={{ width: `${Math.round((answeredCount / payload.questions.length) * 100)}%` }} />
                  </div>
                  <span className="text-[0.95rem] font-semibold tabular-nums text-ink-muted">{answeredCount} / {payload.questions.length}</span>
                </div>
              </div>
              <pre data-testid="fill-reply" tabIndex={0} aria-label={t.preview} className="max-h-80 overflow-auto whitespace-pre-wrap px-5 py-4 font-sans sm:px-6">
                {answeredCount > 0 ? reply : <span className="text-ink-muted">{t.empty}</span>}
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sheet-edge px-5 py-3 sm:px-6">
                <p className="text-[0.95rem] text-ink-muted">{t.privacy}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={answeredCount === 0}
                    onClick={() => void copy()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-shell-edge bg-shell px-4 font-semibold text-shell-ink shadow-sheet hover:bg-shell/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CopyIcon className="size-5" />
                    {copied ? t.copied : t.copy}
                  </button>
                  {canShare && (
                    <button
                      type="button"
                      disabled={answeredCount === 0}
                      onClick={() => void send()}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-muted px-4 font-semibold hover:bg-quote-bg disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ShareIcon className="size-5" />
                      {t.share}
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
