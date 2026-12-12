/**
 * Inter-rater agreement on the held-out set.
 *
 *   pnpm eval:agreement -- --template   # writes eval/second-labels/sheet.json: the held-out requests with
 *                                       # blank labels, WITHOUT the first labeller's answers
 *   pnpm eval:agreement                 # reads eval/second-labels/filled.json (the sheet, filled in by a
 *                                       # second person) and writes eval/agreement.json
 *
 * See eval/second-labels/README.md for the instructions the second labeller follows.
 *
 * Benchmark (Round 3, Round 2 PDF §12 improvement 3): 60 requests (dev + held-out + eval/pool),
 * labelled independently by two people; the authors' labels are not used.
 *   pnpm eval:agreement -- --template --set benchmark --labeller <name>
 *        # writes eval/second-labels/benchmark-<name>.json, blank
 *   pnpm eval:agreement -- --pair <sheetA.json> <sheetB.json>
 *        # both must be complete; writes eval/agreement.benchmark.json (kappa, n, target 0.85)
 *
 * Prints ids, counts and categories; never request text.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { agreement, CATEGORIES, collapseLabel, FIELDS, KAPPA_TARGET, readSheet, type Collapsed } from './agreement-metrics';
import { readLabels } from './cases';

const DIR = join(process.cwd(), 'eval', 'second-labels');
const SHEET = join(DIR, 'sheet.json');
const FILLED = join(DIR, 'filled.json');
const held = readLabels('held-out');

type SheetRequest = { id: string; text: string; chat?: boolean; clientSpeaker?: string | null };
function benchmarkRequests(): SheetRequest[] {
  const poolDir = join(process.cwd(), 'eval', 'pool');
  const pool = readdirSync(poolDir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(join(poolDir, f), 'utf8')) as SheetRequest);
  return [...readLabels('dev'), ...held, ...pool].map((r) => ({ id: r.id, text: r.text, ...(r.chat ? { chat: true, clientSpeaker: r.clientSpeaker ?? null } : {}) }));
}
const arg = (name: string) => {
  const k = process.argv.indexOf(name);
  return k >= 0 ? process.argv[k + 1] : undefined;
};

if (process.argv.includes('--template') && arg('--set') === 'benchmark') {
  const name = (arg('--labeller') ?? '').trim();
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,30}$/u.test(name)) {
    console.error('agreement: give --labeller <name> (letters, digits, - or _).');
    process.exit(1);
  }
  mkdirSync(DIR, { recursive: true });
  const file = join(DIR, `benchmark-${name}.json`);
  if (existsSync(file)) {
    console.error(`agreement: ${file} already exists; not overwriting someone's work.`);
    process.exit(1);
  }
  const reqs = benchmarkRequests();
  writeFileSync(file, `${JSON.stringify({
    instructions: 'Read eval/second-labels/README.md first. Work alone. For every request and field choose: confirmed, unclear, missing, not_wanted. Do not open eval/dev, eval/held-out or anyone else\'s sheet.',
    labeller: name,
    categories: CATEGORIES,
    requests: reqs.map((r) => ({ ...r, labels: Object.fromEntries(FIELDS.map((f) => [f, ''])) })),
  }, null, 2)}\n`, 'utf8');
  console.log(`wrote ${file} (${reqs.length} requests x ${FIELDS.length} fields, blank)`);
  process.exit(0);
}

const pairArgs = arg('--pair') ? [arg('--pair')!, process.argv[process.argv.indexOf('--pair') + 2]] : null;
if (pairArgs) {
  const ids = benchmarkRequests().map((r) => r.id);
  const sheets = pairArgs.map((f) => {
    if (!f || !existsSync(f)) {
      console.error(`agreement: no sheet at ${f ?? '(missing path)'}`);
      process.exit(1);
    }
    const r = readSheet(JSON.parse(readFileSync(f, 'utf8')), ids);
    if (!r.ok) {
      console.error(`agreement: ${f} is not complete; no number is reported:`);
      for (const p of r.problems.slice(0, 20)) console.error(`  ${p}`);
      if (r.problems.length > 20) console.error(`  …and ${r.problems.length - 20} more`);
      process.exit(1);
    }
    return r;
  });
  const [a, b] = sheets as [Extract<ReturnType<typeof readSheet>, { ok: true }>, Extract<ReturnType<typeof readSheet>, { ok: true }>];
  if (a.labeller.toLowerCase() === b.labeller.toLowerCase()) {
    console.error('agreement: both sheets name the same labeller; agreement needs two people.');
    process.exit(1);
  }
  const result = agreement(a.labels, b.labels);
  const out = {
    generatedAt: new Date().toISOString(),
    labellers: [a.labeller, b.labeller],
    method: "Two people each labelled all benchmark requests alone, one category per field (confirmed / unclear / missing / not_wanted). Cohen's kappa over all request-field pairs.",
    target: KAPPA_TARGET,
    meetsTarget: result.kappa !== null && result.kappa >= KAPPA_TARGET,
    ...result,
  };
  writeFileSync('eval/agreement.benchmark.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(`${result.cases} requests, ${result.fields} field decisions: ${result.agreed} agree (${result.percent}%), Cohen's kappa ${result.kappa ?? 'undefined'} (target ${KAPPA_TARGET})`);
  console.log('wrote eval/agreement.benchmark.json');
  process.exit(0);
}

if (process.argv.includes('--template')) {
  mkdirSync(DIR, { recursive: true });
  const sheet = {
    instructions: 'Read eval/second-labels/README.md first. For every request and every field, set the category to one of: confirmed, unclear, missing, not_wanted. Do not look at eval/held-out/*.json.',
    categories: CATEGORIES,
    requests: held.map((l) => ({
      id: l.id,
      text: l.text,
      ...(l.chat ? { chat: true, clientSpeaker: l.clientSpeaker ?? null } : {}),
      labels: Object.fromEntries(FIELDS.map((f) => [f, ''])),
    })),
  };
  writeFileSync(SHEET, `${JSON.stringify(sheet, null, 2)}\n`, 'utf8');
  console.log(`wrote ${SHEET} (${held.length} requests x ${FIELDS.length} fields, blank)`);
  process.exit(0);
}

if (!existsSync(FILLED)) {
  console.log('agreement: no second labels yet.');
  console.log('  1. pnpm eval:agreement -- --template   (creates eval/second-labels/sheet.json)');
  console.log('  2. A second person fills it in and saves it as eval/second-labels/filled.json');
  console.log('  3. pnpm eval:agreement');
  process.exit(0);
}

const Filled = z.object({
  labeller: z.string().optional(),
  requests: z.array(z.object({ id: z.string(), labels: z.record(z.string(), z.string()) })),
});
const parsed = Filled.safeParse(JSON.parse(readFileSync(FILLED, 'utf8')));
if (!parsed.success) {
  console.error('agreement: filled.json is not in the sheet format:', parsed.error.issues[0]?.message);
  process.exit(1);
}

const second: Record<string, Collapsed> = {};
const problems: string[] = [];
for (const r of parsed.data.requests) {
  if (!held.some((l) => l.id === r.id)) { problems.push(`${r.id}: not a held-out request`); continue; }
  const c = {} as Collapsed;
  for (const f of FIELDS) {
    const v = r.labels[f];
    if (!(CATEGORIES as readonly string[]).includes(v)) problems.push(`${r.id}.${f}: "${v}" is not one of ${CATEGORIES.join(', ')}`);
    else c[f] = v as Collapsed[typeof f];
  }
  second[r.id] = c;
}
const missingIds = held.map((l) => l.id).filter((id) => !(id in second));
if (problems.length || missingIds.length) {
  for (const p of problems.slice(0, 20)) console.error(p);
  if (missingIds.length) console.error(`not labelled: ${missingIds.join(', ')}`);
  console.error('agreement: fix the sheet and run again. Nothing written.');
  process.exit(1);
}

const first = Object.fromEntries(held.map((l) => [l.id, collapseLabel(l)]));
const result = agreement(first, second);
const out = {
  generatedAt: new Date().toISOString(),
  labeller: parsed.data.labeller ?? null,
  method: 'Each held-out request reduced to one category per field (confirmed / unclear / missing / not_wanted) by both labellers. Cohen\'s kappa over all request-field pairs.',
  ...result,
};
writeFileSync('eval/agreement.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
console.log(`${result.cases} requests, ${result.fields} field decisions: ${result.agreed} agree (${result.percent}%), Cohen's kappa ${result.kappa ?? 'undefined'}`);
for (const d of result.disagreements) console.log(`  ${d.id} ${d.field}: first ${d.first}, second ${d.second}`);
console.log('wrote eval/agreement.json');
