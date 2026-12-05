import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// src/core must stay pure TypeScript (CLAUDE.md, spec §5): no React, Next or AI SDK.
const CORE_DIR = join(__dirname, '..', '..', 'src', 'core');
const FORBIDDEN = /^(react|react-dom|next|ai|@ai-sdk)(\/|$)/;
const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : /\.(ts|tsx|mts)$/.test(name) ? [full] : [];
  });
}

export function forbiddenImports(source: string): string[] {
  const found: string[] = [];
  for (const m of source.matchAll(IMPORT_RE)) {
    const spec = m[1] ?? m[2] ?? m[3] ?? m[4];
    if (spec && FORBIDDEN.test(spec)) found.push(spec);
  }
  return found;
}

describe('src/core import boundary', () => {
  it('detects forbidden imports (self-check)', () => {
    expect(forbiddenImports(`import { z } from 'zod';`)).toEqual([]);
    expect(forbiddenImports(`import React from 'react';`)).toEqual(['react']);
    expect(forbiddenImports(`import { generateText } from "ai";`)).toEqual(['ai']);
    expect(forbiddenImports(`export { google } from '@ai-sdk/google';`)).toEqual(['@ai-sdk/google']);
    expect(forbiddenImports(`const x = await import('next/server');`)).toEqual(['next/server']);
    expect(forbiddenImports(`import 'react-dom';`)).toEqual(['react-dom']);
    expect(forbiddenImports(`import { a } from './aim';`)).toEqual([]);
  });

  it('src/core has files and none import react, next, ai or @ai-sdk', () => {
    const files = listFiles(CORE_DIR);
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((f) =>
      forbiddenImports(readFileSync(f, 'utf8')).map((spec) => `${relative(CORE_DIR, f)} → ${spec}`),
    );
    expect(offenders).toEqual([]);
  });
});
