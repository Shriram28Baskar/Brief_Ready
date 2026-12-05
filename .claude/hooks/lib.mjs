// Shared helpers for project hooks (see docs/TOOLING.md §6).
import { spawnSync } from 'node:child_process';

export async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (err) {
    process.stderr.write(`hook: could not parse stdin JSON: ${err.message}\n`);
    process.exit(1); // non-blocking error, surfaced as "hook failed"
  }
}

/** Run a command in the project dir; returns { ok, output }. */
export function run(cmd, cwd) {
  const res = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (res.error) return { ok: false, output: String(res.error) };
  return { ok: res.status === 0, output: `${res.stdout ?? ''}${res.stderr ?? ''}` };
}

export function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
}

export function projectDir(input) {
  return process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
}
