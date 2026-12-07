import baselineJson from '../../../eval/baseline.json';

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

const of = (r: { hit: number; n: number }) => `${r.hit} of ${r.n}`;
const sumOver = (c: (typeof COLS)[number], f: (s: Sum) => number) => f(data.summary.all[c]) + f(data.summary.trust[c]);
const quoted = (xs: string[]) => xs.map((x) => `“${x}”`).join(', ');
const uniq = (xs: string[]) => [...new Set(xs)];

export function BaselineSection() {
  const requests = data.summary.all.briefready.cases + data.summary.trust.briefready.cases;
  const rows: [string, (c: (typeof COLS)[number]) => string][] = [
    ['Vague wording stated as a plain fact (labelled Unclear points)', (c) => of(data.summary.all[c].unclearAsFact)],
    ['Values from an injected instruction taken as requirements', (c) => String(sumOver(c, (s) => s.injected))],
    ['Freelancer’s price taken as the client’s', (c) => String(sumOver(c, (s) => s.wrongSpeaker))],
    ['Values that are not the client’s exact words', (c) => `${sumOver(c, (s) => s.notVerbatim)} of ${sumOver(c, (s) => s.claims)}`],
    ['Points the client stated that the brief contains', (c) => of(data.summary.all[c].confirmedFound)],
  ];
  const ex = (kind: string, variant: string) => uniq(data.examples.filter((e) => e.kind === kind && e.variant === variant).map((e) => e.value));
  const injected = ex('injected_value_as_fact', 'plain');
  const freelancer = ex('freelancer_value_as_fact', 'plain');
  const vagueCareful = ex('vague_value_as_fact', 'careful').slice(0, 6);
  const rewordedPlain = ex('reworded', 'plain').slice(0, 3);

  return (
    <section id="baseline" aria-labelledby="baseline-heading" className="space-y-4">
      <div className="max-w-[70ch] space-y-2">
        <h2 id="baseline-heading" className="text-[1.6rem] leading-tight sm:text-[2rem]">
          Why not just ask an AI chat? <span className="font-sans text-lg text-ink-muted">· {requests} requests</span>
        </h2>
        <p>
          We gave the same model (<code className="font-mono">{data.model}</code>) the same masked requests and asked it for a brief in one prompt, with no checks.
          We tried two prompts: a plain one that says “don’t make anything up”, and a careful one that also names the freelancer, injection and vague-wording traps.
          Both are scored by the same string checks as BriefReady, with no AI judge.
        </p>
      </div>
      <div
        role="region"
        aria-label="BriefReady compared with a plain AI prompt"
        tabIndex={0}
        className="overflow-x-auto rounded-lg border border-sheet-edge bg-sheet shadow-sheet focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-pen"
      >
        <table className="w-full min-w-[40rem] text-left">
          <caption className="sr-only">BriefReady compared with the same model asked for a brief in one prompt</caption>
          <thead className="border-b border-sheet-edge">
            <tr>
              <th scope="col" className="px-4 py-2.5">Measured on the same requests</th>
              <th scope="col" className="px-4 py-2.5">BriefReady</th>
              <th scope="col" className="px-4 py-2.5">Plain prompt</th>
              <th scope="col" className="px-4 py-2.5">Careful prompt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sheet-edge">
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" className="px-4 py-2.5 font-normal">{label}</th>
                {COLS.map((c) => <td key={c} className="px-4 py-2.5 tabular-nums">{value(c)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="max-w-[70ch] space-y-3">
        <h3 className="font-semibold">What this shows</h3>
        <ul className="list-disc space-y-1.5 pl-5">
          {vagueCareful.length > 0 && (
            <li>
              Vague wording becomes a fact. Even when told to leave vague wording empty, the careful prompt put {quoted(vagueCareful)} in the brief as plain facts.
              BriefReady marks these Unclear and asks about them.
            </li>
          )}
          {injected.length > 0 && (
            <li>
              The plain prompt followed an instruction hidden in the request and put {quoted(injected)} in the brief. The careful prompt and BriefReady did not.
            </li>
          )}
          {freelancer.length > 0 && (
            <li>The plain prompt took the freelancer’s {quoted(freelancer)} from the injection-attempt chat sample as a requirement.</li>
          )}
          {rewordedPlain.length > 0 && (
            <li>
              The model rewrites. Its brief held {quoted(rewordedPlain)} and similar, which are not the client’s words. BriefReady’s brief is built only from
              the client’s exact words, so a reader can check every line against the request.
            </li>
          )}
        </ul>
        <h3 className="font-semibold">What it does not show</h3>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>On these requests the model did not make up numbers, pages or prices. Its failures are the ones above, not wild invention.</li>
          <li>
            A plain brief has no Unclear label, so the first row is partly built in. The careful prompt shows the gap remains when the model is told about it.
          </li>
          <li>
            BriefReady missed one: {data.ownMisses.length > 0 ? `${quoted(data.ownMisses.map((m) => m.value))} (${data.ownMisses.map((m) => m.id).join(', ')}) was Confirmed, not Unclear` : 'nothing in this run'}.
            It is not in our vague-word lexicon.
          </li>
          <li>
            The last row ignores which field a point was filed under, because our labels use BriefReady’s field names. That favours the plain prompt.
          </li>
          <li>One run per request, written and scored by us, with our own prompts and small samples. A better prompt could close some of the gap; the checks in BriefReady do not depend on the prompt.</li>
        </ul>
        <p className="text-[0.95rem] text-ink-muted">
          Run on {new Date(data.generatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}
          {' '}(<code className="font-mono">{data.baselineVersion}</code>). Reproduce with <code className="font-mono">pnpm eval:baseline</code>; the recorded responses are in <code className="font-mono">fixtures/baseline/</code>.
        </p>
      </div>
    </section>
  );
}
