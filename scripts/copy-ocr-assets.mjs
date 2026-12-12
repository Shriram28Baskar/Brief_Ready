/**
 * Copies the on-device reading files into public/ so screenshots (public/ocr) and voice notes
 * (public/asr, the ONNX runtime) are processed in the browser with no third-party CDN for code
 * (Round 3 improvement 1). Runs before `dev` and `build`; both folders are gitignored. Uses the
 * versions the libraries themselves resolve. The speech model's weights come from Hugging Face on
 * first use (docs/SERVICES.md); audio is never sent anywhere.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const tesseractDir = dirname(require.resolve('tesseract.js/package.json'));
const coreDir = dirname(createRequire(join(tesseractDir, 'package.json')).resolve('tesseract.js-core/package.json'));
const out = join(process.cwd(), 'public', 'ocr');
const asrOut = join(process.cwd(), 'public', 'asr');
// onnxruntime-web is a dependency of @huggingface/transformers; find it through the pnpm store link.
const hfDir = realpathSync(join(process.cwd(), 'node_modules', '@huggingface', 'transformers'));
const ortDir = join(dirname(createRequire(join(hfDir, 'package.json')).resolve('onnxruntime-web')), '..');

const files = [
  [join(tesseractDir, 'dist', 'worker.min.js'), join(out, 'worker.min.js')],
  // Every build the worker may pick (plain, SIMD, relaxed SIMD; with and without legacy), as the docs ask.
  ...readdirSync(coreDir).filter((f) => f.endsWith('.wasm.js')).map((f) => [join(coreDir, f), join(out, 'core', f)]),
  ...['eng', 'hin'].map((l) => [
    join(dirname(require.resolve(`@tesseract.js-data/${l}/package.json`)), '4.0.0_best_int', `${l}.traineddata.gz`),
    join(out, 'lang', `${l}.traineddata.gz`),
  ]),
  // transformers.js picks the asyncify build, or the plain one on Safari < 26 without WebGPU.
  ...['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']
    .map((f) => [join(ortDir, 'dist', f), join(asrOut, f)]),
];

for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`copy-ocr-assets: missing ${from}`);
  if (existsSync(to) && statSync(to).size === statSync(from).size && statSync(to).mtimeMs >= statSync(from).mtimeMs) continue;
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
console.log(`copy-ocr-assets: ${files.length} files in public/ocr and public/asr`);
