// PreToolUse (Edit|Write): block edits to .env files (except .env.example) and recorded AI fixtures.
import { emit, readStdinJson } from './lib.mjs';

const input = await readStdinJson();
const filePath = String(input?.tool_input?.file_path ?? '').replace(/\\/g, '/');
const base = filePath.split('/').pop() ?? '';

let reason = null;
if (/^\.env(\..*)?$/.test(base) && base !== '.env.example') {
  reason = `Blocked: ${base} may hold secrets. Edit .env.example instead, or ask the user to change ${base} themselves.`;
} else if (/(^|\/)fixtures\/ai\/[^/]+\.json$/.test(filePath)) {
  reason = 'Blocked: fixtures/ai/*.json are written only by the AI_MODE=record script, never by hand.';
}

if (reason) {
  emit({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } });
}
process.exit(0);
