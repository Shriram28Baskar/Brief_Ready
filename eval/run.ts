// Evaluation harness (spec §10.3). Implemented in Phase 7.
// Until then it fails loudly so no one mistakes it for a passing eval.
const offline = process.argv.includes('--offline');
console.error(`eval${offline ? ':offline' : ''}: not implemented yet (Phase 7, spec §10.3). No numbers produced.`);
process.exit(1);
