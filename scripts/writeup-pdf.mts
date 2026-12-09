/**
 * Render the project write-up (Markdown) to a typeset, tagged PDF, entirely on this machine:
 * marked → self-contained HTML (fonts + images inlined as data URIs) → headless Chromium print.
 *
 *   npm run writeup:pdf
 *   npm run writeup:pdf -- --in docs/WRITEUP.md --out ../submission/Taproot-writeup.pdf --format A4
 *
 * Unfilled link placeholders such as <PROTOTYPE_URL> are rendered as highlighted chips and listed
 * on stdout, so a draft PDF is obviously a draft.
 */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked, type Tokens } from 'marked';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const input = resolve(ROOT, arg('in', 'docs/WRITEUP.md'));
const output = resolve(ROOT, arg('out', '../submission/Taproot-writeup.pdf'));
const format = arg('format', 'Letter');
const mdDir = dirname(input);

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const dataUri = (file: string, mime: string) =>
  `data:${mime};base64,${readFileSync(file).toString('base64')}`;

const font = (pkg: string, file: string) =>
  dataUri(resolve(ROOT, 'node_modules/@fontsource-variable', pkg, 'files', file), 'font/woff2');

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const missingImages: string[] = [];
const placeholders = new Set<string>();

function inlineImage(href: string): string {
  if (/^(https?:|data:)/i.test(href)) return href;
  const clean = decodeURI(href.split('#')[0].split('?')[0]);
  for (const base of [mdDir, ROOT]) {
    const p = resolve(base, clean);
    if (existsSync(p) && statSync(p).isFile()) {
      return dataUri(p, MIME[extname(p).toLowerCase()] ?? 'application/octet-stream');
    }
  }
  missingImages.push(href);
  return '';
}

