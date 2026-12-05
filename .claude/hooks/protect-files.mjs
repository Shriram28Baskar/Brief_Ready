// PreToolUse (Edit|Write|MultiEdit): block edits to .env files (except .env.example) and recorded AI fixtures.
// Paths are normalised before matching: Windows is case-insensitive, and ".." segments,
// NTFS stream suffixes (":$DATA") and trailing dots/spaces must not slip past the rules.
import { relative, resolve, sep } from 'node:path';
import { emit, projectDir, readStdinJson } from './lib.mjs';

const input = await readStdinJson();
const rawPath = String(input?.tool_input?.file_path ?? '');
if (!rawPath) process.exit(0);

const root = projectDir(input);
const rel = relative(root, resolve(root, rawPath))
  .split(sep)
  .join('/')
  .split('/')
  .map((part) => part.replace(/:.*$/, '').replace(/[. ]+$/, (m) => (part === m ? m : '')))
  .join('/')
  .toLowerCase();
const base = rel.split('/').pop() ?? '';

let reason = null;
if (/^\.env(\..*)?$/.test(base) && base !== '.env.example') {
  reason = `Blocked: ${base} may hold secrets. Edit .env.example instead, or ask the user to change it themselves.`;
} else if (/(^|\/)fixtures\/ai\/.*\.json$/.test(rel)) {
  reason = 'Blocked: fixtures/ai/*.json are written only by the AI_MODE=record script, never by hand.';
}

if (reason) {
  emit({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } });
}
process.exit(0);
