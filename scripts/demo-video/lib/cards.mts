/**
 * Title and end cards: tiny static HTML pages styled like the app (paper #f6f1e7, forest
 * #1f3d2b, Fraunces), written next to the served snapshot and recorded like any other scene.
 */
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const MARK = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="16" fill="#1f3d2b"/>
  <path d="M8 30h48" stroke="#e8c48a" stroke-opacity="0.35" stroke-width="2"/>
  <path class="lf l1" d="M32 30c0-7-4-12-11-14 0 7 4 12 11 14z" fill="#8fd18a"/>
  <path class="lf l2" d="M32 30c0-6 4-11 10-12 0 6-4 11-10 12z" fill="#b9e3b5"/>
  <path class="rt" pathLength="1" d="M32 30v24M32 40l-6 5M32 44l6 5M32 36l-5-3M32 37l5-4" stroke="#e8c48a" stroke-width="2.6" stroke-linecap="round" fill="none"/>
</svg>`;

function page(body: string, extraCss: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Taproot</title>
<style>
@font-face{font-family:'Fraunces Card';src:url('./fraunces-normal.woff2') format('woff2');font-weight:100 900;font-style:normal}
@font-face{font-family:'Fraunces Card';src:url('./fraunces-italic.woff2') format('woff2');font-weight:100 900;font-style:italic}
@font-face{font-family:'Inter Card';src:url('./inter-normal.woff2') format('woff2');font-weight:100 900;font-style:normal}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#f6f1e7;overflow:hidden}
body{display:grid;place-items:center;color:#1d2a22;font-family:'Fraunces Card',Georgia,'Times New Roman',serif;-webkit-font-smoothing:antialiased}
.bg{position:fixed;inset:0;background:
  radial-gradient(60% 55% at 50% 38%, rgba(143,209,138,.20), transparent 70%),
  radial-gradient(70% 50% at 50% 115%, rgba(200,146,79,.16), transparent 70%)}
.soil{position:fixed;left:0;right:0;bottom:0;height:150px;opacity:0;animation:fade .9s .15s ease forwards}
main{position:relative;text-align:center}
.mark{width:96px;height:96px;margin:0 auto 26px;opacity:0;transform:translateY(10px) scale(.96);animation:rise .7s cubic-bezier(.2,.8,.3,1) .05s forwards;filter:drop-shadow(0 10px 18px rgba(31,61,43,.18))}
.mark svg{width:100%;height:100%;display:block}
.mark .rt{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.1s cubic-bezier(.3,.6,.3,1) .45s forwards}
.mark .lf{transform-box:fill-box;transform-origin:50% 100%;transform:scale(.2);animation:unfurl .6s cubic-bezier(.3,1.4,.5,1) .35s forwards}
.mark .l2{animation-delay:.5s}
@keyframes rise{to{opacity:1;transform:none}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes unfurl{to{transform:scale(1)}}
@keyframes fade{to{opacity:1}}
${extraCss}
</style></head>
<body><div class="bg"></div>
<svg class="soil" viewBox="0 0 1280 150" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 62 C 180 36, 360 78, 560 58 S 900 30, 1100 52 S 1240 72, 1280 50 V150 H0 Z" fill="#2a2017"/>
  <path d="M640 64 C 641 92, 636 112, 640 150 M640 92 C 610 104, 588 112, 560 130 M640 100 C 672 110, 700 118, 724 136" stroke="#c8924f" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>
</svg>
<main>${body}</main></body></html>`;
}

const TITLE = page(
  `<div class="mark">${MARK}</div>
<h1>Taproot</h1>
<p class="tag"><span>Grades show the leaves.</span> <em>Taproot finds the roots.</em></p>`,
  `h1{margin:0;font-size:104px;line-height:1;font-weight:640;letter-spacing:-.02em;color:#1f3d2b;opacity:0;transform:translateY(12px);animation:rise .8s cubic-bezier(.2,.8,.3,1) .2s forwards}
.tag{margin:26px 0 0;font-size:36px;line-height:1.25;font-weight:420;color:#46564c;opacity:0;transform:translateY(10px);animation:rise .8s cubic-bezier(.2,.8,.3,1) .65s forwards}
.tag em{font-style:italic;color:#9a6a2f;font-weight:520}`,
);

const END = page(
  `<div class="mark">${MARK}</div>
<p class="line"><strong>Taproot</strong><i>·</i><span>runs in your browser</span><i>·</i><span>no accounts</span><i>·</i><span>ConstructEd 2026</span></p>
<p class="sub">Grades show the leaves. <em>Taproot finds the roots.</em></p>`,
  `.line{margin:0;font-size:40px;line-height:1.2;font-weight:450;color:#46564c;opacity:0;transform:translateY(10px);animation:rise .8s cubic-bezier(.2,.8,.3,1) .2s forwards}
.line strong{font-weight:680;color:#1f3d2b}
.line i{font-style:normal;color:#c8924f;margin:0 .42em}
.sub{margin:22px 0 0;font-family:'Inter Card',system-ui,sans-serif;font-size:22px;color:#7d8a82;letter-spacing:.01em;opacity:0;animation:fade .8s ease .8s forwards}
.sub em{font-style:normal;color:#9a6a2f}`,
);

/** Write the card pages (and the fonts they use) into the served folder. Returns their paths. */
export async function writeCards(siteDir: string, root: string): Promise<{ title: string; end: string }> {
  const dir = path.join(siteDir, '__cards');
  await mkdir(dir, { recursive: true });
  const fonts = path.join(root, 'node_modules', '@fontsource-variable');
  const copies: [string, string][] = [
    [path.join(fonts, 'fraunces', 'files', 'fraunces-latin-wght-normal.woff2'), 'fraunces-normal.woff2'],
    [path.join(fonts, 'fraunces', 'files', 'fraunces-latin-wght-italic.woff2'), 'fraunces-italic.woff2'],
    [path.join(fonts, 'inter', 'files', 'inter-latin-wght-normal.woff2'), 'inter-normal.woff2'],
  ];
  for (const [from, to] of copies) {
    try {
      await copyFile(from, path.join(dir, to));
    } catch {
      /* the cards fall back to Georgia / system fonts */
    }
  }
  await writeFile(path.join(dir, 'title.html'), TITLE);
  await writeFile(path.join(dir, 'end.html'), END);
  return { title: '__cards/title.html', end: '__cards/end.html' };
}
