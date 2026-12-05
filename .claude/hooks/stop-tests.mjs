// Stop: run unit tests affected by uncommitted changes; block stopping if any fail.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { emit, projectDir, readStdinJson, run } from './lib.mjs';

const input = await readStdinJson();
// Already continuing because of this hook: don't loop.
if (input?.stop_hook_active) process.exit(0);

const cwd = projectDir(input);
// --changed needs git; before `git init` fall back to the full (still fast) unit suite.
const cmd = existsSync(join(cwd, '.git'))
  ? 'pnpm -s exec vitest run --changed --passWithNoTests'
  : 'pnpm -s exec vitest run --passWithNoTests';

const { ok, output } = run(cmd, cwd);
if (!ok) {
  const tail = output.split(/\r?\n/).filter(Boolean).slice(-30).join('\n');
  emit({ decision: 'block', reason: `Unit tests are failing; fix them before finishing:\n${tail}` });
}
process.exit(0);
