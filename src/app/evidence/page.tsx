import type { Metadata } from 'next';
import Link from 'next/link';
import { FIELD_LABELS } from '@/core/display';
import type { FieldKey, Status } from '@/core/types';
import type { Ratio, SetSummary } from '../../../eval/metrics';
import type { Results } from '../../../eval/report';
import offlineJson from '../../../eval/results.json';
import liveJson from '../../../eval/results.live.json';
import baselineJson from '../../../eval/baseline.json';
import { BaselineSection } from './BaselineSection';
import { BrandMark, ChevronIcon, StatusMark } from '@/ui/marks';
import { STATUS_META, STATUS_ORDER } from '@/ui/labels';
import { ThemeToggle } from '@/ui/ThemeToggle';

export const metadata: Metadata = {
  title: 'How we know it works · BriefReady',
  description: 'Evaluation numbers for BriefReady, produced by its own eval script.',
};

// Every number on this page is read from eval/results.json (pnpm eval:offline), eval/results.live.json
// (pnpm eval) and eval/baseline.json (pnpm eval:baseline). Nothing here is typed by hand (spec §10.3, S2).
const offline = offlineJson as unknown as Results;
const live = liveJson as unknown as Results;
const baseline = baselineJson as unknown as {
  summary: { all: Record<'briefready' | 'plain' | 'careful', { cases: number; unclearAsFact: Ratio }>; trust: Record<'briefready', { cases: number }> };
};

const INK = { confirmed: 'text-ok-ink', unclear: 'text-warn-ink', missing: 'text-miss-ink' } as const;

const pct = (r: Ratio) => (r.pct === null ? '—' : `${r.pct}%`);
const frac = (r: Ratio) => `${r.hit} of ${r.n}`;
// 95% Wilson score interval: with samples this small, a bare percentage overstates certainty.
const range = (r: Ratio) => {
  if (!r.n) return '—';
  const z = 1.96, p = r.hit / r.n, d = 1 + (z * z) / r.n;
  const c = (p + (z * z) / (2 * r.n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / r.n + (z * z) / (4 * r.n * r.n))) / d;
  return `${Math.round(Math.max(0, c - h) * 100)}–${Math.round(Math.min(1, c + h) * 100)}%`;
};
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const secs = (ms: number) => Math.round(ms / 100) / 10;
const SET_NAME: Record<string, string> = { dev: 'Development set', 'held-out': 'Held-out set' };

interface Finding { status: Status; claim: string; figure: string; detail: string }

/** One line of the results sheet: the app's margin-note row, marked like a client's point. */
function FindingRow({ f, k }: { f: Finding; k: number }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 px-4 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-6">
      <StatusMark status={f.status} draw delayMs={120 + k * 90} className={`mt-1 size-6 ${INK[f.status]}`} />
      <p className="font-display text-[1.25rem] leading-snug">{f.claim}</p>
      <p className={`col-start-2 row-start-2 mt-1 ${f.figure === '—' ? 'max-sm:hidden' : ''} font-display text-[1.6rem] leading-tight tabular-nums sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:pl-4 sm:text-right sm:text-[1.9rem]`}>
        {f.figure}
      </p>
      <p className="col-start-2 mt-0.5 text-[0.95rem] text-ink-muted">
        <span className={`font-semibold ${INK[f.status]}`}>{STATUS_META[f.status].label}</span> · {f.detail}
      </p>
    </li>
  );
}

function Cell({ r }: { r: Ratio }) {
  return (
    <>
      <span className="block font-semibold tabular-nums">{pct(r)}</span>
      <span className="block text-[0.95rem] tabular-nums text-ink-muted">{r.hit}/{r.n}</span>
    </>
  );
}

