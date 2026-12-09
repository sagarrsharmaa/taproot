/**
 * The write-up screenshots, captured from a production build on this Mac (nothing leaves it):
 *
 *   npm run screenshots                  # build, serve on 127.0.0.1, capture docs/img/*.png
 *   npm run screenshots -- --skip-build  # reuse the existing dist/
 *
 * Writes docs/img/{landing,probe,report,tree,lab,sprout,teacher,evidence}.png at 1440 × 900.
 * The learner is the same confident holder of two physics misconceptions used in the demo video.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Locator, type Page } from '@playwright/test';
import { getDomain } from '../../src/content/index.ts';
import {
  DEMO_HELD,
  IMPETUS,
  button,
  compare,
  explainToBridge,
  fillItem,
  finishProbe,
  holderPick,
  instant,
  nextQuestion,
  openLab,
  predict,
  teachTurn,
  transferToSprout,
  waitObserved,
} from './lib/flows.mts';
import { buildAndServe } from './lib/server.mts';
import { formatBytes, log, sleep, warn } from './lib/util.mts';
import { stat } from 'node:fs/promises';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IMG = path.join(ROOT, 'docs', 'img');
const WORK = path.join(ROOT, 'node_modules', '.cache', 'taproot-screens');
const PORT = Number(process.env.SCREENS_PORT ?? 5610);
const SKIP_BUILD = process.argv.includes('--skip-build');

const maybePhysics = getDomain('physics');
if (!maybePhysics) throw new Error('physics domain missing');
const physics = maybePhysics;

async function main(): Promise<void> {
  await mkdir(IMG, { recursive: true });
  await mkdir(WORK, { recursive: true });
  const served = await buildAndServe({ root: ROOT, tmp: WORK, port: PORT, skipBuild: SKIP_BUILD });
  const base = served.base;
  const browser = await chromium.launch();
  const errors: string[] = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    await context.addInitScript({ content: 'window.__name = window.__name || ((f) => f);' });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });
    const act = instant(page);

    const settle = async (ms = 700) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await sleep(ms);
    };
    const go = async (route: string, ready: string) => {
      await page.goto(`${base}${route}`);
      await page.locator(ready).first().waitFor({ timeout: 30_000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await settle();
    };
    /** Scroll so `loc` starts `top` px below the viewport top (clear of the sticky header). */
    const scrollTo = async (loc: Locator, top = 80) => {
      await loc.first().waitFor({ timeout: 15_000 });
      await loc.first().evaluate((el, t) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - t), top);
      await settle(500);
    };
    const shoot = async (name: string, el?: Locator) => {
      const file = path.join(IMG, `${name}.png`);
      if (el) await el.first().screenshot({ path: file });
      else await page.screenshot({ path: file });
      log(`  ${name}.png  ${formatBytes((await stat(file)).size)}`);
    };

    log('Landing');
    await go('#/', '.lp-hero');
    await settle(1500); // let the hero's roots finish drawing
    await shoot('landing');

    log('Probe');
    await go('#/diagnose/physics', 'main');
    await button(page, /Start the probe/).click();
    let lastId = (await nextQuestion(page, '')) ?? '';
    const pick = holderPick(DEMO_HELD);
    await fillItem(page, physics, pick, act);
    // The card (with its confidence row) is taller than 900 px: shoot it in a taller window so the
    // sticky header never overlaps it, then restore the normal size.
    await page.setViewportSize({ width: 1440, height: 1320 });
    await scrollTo(page.locator('article.tt-item'), 100);
    await shoot('probe', page.locator('article.tt-item'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('article.tt-item .tt-actions button').click();

    log('Report');
    const sessionId = await finishProbe(page, physics, pick, lastId);
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(1800); // hero count-up and pen stroke
    await shoot('report');
    await scrollTo(page.locator('#rp-tree'), 72);
    await settle(1200);
    await shoot('tree', page.locator('#rp-tree'));

    log('Conflict Lab');
    await go(`#/repair/${encodeURIComponent(sessionId)}/${encodeURIComponent(IMPETUS.id)}`, '.rpr-flow__title');
    await openLab(page, act);
    await predict(page, act, IMPETUS.wrongPrediction);
    await page.locator('.rpr-lab__sim--wide').getByRole('button', { name: /^Shove/ }).first().click();
    await waitObserved(page);
    await sleep(2500); // let the puck glide on so the speed graph shows a long flat line
    await compare(page, act);
    await settle(900);
    await scrollTo(page.locator('.rpr-lab__verdict'), 90);
    await shoot('lab');

    log('Teach Sprout');
    await explainToBridge(page, act, IMPETUS.explain);
    await transferToSprout(page, physics, act);
    let done = false;
    for (const line of IMPETUS.teach) {
      done = await teachTurn(page, act, line);
      if (done) break;
    }
    if (!done) warn('Sprout did not flower — the sprout screenshot shows the unfinished chat');
    await settle(1200);
    await scrollTo(page.locator('.rpr-ts'), 80);
    await shoot('sprout');

    log('Teacher dashboard');
    await go('#/teacher', '#td-s-scatter');
    await settle(1200);
    await shoot('teacher');

    log('How it works');
    await go('#/evidence', '#ev-results');
    await scrollTo(page.locator('#ev-results'), 72);
    await settle(1200);
    await shoot('evidence');
  } finally {
    await browser.close();
    await served.stop();
  }
  if (errors.length) {
    warn(`${errors.length} browser error(s):\n  ${errors.slice(0, 10).join('\n  ')}`);
    process.exitCode = 1;
  }
  log(`Screenshots in ${IMG}`);
}

main().catch((e) => {
  console.error(`\nScreenshots failed: ${(e as Error).stack ?? e}`);
  process.exit(1);
});

export type { Page };
