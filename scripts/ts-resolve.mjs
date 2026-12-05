// Lets plain Node (built-in TypeScript type stripping) run scripts that import src/ the way
// Next and Vitest do: the "@/" alias and extensionless relative imports. No extra dependency.
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = new URL('../src/', import.meta.url);
const CANDIDATES = ['', '.ts', '.tsx', '/index.ts'];

function tryFile(url) {
  for (const ext of CANDIDATES) {
    const path = fileURLToPath(url) + ext;
    if (existsSync(path) && statSync(path).isFile()) return pathToFileURL(path).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, next) {
    let target = null;
    if (specifier.startsWith('@/')) target = new URL(specifier.slice(2), SRC);
    else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
      target = new URL(specifier, context.parentURL);
    }
    const found = target && tryFile(target);
    return found ? next(found, context) : next(specifier, context);
  },
});
