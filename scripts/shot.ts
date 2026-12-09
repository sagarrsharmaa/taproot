/**
 * Screenshot helper for visual checks.
 *   npx tsx scripts/shot.ts <url> <out.png> [width=1280] [height=900] [fullPage=1]
 * Example: npx tsx scripts/shot.ts "http://localhost:5203/#/labs" /tmp/labs.png
 * Prints any console errors / page errors it sees (fix them!).
 */
import { chromium } from '@playwright/test';

const [url, out, w = '1280', h = '900', full = '1'] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: tsx scripts/shot.ts <url> <out.png> [width] [height] [fullPage]');
  process.exit(2);
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const problems: string[] = [];
page.on('console', (m) => m.type() === 'error' && problems.push(`console.error: ${m.text()}`));
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.screenshot({ path: out, fullPage: full === '1' });
await browser.close();
console.log(`saved ${out}`);
if (problems.length) {
  console.log('PROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
