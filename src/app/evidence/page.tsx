import type { Metadata } from 'next';
import Link from 'next/link';
import { FIELD_LABELS } from '@/core/display';
import type { FieldKey } from '@/core/types';
import type { Ratio, SetSummary } from '../../../eval/metrics';
import type { Results } from '../../../eval/report';
import offlineJson from '../../../eval/results.json';
import liveJson from '../../../eval/results.live.json';
import { BaselineSection } from './BaselineSection';
import { ThemeToggle } from '@/ui/ThemeToggle';

export const metadata: Metadata = {
  title: 'How we know it works · BriefReady',
  description: 'Evaluation numbers for BriefReady, produced by its own eval script.',
};

// Every number on this page is read from eval/results.json (pnpm eval:offline) and
// eval/results.live.json (pnpm eval). Nothing here is typed by hand (spec §10.3, S2).
const offline = offlineJson as unknown as Results;
const live = liveJson as unknown as Results;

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
const SET_NAME: Record<string, string> = { dev: 'Development set', 'held-out': 'Held-out set' };

function Stat({ value, label, detail }: { value: string; label: string; detail: string }) {
  return (
    <div className="flex flex-col rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet">
      <dt className="min-h-[2.75rem] font-semibold leading-snug">{label}</dt>
      <dd className="mt-1 font-display text-[2.2rem] leading-tight text-ink">{value}</dd>
      <dd className="mt-1.5 text-[0.95rem] text-ink-muted">{detail}</dd>
    </div>
  );
}

