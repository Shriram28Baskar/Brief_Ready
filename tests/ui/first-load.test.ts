import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (f: string) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8');
/** Static (value) imports only; `import type` is erased at build time. */
const staticImports = (code: string) => [...code.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gmu)].map((m) => m[1]);

describe('paste screen first load', () => {
  it('does not statically import the rules engine, session parser or Review screen', () => {
    const heavy = ['./run-analysis', './session', './ReviewScreen', '@/core/pipeline', '@/core/schemas', 'zod'];
    for (const file of ['BriefReadyApp.tsx', 'PasteScreen.tsx', 'input-check.ts']) {
      const imports = staticImports(src(file));
      for (const h of heavy) expect(imports, `${file} imports ${h}`).not.toContain(h);
    }
  });
});
