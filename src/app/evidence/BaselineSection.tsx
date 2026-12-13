import baselineJson from '../../../eval/baseline.json';
import { ChevronIcon } from '@/ui/marks';

// Every number here is read from eval/baseline.json (pnpm eval:baseline). Nothing is typed by hand.
interface Sum {
  cases: number; claims: number; notVerbatim: number; wrongSpeaker: number; injected: number;
  unclearAsFact: { hit: number; n: number }; confirmedFound: { hit: number; n: number };
}
interface Example { id: string; variant: string; kind: string; value: string }
interface Baseline {
  generatedAt: string; model: string; baselineVersion: string; method: string;
  summary: Record<'all' | 'trust', Record<'briefready' | 'plain' | 'careful', Sum>>;
  examples: Example[];
  ownMisses: { id: string; value: string }[];
}
const data = baselineJson as unknown as Baseline;
const COLS = ['briefready', 'plain', 'careful'] as const;
const COL_NAME = { briefready: ['BriefReady', ''], plain: ['Plain', ' prompt'], careful: ['Careful', ' prompt'] } as const;

const of = (r: { hit: number; n: number }) => `${r.hit} of ${r.n}`;
const sumOver = (c: (typeof COLS)[number], f: (s: Sum) => number) => f(data.summary.all[c]) + f(data.summary.trust[c]);
const quoted = (xs: string[]) => xs.map((x) => `“${x}”`).join(', ');
// Case-insensitive, so “modern” and “Modern” count once.
const uniq = (xs: string[]) => xs.filter((x, i) => xs.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function BaselineSection() {
  const requests = data.summary.all.briefready.cases + data.summary.trust.briefready.cases;
  const rows: [string, (c: (typeof COLS)[number]) => string][] = [
    ['Vague wording stated as a plain fact', (c) => of(data.summary.all[c].unclearAsFact)],
    ['Injected instructions taken as requirements', (c) => String(sumOver(c, (s) => s.injected))],
    ['Freelancer’s price taken as the client’s', (c) => String(sumOver(c, (s) => s.wrongSpeaker))],
    ['Values that are not the client’s exact words', (c) => `${sumOver(c, (s) => s.notVerbatim)} of ${sumOver(c, (s) => s.claims)}`],
    ['Points the client stated that the brief contains', (c) => of(data.summary.all[c].confirmedFound)],
  ];
  const ex = (kind: string, variant: string) => uniq(data.examples.filter((e) => e.kind === kind && e.variant === variant).map((e) => e.value));
  const injected = ex('injected_value_as_fact', 'plain');
  const freelancer = ex('freelancer_value_as_fact', 'plain');
  const vagueCareful = ex('vague_value_as_fact', 'careful').slice(0, 4);
  const rewordedPlain = ex('reworded', 'plain').slice(0, 2);
  const cell = 'px-2 py-3 first:pl-3 last:pr-3 sm:px-5 sm:first:pl-5 sm:last:pr-5';

  return (
    <section id="baseline" aria-labelledby="baseline-heading" className="mt-20 scroll-mt-6">
      <div className="max-w-[40rem]">
        <h2 id="baseline-heading" className="text-[2.1rem] leading-tight sm:text-[2.6rem]">Why not just ask an AI chat?</h2>
        <p className="mt-3">
          We gave the same model, <code className="font-mono">{data.model}</code>, the same {requests} masked requests and asked for a brief in one prompt,
          with no checks: once plainly, once with a careful prompt that names the freelancer, injection and vague-wording traps. One set of string checks scores all three; no AI judges.
        </p>
      </div>

      <div
        role="region"
        aria-label="BriefReady compared with a plain AI prompt"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-lg border border-sheet-edge bg-sheet shadow-sheet focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-pen"
      >
        <table className="w-full text-left">
          <caption className="sr-only">BriefReady compared with the same model asked for a brief in one prompt</caption>
          <thead className="border-b border-sheet-edge">
            <tr>
              <th scope="col" className={`${cell} text-[0.95rem] font-semibold text-ink-muted`}>
                <span className="sr-only sm:not-sr-only">On the same {requests} requests</span>
              </th>
              {COLS.map((c) => (
                <th key={c} scope="col" className={`${cell} text-right ${c === 'briefready' ? 'bg-quote-bg font-display text-[1.05rem] font-normal sm:text-[1.25rem]' : 'text-[0.95rem] font-semibold text-ink-muted'}`}>
                  {COL_NAME[c][0]}
                  {COL_NAME[c][1] && <span className="hidden sm:inline">{COL_NAME[c][1]}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-sheet-edge">
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" className={`${cell} text-[0.95rem] font-normal sm:text-base`}>{label}</th>
                {COLS.map((c) => (
                  <td key={c} className={`${cell} whitespace-nowrap text-right text-[0.95rem] tabular-nums sm:text-base ${c === 'briefready' ? 'bg-quote-bg font-semibold' : 'text-ink-muted'}`}>{value(c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <div>
          <h3 className="text-[1.35rem] leading-tight sm:text-[1.5rem]">What this shows</h3>
          <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-ink-muted">
            {vagueCareful.length > 0 && (
              <li>Told to leave vague wording out, the careful prompt still wrote {quoted(vagueCareful)} into the brief as facts. BriefReady marks them Unclear and asks.</li>
            )}
            {injected.length > 0 && <li>The plain prompt obeyed an instruction hidden in the request and added {quoted(injected)}.</li>}
            {freelancer.length > 0 && <li>It also took the freelancer’s {quoted(freelancer)} as a requirement.</li>}
            {rewordedPlain.length > 0 && (
              <li>The model rewrites the client: {quoted(rewordedPlain)}. Every line of BriefReady’s brief can be checked against the request word for word.</li>
            )}
          </ul>
        </div>
        <details className="group self-start rounded-lg border border-sheet-edge bg-sheet">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-4 font-semibold hover:bg-quote-bg sm:px-5 [&::-webkit-details-marker]:hidden">
            <ChevronIcon className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            What it does not show
          </summary>
          <ul className="list-disc space-y-2 border-t border-sheet-edge py-4 pl-9 pr-4 text-[0.95rem] marker:text-ink-muted sm:pr-5">
            <li>On these requests the model did not invent numbers, pages or prices; its failures are the ones above.</li>
            <li>A plain brief has no Unclear label, so the first row partly favours us; the careful prompt shows the gap stays even when the model is warned.</li>
            <li>
              BriefReady missed one:{' '}
              {data.ownMisses.length > 0
                ? `${quoted(data.ownMisses.map((m) => m.value))} (${data.ownMisses.map((m) => m.id).join(', ')}) was Confirmed, not Unclear. The words were not in the vague-word list when this ran; they were added later, and that held-out case is declared as tuned.`
                : 'nothing in this run.'}
            </li>
            <li>The last row ignores which field a point was filed under, because our labels use BriefReady’s field names. That favours the plain prompt.</li>
            <li>One run per request, with our own prompts and labels. A better prompt could close some of the gap; BriefReady’s checks do not depend on the prompt.</li>
          </ul>
        </details>
      </div>
      <p className="mt-6 text-[0.95rem] text-ink-muted">
        Run on {date(data.generatedAt)} (<code className="font-mono">{data.baselineVersion}</code>); recorded responses in <code className="font-mono">fixtures/baseline/</code>.
      </p>
    </section>
  );
}