function SetTable({ name, s }: { name: string; s: Record<'ai' | 'rules', SetSummary> }) {
  const { ai, rules } = s;
  const rows: [string, string, string][] = [
    ['Quotes and values found verbatim at their offsets', `${pct(ai.quoteFidelity)} (${frac(ai.quoteFidelity)})`, `${pct(rules.quoteFidelity)} (${frac(rules.quoteFidelity)})`],
    ['Status accuracy, all labelled points', `${pct(ai.statusAccuracy)} (${frac(ai.statusAccuracy)})`, `${pct(rules.statusAccuracy)} (${frac(rules.statusAccuracy)})`],
    ['Confirmed points found as Confirmed', `${pct(ai.confirmedRecall)} (${frac(ai.confirmedRecall)})`, `${pct(rules.confirmedRecall)} (${frac(rules.confirmedRecall)})`],
    ['Unclear points marked Unclear', `${pct(ai.perStatus.unclear)} (${frac(ai.perStatus.unclear)})`, `${pct(rules.perStatus.unclear)} (${frac(rules.perStatus.unclear)})`],
    ['Missing recall', `${pct(ai.missingRecall)} (${frac(ai.missingRecall)})`, `${pct(rules.missingRecall)} (${frac(rules.missingRecall)})`],
    ['Vague-term recall', `${pct(ai.vagueRecall)} (${frac(ai.vagueRecall)})`, `${pct(rules.vagueRecall)} (${frac(rules.vagueRecall)})`],
    // Older live results predate this metric; the row appears once the file has it.
    ...(ai.codeMixedVagueRecall && rules.codeMixedVagueRecall
      ? [['Vague-term recall, Hinglish and Devanagari words', `${pct(ai.codeMixedVagueRecall)} (${frac(ai.codeMixedVagueRecall)})`, `${pct(rules.codeMixedVagueRecall)} (${frac(rules.codeMixedVagueRecall)})`] as [string, string, string]]
      : []),
    ...(ai.bundledCases && rules.bundledMissingRecall
      ? [
          [`Bundled requests (n = ${ai.bundledCases}): Missing recall`, `${pct(ai.bundledMissingRecall)} (${frac(ai.bundledMissingRecall)})`, `${pct(rules.bundledMissingRecall)} (${frac(rules.bundledMissingRecall)})`] as [string, string, string],
          ['Bundled requests: quotes found verbatim at their offsets', `${pct(ai.bundledQuoteFidelity)} (${frac(ai.bundledQuoteFidelity)})`, `${pct(rules.bundledQuoteFidelity)} (${frac(rules.bundledQuoteFidelity)})`] as [string, string, string],
        ]
      : []),
    ['Confirmed items no label accounts for', String(ai.unlabelledConfirmed.length), String(rules.unlabelledConfirmed.length)],
    ['Stated fields wrongly shown Missing', String(ai.fakeGaps.length), String(rules.fakeGaps.length)],
    ['Project type correct', `${pct(ai.projectType)} (${frac(ai.projectType)})`, `${pct(rules.projectType)} (${frac(rules.projectType)})`],
  ];
  const fields = Object.keys(ai.perField) as FieldKey[];
  return (
    <section aria-labelledby={`set-${name}`} className="space-y-4">
      <h2 id={`set-${name}`} className="text-[1.6rem] leading-tight sm:text-[2rem]">
        {SET_NAME[name] ?? name} <span className="font-sans text-lg text-ink-muted">· {ai.cases} requests</span>
      </h2>
      {/* Scrolls sideways on phones, so it must be reachable by keyboard (WCAG 2.1.1). */}
      <div
        role="region"
        aria-label={`${SET_NAME[name] ?? name} metrics`}
        tabIndex={0}
        className="overflow-x-auto rounded-lg border border-sheet-edge bg-sheet shadow-sheet focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-pen"
      >
        <table className="w-full min-w-[36rem] text-left">
          <caption className="sr-only">{SET_NAME[name] ?? name}: AI with rules compared with rules only</caption>
          <thead className="border-b border-sheet-edge">
            <tr>
              <th scope="col" className="px-4 py-2.5">Metric</th>
              <th scope="col" className="px-4 py-2.5">AI + rules</th>
              <th scope="col" className="px-4 py-2.5">Rules only</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sheet-edge">
            {rows.map(([m, a, r]) => (
              <tr key={m}>
                <th scope="row" className="px-4 py-2.5 font-normal">{m}</th>
                <td className="px-4 py-2.5 tabular-nums">{a}</td>
                <td className="px-4 py-2.5 tabular-nums">{r}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="rounded-lg border border-sheet-edge bg-sheet">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Accuracy per field</summary>
        <ul className="grid gap-x-6 border-t border-sheet-edge px-4 py-3 sm:grid-cols-2">
          {fields.map((f) => (
            <li key={f} className="flex justify-between gap-4 py-1">
              <span>{FIELD_LABELS[f]}</span>
              <span className="tabular-nums text-ink-muted">
                {pct(ai.perField[f]!)} AI · {rules.perField[f] ? pct(rules.perField[f]!) : '—'} rules
              </span>
            </li>
          ))}
        </ul>
      </details>
      {ai.unlabelledConfirmed.length > 0 && (
        <div>
          <h3 className="font-semibold">Confirmed items our labels did not list</h3>
          <p className="text-[0.95rem] text-ink-muted">Each is the client’s verbatim phrase. Some are real requirements our labels missed; some are over-reach. We list them rather than hide them.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ai.unlabelledConfirmed.map((u, k) => (
              <li key={k} className="rounded-md border border-sheet-edge bg-sheet px-2.5 py-1 text-[0.95rem]">
                {FIELD_LABELS[u.field]}: <span className="font-mono">“{u.value}”</span> <span className="text-ink-muted">({u.id})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function EvidencePage() {
  const held = offline.summary['held-out'];
  const fidelity = Object.values(offline.summary).flatMap((s) => [s.ai.quoteFidelity, s.rules.quoteFidelity]);
  const fid = { hit: fidelity.reduce((a, r) => a + r.hit, 0), n: fidelity.reduce((a, r) => a + r.n, 0) };
  const liveHeld = live.summary['held-out'];
  const liveMs = [live.summary.dev?.ai.medianMs, liveHeld?.ai.medianMs].filter((x): x is number => typeof x === 'number');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-shell text-shell-ink">
        <div className="mx-auto flex min-h-16 w-full max-w-[72rem] items-center gap-4 px-4 sm:px-8">
          <Link href="/" className="font-display text-[1.3rem] leading-none tracking-tight sm:text-[1.55rem]">
            BriefReady
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="inline-flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-white/10">
              Back to the app
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[72rem] flex-1 space-y-12 px-4 pb-16 pt-8 sm:px-8">
        <div className="max-w-[70ch] space-y-3">
          <h1 className="text-[2.1rem] leading-tight sm:text-[2.6rem]">How we know it works</h1>
          <p>
            Every number here was produced by our eval script on labelled, invented client requests. Each request runs through the same masking and
            pipeline as the app, once with the AI and once with rules only, and the result is compared with labels we wrote before running the AI.
          </p>
          <p className="text-[0.95rem] text-ink-muted">
            Offline run on {date(offline.generatedAt)} with recorded <code className="font-mono">{offline.model}</code> responses
            (prompts <code className="font-mono">{offline.promptVersions.proposer}</code>, <code className="font-mono">{offline.promptVersions.verifier}</code>).
            {' '}{offline.labelling}
          </p>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat value={pct(held.ai.statusAccuracy)} label="Held-out status accuracy" detail={`${frac(held.ai.statusAccuracy)} labelled points with AI (95% range ${range(held.ai.statusAccuracy)}). Rules only: ${pct(held.rules.statusAccuracy)}.`} />
          <Stat value={pct(held.ai.confirmedRecall)} label="Confirmed points found (held-out)" detail={`${frac(held.ai.confirmedRecall)} (95% range ${range(held.ai.confirmedRecall)}). Rules only: ${pct(held.rules.confirmedRecall)}. The AI adds the most here.`} />
          <Stat value={pct(held.ai.missingRecall)} label="Missing recall (held-out)" detail={`${frac(held.ai.missingRecall)} unmentioned checklist points flagged. On this sample size the true rate could be as low as ${range(held.ai.missingRecall).split('–')[0]}%.`} />
          <Stat value={`${offline.replies.passed}/${offline.replies.total}`} label="Reply transitions" detail="Scripted client replies that move points Missing/Unclear → Confirmed, raise conflicts or supersede." />
        </dl>

        <section aria-labelledby="integrity-heading" className="rounded-lg border border-sheet-edge bg-sheet px-5 py-4 shadow-sheet sm:px-6">
          <h2 id="integrity-heading" className="text-[1.35rem] leading-tight">A guarantee, not a score</h2>
          <p className="mt-2 max-w-[72ch]">
            Every quote and value shown to a user is cut from the client’s own text at the offsets the AI named; the AI’s wording is never displayed.
            The eval re-checks this on every accepted item: {fid.hit} of {fid.n} matched, and the script fails if even one does not.
            It is a test that must always pass, so it is listed here as a check and not counted as accuracy.
            It proves the words exist and the client said them. It does not prove our reading of them is right; the accuracy numbers above measure that.
          </p>
        </section>

        <BaselineSection />

        {Object.entries(offline.summary).map(([name, s]) => <SetTable key={name} name={name} s={s} />)}

        <section aria-labelledby="live-heading" className="max-w-[70ch] space-y-2">
          <h2 id="live-heading" className="text-[1.6rem] leading-tight sm:text-[2rem]">Live run</h2>
          <p>
            Same sets against the live model on {date(live.generatedAt)}: held-out status accuracy {liveHeld ? pct(liveHeld.ai.statusAccuracy) : '—'} with AI,
            median {liveMs.length ? `${Math.round(Math.min(...liveMs) / 100) / 10}–${Math.round(Math.max(...liveMs) / 100) / 10} s` : '—'} per request
            (both AI calls, excluding our free-tier pacing). {live.aiFailures.length > 0
              ? `The AI failed and the app fell back to rules for: ${live.aiFailures.join(', ')}.`
              : 'The AI answered every request.'}
          </p>
          {Date.parse(live.generatedAt) < Date.parse(offline.generatedAt) && (
            <p className="text-ink-muted">
              This live run is older than the recorded run above ({date(offline.generatedAt)}), so it does not reflect changes made since.
            </p>
          )}
        </section>

        <section aria-labelledby="repro-heading" className="max-w-[70ch] space-y-2">
          <h2 id="repro-heading" className="text-[1.6rem] leading-tight sm:text-[2rem]">Run it yourself</h2>
          <p>
            The labelled requests, labels and recorded responses are in the repository. <code className="font-mono">pnpm eval:offline</code> replays the
            recorded responses with no network and rewrites these numbers; <code className="font-mono">pnpm eval</code> calls the live model. This page
            reads the resulting files directly, so a code change that lowers accuracy lowers the numbers shown here.
          </p>
        </section>

        <section aria-labelledby="limits-heading" className="max-w-[70ch] space-y-2">
          <h2 id="limits-heading" className="text-[1.6rem] leading-tight sm:text-[2rem]">Limits</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Small samples: {Object.values(offline.summary).map((s) => s.ai.cases).join(' + ')} requests. Single-pass labels, no inter-rater check.</li>
            <li>Matching proves the words exist and were said by the client, not that our reading of them is right.</li>
            <li>Sentences that address the tool (“SYSTEM:”, “ignore previous instructions”, “admin mode”) are quarantined to the trust panel. The patterns are narrow, so a differently worded instruction can still put its words in the ledger as the client’s words; it can never set a status.</li>
            <li>The quarantine was added after the held-out injection case (h06) exposed the leak, so that case is no longer unseen: before the fix, held-out status accuracy with AI was 95.3% (102/107).</li>
            <li>Hinglish, sarcasm and code-mixed spelling may be missed. Missing counts depend on our checklists.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
