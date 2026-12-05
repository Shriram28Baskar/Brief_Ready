// PostToolUse (Edit|Write): after a .ts/.tsx edit, run tsc and feed the first ~20 error lines back to Claude.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { emit, projectDir, readStdinJson, run } from './lib.mjs';

const input = await readStdinJson();
const filePath = String(input?.tool_input?.file_path ?? '');
if (!/\.(ts|tsx|mts)$/.test(filePath)) process.exit(0);

const cwd = projectDir(input);
// Next's global route types (LayoutProps etc.) live in .next/types; generate them once if absent.
if (!existsSync(join(cwd, '.next', 'types'))) run('pnpm -s exec next typegen', cwd);

const { ok, output } = run('pnpm -s exec tsc --noEmit --pretty false', cwd);
if (!ok) {
  const lines = output.split(/\r?\n/).filter(Boolean);
  const head = lines.slice(0, 20).join('\n');
  const more = lines.length > 20 ? `\n… and ${lines.length - 20} more lines` : '';
  emit({ decision: 'block', reason: `Type errors after editing ${filePath}:\n${head}${more}` });
}
process.exit(0);
