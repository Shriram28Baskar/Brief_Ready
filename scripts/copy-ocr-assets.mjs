/**
 * Copies the on-device OCR files into public/ocr so screenshots are read in the browser with no
 * third-party CDN (Round 3 improvement 1). Runs before `dev` and `build`; public/ocr is gitignored.
 * Uses the tesseract.js-core version tesseract.js itself resolves, and the "best_int" language data.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const tesseractDir = dirname(require.resolve('tesseract.js/package.json'));
const coreDir = dirname(createRequire(join(tesseractDir, 'package.json')).resolve('tesseract.js-core/package.json'));
const out = join(process.cwd(), 'public', 'ocr');

const files = [
  [join(tesseractDir, 'dist', 'worker.min.js'), join(out, 'worker.min.js')],
  // Every build the worker may pick (plain, SIMD, relaxed SIMD; with and without legacy), as the docs ask.
  ...readdirSync(coreDir).filter((f) => f.endsWith('.wasm.js')).map((f) => [join(coreDir, f), join(out, 'core', f)]),
  ...['eng', 'hin'].map((l) => [
    join(dirname(require.resolve(`@tesseract.js-data/${l}/package.json`)), '4.0.0_best_int', `${l}.traineddata.gz`),
    join(out, 'lang', `${l}.traineddata.gz`),
  ]),
];

for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`copy-ocr-assets: missing ${from}`);
  if (existsSync(to) && statSync(to).size === statSync(from).size && statSync(to).mtimeMs >= statSync(from).mtimeMs) continue;
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
console.log(`copy-ocr-assets: ${files.length} files in public/ocr`);