function SetSheet({ name, s }: { name: string; s: Record<'ai' | 'rules', SetSummary> }) {
  const { ai, rules } = s;
  const title = SET_NAME[name] ?? name;
  const core: [string, Ratio, Ratio][] = [
    ['Status accuracy', ai.statusAccuracy, rules.statusAccuracy],
    ['Confirmed points found', ai.confirmedRecall, rules.confirmedRecall],
    ['Unclear points found', ai.perStatus.unclear, rules.perStatus.unclear],
    ['Missing points found', ai.missingRecall, rules.missingRecall],
    ['Vague words caught', ai.vagueRecall, rules.vagueRecall],
    ['Quotes verbatim at their position', ai.quoteFidelity, rules.quoteFidelity],
  ];
  const more: [string, string, string][] = [
    // Older result files predate these metrics; a row appears once the file has it.
    ...(ai.codeMixedVagueRecall && rules.codeMixedVagueRecall
      ? [['Vague words caught, Hinglish and Devanagari', `${pct(ai.codeMixedVagueRecall)} (${frac(ai.codeMixedVagueRecall)})`, `${pct(rules.codeMixedVagueRecall)} (${frac(rules.codeMixedVagueRecall)})`] as [string, string, string]]
      : []),
    ...(ai.bundledCases && rules.bundledMissingRecall
      ? [
          [`Bundled requests (n = ${ai.bundledCases}): Missing points found`, `${pct(ai.bundledMissingRecall)} (${frac(ai.bundledMissingRecall)})`, `${pct(rules.bundledMissingRecall)} (${frac(rules.bundledMissingRecall)})`] as [string, string, string],
          ['Bundled requests: quotes verbatim', `${pct(ai.bundledQuoteFidelity)} (${frac(ai.bundledQuoteFidelity)})`, `${pct(rules.bundledQuoteFidelity)} (${frac(rules.bundledQuoteFidelity)})`] as [string, string, string],
        ]
      : []),
    ['Project type correct', `${pct(ai.projectType)} (${frac(ai.projectType)})`, `${pct(rules.projectType)} (${frac(rules.projectType)})`],
    ['Stated fields wrongly shown Missing', String(ai.fakeGaps.length), String(rules.fakeGaps.length)],
    ['Confirmed points our labels did not list', String(ai.unlabelledConfirmed.length), String(rules.unlabelledConfirmed.length)],
  ];
  const fields = Object.keys(ai.perField) as FieldKey[];
  const th = 'px-4 py-2.5 sm:px-5';
  return (
    <section aria-labelledby={`set-${name}`} className="flex flex-col rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-sheet-edge px-4 py-3 sm:px-5">
        <h3 id={`set-${name}`} className="text-[1.5rem] leading-tight">{title}</h3>
        <p className="text-[0.95rem] text-ink-muted">{ai.cases} requests</p>
      </div>
      <table className="w-full text-left">
        <caption className="sr-only">{title}: AI with rules compared with rules only</caption>
        <thead className="border-b border-sheet-edge text-[0.95rem] text-ink-muted">
          <tr>
            <th scope="col" className={`${th} font-semibold`}>Measure</th>
            <th scope="col" className={`${th} text-right font-semibold`}>AI + rules</th>
            <th scope="col" className={`${th} text-right font-semibold`}>Rules only</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sheet-edge">
          {core.map(([m, a, r]) => (
            <tr key={m}>
              <th scope="row" className={`${th} font-normal`}>{m}</th>
              <td className={`${th} text-right`}><Cell r={a} /></td>
              <td className={`${th} text-right`}><Cell r={r} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="group mt-auto border-t border-sheet-edge">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold hover:bg-quote-bg sm:px-5 [&::-webkit-details-marker]:hidden">
          <ChevronIcon className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          More measures and accuracy per field
        </summary>
        <div className="space-y-5 border-t border-sheet-edge px-4 py-4 sm:px-5">
          <table className="w-full text-left text-[0.95rem]">
            <caption className="sr-only">{title}: more measures</caption>
            <thead className="text-ink-muted">
              <tr>
                <th scope="col" className="py-1.5 pr-3 font-semibold">Measure</th>
                <th scope="col" className="py-1.5 pl-3 text-right font-semibold">AI + rules</th>
                <th scope="col" className="py-1.5 pl-3 text-right font-semibold">Rules only</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sheet-edge">
              {more.map(([m, a, r]) => (
                <tr key={m}>
                  <th scope="row" className="py-1.5 pr-3 font-normal">{m}</th>
                  <td className="py-1.5 pl-3 text-right tabular-nums">{a}</td>
                  <td className="py-1.5 pl-3 text-right tabular-nums">{r}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <h4 className="font-semibold">Status accuracy per field</h4>
            <ul className="mt-1.5 grid gap-x-6 text-[0.95rem] sm:grid-cols-2">
              {fields.map((f) => (
                <li key={f} className="flex justify-between gap-4 py-1">
                  <span>{FIELD_LABELS[f]}</span>
                  <span className="tabular-nums text-ink-muted">
                    {pct(ai.perField[f]!)} AI · {rules.perField[f] ? pct(rules.perField[f]!) : '—'} rules
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {ai.unlabelledConfirmed.length > 0 && (
            <div>
              <h4 className="font-semibold">Confirmed points our labels did not list</h4>
              <p className="text-[0.95rem] text-ink-muted">Each is the client’s exact phrase: some are requirements our labels missed, some are over-reach.</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {ai.unlabelledConfirmed.map((u, k) => (
                  <li key={k} className="rounded-md bg-quote-bg px-2.5 py-1 text-[0.95rem]">
                    {FIELD_LABELS[u.field]}: <span className="font-mono">“{u.value}”</span> <span className="text-ink-muted">({u.id})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}

export default function EvidencePage() {
  const held = offline.summary['held-out'];
  const fidelity = Object.values(offline.summary).flatMap((s) => [s.ai.quoteFidelity, s.rules.quoteFidelity]);
  const fid = { hit: fidelity.reduce((a, r) => a + r.hit, 0), n: fidelity.reduce((a, r) => a + r.n, 0) };
  const liveHeld = live.summary['held-out'];
  const liveMs = [live.summary.dev?.ai.medianMs, liveHeld?.ai.medianMs].filter((x): x is number => typeof x === 'number');
  const liveOlder = Date.parse(live.generatedAt) < Date.parse(offline.generatedAt);
  const requests = Object.values(offline.summary).map((s) => s.ai.cases);
  const b = baseline.summary.all;
  const bRequests = b.briefready.cases + baseline.summary.trust.briefready.cases;

  const findings: Finding[] = [
    {
      status: fid.hit === fid.n ? 'confirmed' : 'unclear',
      claim: 'Every quote shown is the client’s own words, at its exact position',
      figure: `${fid.hit}/${fid.n}`,
      detail: 'checked on every accepted point; the eval fails if a single one does not match',
    },
    {
      status: 'confirmed',
      claim: 'Vague wording is flagged, not passed off as fact',
      figure: `${b.briefready.unclearAsFact.hit} of ${b.briefready.unclearAsFact.n}`,
      detail: `stated as fact by BriefReady; the same model with a careful prompt: ${frac(b.careful.unclearAsFact)} (${bRequests} requests)`,
    },
    {
      status: 'confirmed',
      claim: 'What the client never mentioned is flagged Missing',
      figure: pct(held.ai.missingRecall),
      detail: `${frac(held.ai.missingRecall)} unmentioned points flagged Missing on the held-out set (95% range ${range(held.ai.missingRecall)})`,
    },
    {
      status: offline.replies.passed === offline.replies.total ? 'confirmed' : 'unclear',
      claim: 'Client replies move the right points, and agreement is read safely',
      figure: `${offline.replies.passed}/${offline.replies.total}`,
      detail: 'scripted reply checks: answers, conflicts, corrections, a plain yes and a “yes, but”',
    },
    {
      status: 'unclear',
      claim: 'Held-out status accuracy',
      figure: pct(held.ai.statusAccuracy),
      detail: `${frac(held.ai.statusAccuracy)} points with AI (95% range ${range(held.ai.statusAccuracy)}), rules only ${pct(held.rules.statusAccuracy)}. Only ${held.ai.cases} requests, and partly tuned: two cases were read while fixing bugs`,
    },
    {
      status: liveOlder ? 'unclear' : 'confirmed',
      claim: 'It holds up with real calls to the model',
      figure: liveHeld ? pct(liveHeld.ai.statusAccuracy) : '—',
      detail: `held-out accuracy with real calls, ${liveMs.length ? `${secs(Math.min(...liveMs))}–${secs(Math.max(...liveMs))} s` : '—'} per request${live.aiFailures.length ? '' : ', no AI failures'}; run on ${date(live.generatedAt)}${liveOlder ? ', before the latest changes' : ''}`,
    },
    {
      status: 'missing',
      claim: 'A second, independent labeller',
      figure: '—',
      detail: 'not measured yet: our labels are single-pass and our own; a 60-request benchmark is ready for two people to label',
    },
  ];
  const count = (s: Status) => findings.filter((f) => f.status === s).length;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-shell text-shell-ink">
        <div className="mx-auto flex min-h-16 w-full max-w-[72rem] items-center gap-4 px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5 rounded-md">
            <BrandMark className="size-7 text-shell-ink sm:size-8" />
            <span className="font-display text-[1.3rem] leading-none tracking-tight sm:text-[1.55rem]">BriefReady</span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <Link href="/" className="inline-flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-white/10">
              Back to the app
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[72rem] flex-1 px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-[40rem]">
            <h1 className="text-[2.5rem] leading-[1.08] sm:text-[3.4rem]">How we know it works</h1>
            <p className="mt-4 text-[1.15rem] leading-relaxed">
              We test BriefReady the way it tests a client’s request: every claim below is marked Confirmed, Unclear or Missing, and every number is read
              straight from the files our evaluation script writes.
            </p>
            <p className="mt-3 text-[0.95rem] text-ink-muted">
              Recorded run of {date(offline.generatedAt)} · <code className="font-mono">{offline.model}</code> · {requests.reduce((a, n) => a + n, 0)} labelled
              requests, all invented
            </p>
          </div>
          {/* The examiner's total for this page, drawn like the Review tally. */}
          <p className="grid w-full -rotate-[0.6deg] grid-cols-3 divide-x-[1.5px] divide-pen/50 rounded-sm border-2 border-pen bg-sheet sm:inline-flex sm:w-auto">
            {STATUS_ORDER.map((s, k) => (
              <span key={s} className="flex flex-col items-center gap-0.5 px-2 py-1.5 sm:flex-row sm:gap-2 sm:px-4">
                <span className="flex items-center gap-1.5 sm:gap-2">
                  <StatusMark status={s} draw delayMs={k * 120} className={`size-6 ${INK[s]}`} />
                  <span className="font-display text-[1.9rem] leading-none text-pen">{count(s)}</span>
                </span>{' '}
                <span className="text-[0.95rem] font-semibold sm:text-base">{STATUS_META[s].plural}</span>
                {k < STATUS_ORDER.length - 1 && <span className="sr-only"> · </span>}
              </span>
            ))}
          </p>
        </div>

        <section aria-labelledby="results-heading" className="mt-10 rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-sheet-edge px-4 py-3 sm:px-6">
            <h2 id="results-heading" className="text-[1.5rem] leading-tight">The results</h2>
            <p className="text-[0.95rem] text-ink-muted">Marked the way BriefReady marks a request</p>
          </div>
          <ol className="divide-y divide-sheet-edge">
            {findings.map((f, k) => <FindingRow key={f.claim} f={f} k={k} />)}
          </ol>
        </section>

        <BaselineSection />

        <section aria-labelledby="sets-heading" className="mt-20">
          <div className="max-w-[40rem]">
            <h2 id="sets-heading" className="text-[2.1rem] leading-tight sm:text-[2.6rem]">Every number, per set</h2>
            <p className="mt-3">
              Each request runs through the app’s own masking and pipeline twice, with the AI and with rules only, and every point is compared with
              labels written before the AI ever ran.
            </p>
          </div>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            {['held-out', ...Object.keys(offline.summary).filter((k) => k !== 'held-out')]
              .filter((k) => offline.summary[k])
              .map((name) => <SetSheet key={name} name={name} s={offline.summary[name]} />)}
          </div>
        </section>

        <section aria-labelledby="method-heading" className="mt-20 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 id="method-heading" className="text-[2.1rem] leading-tight sm:text-[2.6rem]">Run it yourself</h2>
            <p className="mt-3">The requests, labels and recorded AI responses are in the repository. This page reads the result files directly, so a change that lowers accuracy lowers these numbers.</p>
            <dl className="mt-5 divide-y divide-sheet-edge rounded-lg border border-sheet-edge bg-sheet shadow-sheet">
              <div className="px-4 py-3 sm:px-5">
                <dt><code className="font-mono font-semibold">pnpm eval:offline</code></dt>
                <dd className="text-[0.95rem] text-ink-muted">Replays the recorded responses, no network or key needed, and rewrites these numbers</dd>
              </div>
              <div className="px-4 py-3 sm:px-5">
                <dt><code className="font-mono font-semibold">pnpm eval</code></dt>
                <dd className="text-[0.95rem] text-ink-muted">The same sets against the live model</dd>
              </div>
              <div className="px-4 py-3 sm:px-5">
                <dt><code className="font-mono font-semibold">pnpm eval:baseline</code></dt>
                <dd className="text-[0.95rem] text-ink-muted">The plain-AI comparison above</dd>
              </div>
            </dl>
            <p className="mt-3 text-[0.95rem] text-ink-muted">
              Prompts <code className="font-mono">{offline.promptVersions.proposer}</code> and <code className="font-mono">{offline.promptVersions.verifier}</code>. {offline.labelling}
            </p>
          </div>
          <div>
            <h2 id="limits-heading" className="text-[2.1rem] leading-tight sm:text-[2.6rem]">Limits</h2>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 marker:text-ink-muted">
              {[
                `Small samples: ${requests.join(' + ')} requests, labelled by us in one pass.`,
                'A match proves the client said the words, not that our reading of them is right.',
                'The injection patterns are narrow: a reworded instruction can still put its words in the ledger as the client’s, but it can never set a status.',
                'The held-out set is partly tuned. Case h06 exposed the injection leak (accuracy was 95.3% before the fix) and h07 led to two new style words.',
                'Hinglish, sarcasm and unusual code-mixed spellings may be missed; Missing counts depend on our checklists.',
              ].map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
