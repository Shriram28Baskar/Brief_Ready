/**
 * Inter-rater agreement on the held-out set.
 *
 *   pnpm eval:agreement -- --template   # writes eval/second-labels/sheet.json: the held-out requests with
 *                                       # blank labels, WITHOUT the first labeller's answers
 *   pnpm eval:agreement                 # reads eval/second-labels/filled.json (the sheet, filled in by a
 *                                       # second person) and writes eval/agreement.json
 *
 * See eval/second-labels/README.md for the instructions the second labeller follows.
 * Prints ids, counts and categories; never request text.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { agreement, CATEGORIES, collapseLabel, FIELDS, type Collapsed } from './agreement-metrics';
import { readLabels } from './cases';

const DIR = join(process.cwd(), 'eval', 'second-labels');
const SHEET = join(DIR, 'sheet.json');
const FILLED = join(DIR, 'filled.json');
const held = readLabels('held-out');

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