const marked = new Marked({ gfm: true });
marked.use({
  renderer: {
    image({ href, title, text }: Tokens.Image) {
      const src = inlineImage(href);
      if (!src) return `<span class="ph">[missing image: ${esc(href)}]</span>`;
      // Caption: the image title if given, else the alt text up to its first colon ("The teacher dashboard: …").
      const caption = title || text.split(':')[0].trim();
      return `<figure><img src="${src}" alt="${esc(text)}">${
        caption ? `<figcaption>${esc(caption)}</figcaption>` : ''
      }</figure>`;
    },
    html({ text }: Tokens.HTML | Tokens.Tag) {
      const m = /^<([A-Z][A-Z0-9_]*)>$/.exec(text.trim());
      if (!m) return false; // real HTML: default renderer
      placeholders.add(m[1]);
      return `<span class="ph">&lt;${m[1]}&gt;</span>`;
    },
    link({ href, title, tokens }: Tokens.Link) {
      const label = this.parser.parseInline(tokens);
      const m = /^<?([A-Z][A-Z0-9_]*)>?$/.exec(href);
      if (m) {
        placeholders.add(m[1]);
        return `${label} <span class="ph">&lt;${m[1]}&gt;</span>`;
      }
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}>${label}</a>`;
    },
  },
});

const md = readFileSync(input, 'utf8');
for (const m of md.matchAll(/<([A-Z][A-Z0-9_]*_URL)>/g)) placeholders.add(m[1]);

let body = await marked.parse(md);
// A paragraph that only holds an image becomes a bare <figure> (a <figure> may not sit in a <p>).
body = body.replace(/<p>\s*(<figure>[\s\S]*?<\/figure>)\s*<\/p>/g, '$1');
// Bare-text placeholders (CommonMark keeps <PROTOTYPE_URL> as literal text) become chips too.
body = body.replace(/&lt;([A-Z][A-Z0-9_]*_URL)&gt;/g, (_m, name: string) => `<span class="ph">&lt;${name}&gt;</span>`);

const title = (/^#\s+(.+)$/m.exec(md)?.[1] ?? 'Taproot').replace(/[*_`]/g, '').trim();

const css = /* css */ `
@font-face { font-family: 'Fraunces'; src: url(${font('fraunces', 'fraunces-latin-full-normal.woff2')}) format('woff2'); font-weight: 100 900; font-style: normal; }
@font-face { font-family: 'Inter'; src: url(${font('inter', 'inter-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 900; font-style: normal; }
@font-face { font-family: 'Inter'; src: url(${font('inter', 'inter-latin-wght-italic.woff2')}) format('woff2'); font-weight: 100 900; font-style: italic; }
@font-face { font-family: 'JetBrains Mono'; src: url(${font('jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 800; font-style: normal; }

html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; color: #1d2a22; font: 10pt/1.55 'Inter', -apple-system, sans-serif; font-feature-settings: 'cv11', 'ss01'; hyphens: manual; }

h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }
h1 { font: 600 27pt/1.08 'Fraunces', Georgia, serif; font-variation-settings: 'opsz' 144, 'SOFT' 50; letter-spacing: -0.012em; color: #1f3d2b; margin: 0 0 8pt; }
h1 + p { font-size: 11.5pt; line-height: 1.5; color: #46564c; }
h1 + h3 { font: italic 500 14pt/1.3 'Fraunces', Georgia, serif; font-variation-settings: 'opsz' 36, 'SOFT' 100; color: #8a5a24; margin: -2pt 0 10pt; }
h2 { font: 600 15pt/1.2 'Fraunces', Georgia, serif; font-variation-settings: 'opsz' 72; color: #1f3d2b; margin: 20pt 0 6pt; padding-top: 9pt; border-top: 0.75pt solid #e3dccd; }
h3 { font: 650 11pt/1.3 'Inter', sans-serif; color: #1d2a22; margin: 13pt 0 4pt; }
h4 { font: 650 10pt/1.3 'Inter', sans-serif; color: #46564c; margin: 10pt 0 3pt; text-transform: uppercase; letter-spacing: 0.04em; }

p { margin: 0 0 7pt; orphans: 3; widows: 3; }
ul, ol { margin: 0 0 8pt; padding-left: 15pt; }
li { margin: 2pt 0; }
li > p { margin: 0 0 3pt; }
strong { font-weight: 650; color: #142019; }
em { font-style: italic; }
a { color: #2e7547; text-decoration: none; border-bottom: 0.5pt solid #8fd18a; }
hr { border: 0; border-top: 0.75pt solid #e3dccd; margin: 14pt 0; }
hr:has(+ h2) { display: none; } /* h2 already draws a rule */
h1 + h2, hr:first-child + h2 { border-top: 0; padding-top: 0; }

code { font: 8.6pt/1.4 'JetBrains Mono', ui-monospace, monospace; background: #faf6ee; border: 0.5pt solid #e3dccd; border-radius: 3pt; padding: 0.3pt 2.5pt; }
pre { background: #faf6ee; border: 0.5pt solid #e3dccd; border-radius: 5pt; padding: 8pt 10pt; white-space: pre-wrap; break-inside: avoid; margin: 0 0 9pt; }
pre code { background: none; border: 0; padding: 0; }

blockquote { margin: 10pt 0 11pt; padding: 8pt 12pt; background: #f7ead6; border-left: 3pt solid #c8924f; border-radius: 0 5pt 5pt 0; color: #3a2c20; break-inside: avoid; }
blockquote p:last-child { margin-bottom: 0; }

table { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 8.8pt; line-height: 1.4; break-inside: avoid; }
thead { display: table-header-group; }
th { text-align: left; font-weight: 650; color: #1f3d2b; background: #efe7d6; }
th, td { padding: 4pt 6pt; border-bottom: 0.5pt solid #e3dccd; vertical-align: top; }
tbody tr:nth-child(even) td { background: #fbf8f1; }

figure { margin: 9pt 0 13pt; text-align: center; break-inside: avoid; page-break-inside: avoid; }
figure img { max-width: 100%; max-height: 98mm; border: 0.5pt solid #cfc5b1; border-radius: 5pt; }
figcaption { margin-top: 4pt; font-size: 8.4pt; line-height: 1.35; color: #5e6b63; }

.ph { font: 8.4pt 'JetBrains Mono', monospace; background: #fbe5e8; color: #8a2433; border-radius: 3pt; padding: 0.3pt 3pt; white-space: nowrap; }
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head>
<body>${body}</body></html>`;

const footerTemplate = `
<div style="width:100%;font:7.5px -apple-system,Helvetica,Arial,sans-serif;color:#5e6b63;padding:0 18mm;display:flex;justify-content:space-between;-webkit-print-color-adjust:exact;">
  <span>${esc(title)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
</div>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  mkdirSync(dirname(output), { recursive: true });
  await page.pdf({
    path: output,
    format,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate,
    margin: { top: '16mm', bottom: '17mm', left: '18mm', right: '18mm' },
    outline: true,
    tagged: true,
  });
} finally {
  await browser.close();
}

const pdf = readFileSync(output);
const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
console.log(
  `Wrote ${relative(process.cwd(), output) || output} · ${pages} page${pages === 1 ? '' : 's'} · ${(pdf.length / 1024 / 1024).toFixed(2)} MB`,
);
if (missingImages.length) console.warn(`Missing images: ${missingImages.join(', ')}`);
if (placeholders.size) {
  console.warn(`Unfilled placeholders: ${[...placeholders].map((p) => `<${p}>`).join(', ')}`);
}
