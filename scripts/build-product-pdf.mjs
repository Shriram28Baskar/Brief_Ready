// Builds the Round 3 product PDF from its Markdown source, so the repository and the PDF cannot drift.
//   node scripts/build-product-pdf.mjs
// Source: docs/round3/BriefReady-Round3.md (+ docs/round3/pdf-images/, from capture-product-screens.mjs)
// Output: docs/round3/BriefReady-Round3.pdf
// Markdown is rendered by `marked` via npx (run once, not a project dependency); the PDF is printed by
// the project's own Playwright Chromium, with the app's self-hosted fonts.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const DIR = resolve('docs/round3');
const SRC = resolve(DIR, 'BriefReady-Round3.md');
const OUT = resolve(DIR, 'BriefReady-Round3.pdf');
const TMP = resolve(DIR, '.BriefReady-Round3.tmp.html');
const FONTS = pathToFileURL(resolve('public/fonts')).href;

const body = execFileSync('npx', ['-y', 'marked@18.4.1', '--gfm', '-i', SRC], { encoding: 'utf8', shell: true });

const font = (family, file, weight, style = 'normal') =>
  `@font-face{font-family:"${family}";src:url("${FONTS}/${file}") format("woff2");font-weight:${weight};font-style:${style};}`;

const css = `
${font('Tiro Devanagari Hindi', 'tiro-devanagari-hindi-400-latin.woff2', 400)}
${font('Tiro Devanagari Hindi', 'tiro-devanagari-hindi-400-italic-latin.woff2', 400, 'italic')}
${font('Mukta', 'mukta-400-latin.woff2', 400)}
${font('Mukta', 'mukta-600-latin.woff2', 600)}
${font('Mukta', 'mukta-700-latin.woff2', 700)}
${font('Courier Prime', 'courier-prime-400-latin.woff2', 400)}
@page { size: A4; margin: 16mm 15mm 18mm; }
:root { --ink:#1d2437; --muted:#4a5468; --rule:#d3c5a5; --paper:#fbf8f1; --green:#1f6b3a; --red:#a3312b; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: "Mukta", "Nirmala UI", system-ui, sans-serif; font-size: 10pt; line-height: 1.45; color: var(--ink); margin: 0; }
h1, h2, h3 { font-family: "Tiro Devanagari Hindi", Georgia, serif; font-weight: 400; color: var(--ink); line-height: 1.15; }
h1 { font-size: 40pt; margin: 4pt 0 6pt; }
h2 { font-size: 19pt; margin: 18pt 0 8pt; padding-bottom: 4pt; border-bottom: 1.5pt solid var(--ink); break-after: avoid; }
.cover + h2 { margin-top: 0; }
h3 { font-size: 13pt; margin: 12pt 0 5pt; break-after: avoid; }
p { margin: 0 0 7pt; }
a { color: #22304a; }
code { font-family: "Courier Prime", ui-monospace, monospace; font-size: 9pt; background: #f1ece0; padding: 0 2pt; border-radius: 2pt; }
table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; font-size: 8.8pt; break-inside: auto; }
tr { break-inside: avoid; }
th, td { text-align: left; vertical-align: top; padding: 3.5pt 5pt; border-bottom: 0.6pt solid var(--rule); }
th { background: #efe8d6; font-weight: 700; }
td strong { font-weight: 700; }
img { max-width: 100%; display: block; margin: 4pt auto 3pt; border: 0.6pt solid var(--rule); border-radius: 3pt; }
/* Image captions: an italic-only paragraph inside a figure block. */
.figs p > em:only-child { display: block; font-size: 8.6pt; color: var(--muted); margin: -1pt 0 9pt; }
.cover { break-after: page; }
.cover .kicker { font-size: 9.5pt; letter-spacing: .08em; text-transform: uppercase; color: var(--red); font-weight: 700; margin-top: 4mm; }
.cover .tagline { font-size: 14pt; color: var(--muted); margin: 0 0 8pt; }
.cover .promise { font-family: "Tiro Devanagari Hindi", Georgia, serif; font-size: 15pt; border-left: 3pt solid var(--red); padding: 4pt 0 4pt 10pt; margin: 8pt 0 12pt; }
.cover table { font-size: 9.2pt; }
.cover thead { display: none; }
.cover img { max-height: 92mm; width: auto; margin: 6pt auto 8pt; }
.figs { break-inside: avoid; margin-bottom: 4pt; }
.figs img { max-height: 105mm; width: auto; }
.pair { display: flex; gap: 8pt; align-items: flex-start; justify-content: center; }
.pair p { margin: 0; flex: 1 1 0; }
.pair img { max-height: 95mm; width: auto; max-width: 100%; }
.flow { display: flex; align-items: stretch; gap: 4pt; margin: 6pt 0 10pt; break-inside: avoid; }
.lane { flex: 1 1 0; border: 0.8pt solid var(--ink); border-radius: 4pt; padding: 5pt 6pt; background: var(--paper); font-size: 8.4pt; }
.lane:nth-child(3) { flex: 1.35 1 0; }
.lane b { display: block; font-size: 9pt; margin-bottom: 3pt; }
.lane span { display: block; border-top: 0.5pt solid var(--rule); padding: 2pt 0; }
.arrow { align-self: center; font-size: 8pt; color: var(--muted); writing-mode: horizontal-tb; width: 46pt; text-align: center; }
.end { margin-top: 14pt; padding-top: 6pt; border-top: 0.6pt solid var(--rule); font-size: 9pt; color: var(--muted); }
`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>BriefReady — Round 3 final product</title><base href="${pathToFileURL(DIR).href}/"><style>${css}</style></head>
<body>${body}</body></html>`;
writeFileSync(TMP, html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(TMP).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')));
  if (broken.length) throw new Error(`Images not found: ${broken.join(', ')}`);
  await page.pdf({
    path: OUT,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-size:7.5pt;color:#4a5468;padding:0 15mm;display:flex;justify-content:space-between;font-family:sans-serif">
      <span>BriefReady · Round 3 final product · https://brief-ready-smoky.vercel.app</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  console.log('wrote', OUT);
} finally {
  await browser.close();
  rmSync(TMP, { force: true });
}
readFileSync(OUT);
