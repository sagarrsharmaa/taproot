/**
 * The narrated demo video, made entirely on this Mac (nothing is uploaded anywhere):
 *
 *   production build → `vite preview` on 127.0.0.1 → scripted Playwright scenes, each recorded as a
 *   CDP screencast piped into ffmpeg, with an in-page cursor and captions → per-sentence narration
 *   from macOS `say` (text from docs/VIDEO_SCRIPT.md) → one MP4 (H.264 + AAC), SRT captions and a
 *   poster frame.
 *
 *   npm run video                   # about 5–7 minutes
 *   npm run video -- --skip-build   # reuse the existing dist/ (debugging)
 *   VOICE="Ava (Premium)" RATE=175 npm run video
 *
 * Output: ../submission/taproot-demo.mp4 · taproot-demo.srt · taproot-demo-poster.png
 */
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { getDomain } from '../../src/content/index.ts';
import { writeCards } from './lib/cards.mts';
import {
  DEMO_HELD,
  IMPETUS,
  button,
  compare,
  explainToBridge,
  finishProbe,
  heroNumbers,
  holderPick,
  instant,
  itemParts,
  nextQuestion,
  openLab,
  currentItem,
  teachTurn,
  transferToSprout,
  waitObserved,
  type Actor,
} from './lib/flows.mts';
import {
  buildTimeline,
  captionCues,
  loadNarration,
  logTimeline,
  pickVoice,
  renderSceneAudio,
  toSrt,
  writeWav,
  type SceneTimeline,
  type SentencePlan,
  type TtsOptions,
} from './lib/narration.mts';
import { FPS, Take, type Cue } from './lib/recorder.mts';
import { buildAndServe } from './lib/server.mts';
import { STAGE_RUNTIME, Stage } from './lib/stage.mts';
import { formatBytes, formatClock, log, run, sleep, warn } from './lib/util.mts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.resolve(ROOT, '..', 'submission');
const WORK = path.join(ROOT, 'node_modules', '.cache', 'taproot-video');
const PORT = Number(process.env.VIDEO_PORT ?? 5600);
const SKIP_BUILD = process.argv.includes('--skip-build');

const maybePhysics = getDomain('physics');
if (!maybePhysics) throw new Error('physics domain missing');
const physics = maybePhysics;

interface SceneResult {
  name: string;
  file: string;
  frames: number;
  tl: SceneTimeline | null;
}
const scenes: SceneResult[] = [];

// ---------- timing helpers ----------
const sent = (tl: SceneTimeline, i: number) => tl.sentences[Math.min(i, tl.sentences.length - 1)];
const startOf = (tl: SceneTimeline, i: number, part = 0) => {
  const s = sent(tl, i);
  return s.parts[Math.min(part, s.parts.length - 1)].start;
};
const endOf = (tl: SceneTimeline, i: number) => sent(tl, i).end;

async function main(): Promise<void> {
  const t0 = Date.now();
  await mkdir(WORK, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });
  for (const f of ['scenes.txt', 'narration.wav', 'video-only.mp4']) await rm(path.join(WORK, f), { force: true });

  const narration = await loadNarration(ROOT);
  const tts: TtsOptions = { dir: path.join(WORK, 'tts'), voice: await pickVoice(), rate: Number(process.env.RATE ?? 178) };
  await mkdir(tts.dir, { recursive: true });
  log(`Voice: ${tts.voice} @ ${tts.rate} wpm`);

  const served = await buildAndServe({ root: ROOT, tmp: WORK, port: PORT, skipBuild: SKIP_BUILD });
  const cards = await writeCards(served.dir, ROOT);
  const base = served.base;
  log(`Serving ${base}`);

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, colorScheme: 'light' });
    // tsx keeps function names via __name(); make that a no-op inside the page.
    await context.addInitScript({ content: 'window.__name = window.__name || ((f) => f);' });
    await context.addInitScript({ content: STAGE_RUNTIME });
    const page = await context.newPage();
    page.on('pageerror', (e) => warn(`page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') warn(`console error: ${m.text()}`);
    });
    const stage = new Stage(page);
    const cam: Actor = { click: (loc) => stage.click(loc), type: (text) => stage.type(text, 34) };
    const off = instant(page);

    const go = async (route: string, ready: string) => {
      await page.goto(`${base}${route}`);
      await page.locator(ready).first().waitFor({ timeout: 30_000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await stage.install();
      await page.evaluate(() => window.scrollTo(0, 0));
      await sleep(250);
    };

    const timeline = async (name: string, lead: number, plans: SentencePlan[]) => {
      const tl = await buildTimeline(lead, plans, tts);
      logTimeline(name, tl);
      return tl;
    };
    const plan = (sentences: string[], extra: Record<number, Partial<SentencePlan>> = {}): SentencePlan[] =>
      sentences.map((caption, i) => ({ caption, ...extra[i] }));

    async function record(name: string, tl: SceneTimeline | null, act: (take: Take) => Promise<void>, minSeconds = 0): Promise<void> {
      const file = path.join(WORK, `${String(scenes.length + 1).padStart(2, '0')}-${name}.mp4`);
      const take = new Take(page, file);
      await stage.caption('');
      await take.start();
      if (tl) take.startCaptions(stage, captionCues(tl));
      try {
        await act(take);
      } catch (e) {
        await take.abort();
        await page.screenshot({ path: path.join(WORK, `fail-${name}.png`) }).catch(() => {});
        throw new Error(`scene "${name}" failed: ${(e as Error).message}\n(see ${path.join(WORK, `fail-${name}.png`)})`);
      }
      const frames = await take.stopAt(Math.max(tl?.duration ?? 0, minSeconds, take.t() + 0.35));
      await stage.caption('');
      scenes.push({ name, file, frames, tl });
      log(`  ✓ ${name}: ${(frames / FPS).toFixed(1)} s`);
    }

    /** An off-camera step inside a scene: dip to paper, stop the clock, act, resume. */
    async function offCamera(take: Take, fn: () => Promise<void>): Promise<void> {
      await stage.dip(true);
      take.pause();
      try {
        await fn();
      } finally {
        await take.resume();
        await stage.dip(false);
      }
    }

    // ===== 0 · Title card =====
    log('Scene 0 · title card');
    await go(cards.title, 'body');
    await record('title', null, async (take) => {
      await take.until(2.6);
      await page.screenshot({ path: path.join(OUT_DIR, 'taproot-demo-poster.png') });
    }, 3.6);

    // ===== 1 · Landing hero + the problem =====
    log('Scene 1 · landing');
    await go('#/', '.lp-hero');
    {
      const tl = await timeline('landing', 0.7, plan(narration[0], { 0: { hold: 0.1 }, 1: { hold: 0.55 }, 2: { hold: 0.35 }, 4: { hold: 0.7 } }));
      await record('landing', tl, async (take) => {
        await stage.pushIn('.lp-hero__art', 1.06, 6500, '50% 65%');
        await take.until(startOf(tl, 2) - 0.2);
        await stage.scrollToEl(page.locator('.lp-soil'), 40);
        const facts = page.locator('.lp-fact');
        if (await facts.count()) await stage.hover(facts.first(), { fx: 0.3, fy: 0.4 });
        await take.until(startOf(tl, 3));
        if ((await facts.count()) > 1) await stage.hover(facts.nth(1), { fx: 0.3, fy: 0.4 });
      });
    }

    // ===== 2 · Two students, same score =====
    log('Scene 2 · two students');
    {
      const tl = await timeline('two-students', 1.2, plan(narration[1], { 1: { hold: 0.3 }, 2: { hold: 0.5 }, 3: { hold: 0.4 }, 4: { hold: 2.0 } }));
      const section = page.locator('section[aria-labelledby="lp-two-title"]');
      await record('two-students', tl, async (take) => {
        await stage.scrollToEl(section, 70, 1000);
        const students = page.locator('.ts-student');
        await take.until(startOf(tl, 0) + 0.4);
        if (await students.count()) await stage.hover(students.first(), { fx: 0.5, fy: 0.3, reveal: false });
        await take.until(startOf(tl, 1));
        if ((await students.count()) > 1) await stage.hover(students.nth(1), { fx: 0.5, fy: 0.3, reveal: false });
        await take.until(startOf(tl, 2) + 0.3);
        await cam.click(button(page, /Ask them why/));
        await take.until(startOf(tl, 3));
        await cam.click(button(page, /Ask how sure they are/));
        await take.until(startOf(tl, 4));
        await cam.click(button(page, /Show Taproot.s read/));
        await sleep(600);
        const verdicts = page.locator('.ts-verdict');
        if (await verdicts.count()) await stage.hover(verdicts.last(), { reveal: false });
      });
    }

    // ===== 3 · The three-tier probe =====
    log('Scene 3 · probe');
    await go('#/diagnose/physics', 'main');
    await button(page, /Start the probe/).click();
    let lastId = (await nextQuestion(page, '')) ?? '';
    const pick = holderPick(DEMO_HELD);
    {
      const tl = await timeline(
        'probe',
        0.8,
        plan(narration[2], {
          0: { breaks: [{ after: 'three things:', hold: 0.25 }, { after: 'your answer,', hold: 0.9 }, { after: 'your reason,', hold: 0.9 }], hold: 0.8 },
          1: { breaks: [{ after: 'updates what it believes,', hold: 0.35 }], hold: 0.5 },
          2: { hold: 1.2 },
        }),
      );
      await record('probe', tl, async (take) => {
        let item = await currentItem(page, physics);
        let p = pick(item);
        let parts = itemParts(page);
        await stage.hover(parts.stem, { fx: 0.2, fy: 0.5 });
        await take.until(startOf(tl, 0, 1) + 0.2);
        await cam.click(parts.answer(p.answerId));
        await parts.reason(p.reasonId).waitFor();
        await take.until(startOf(tl, 0, 2) + 0.2);
        await cam.click(parts.reason(p.reasonId));
        await take.until(startOf(tl, 0, 3) + 0.4);
        await cam.click(parts.conf(p.confidence));
        await take.until(endOf(tl, 0) + 0.2);
        await cam.click(parts.submit);
        // Question 2, answered at a natural pace while the engine is explained.
        lastId = (await nextQuestion(page, lastId)) ?? lastId;
        item = await currentItem(page, physics);
        p = pick(item);
        parts = itemParts(page);
        await sleep(500);
        await cam.click(parts.answer(p.answerId));
        await parts.reason(p.reasonId).waitFor();
        await cam.click(parts.reason(p.reasonId));
        await cam.click(parts.conf(p.confidence));
        await take.until(endOf(tl, 1) - 0.4);
        await cam.click(parts.submit);
        lastId = (await nextQuestion(page, lastId)) ?? lastId;
        await stage.hover(itemParts(page).stem, { fx: 0.3, fy: 0.5 });
      });
    }
    // Off camera: the rest of the probe, answered by the same persona.
    // Question 3 is on screen and still unanswered, so start from it (no "previous" id).
    const sessionId = await finishProbe(page, physics, pick, '');
    log(`  session ${sessionId}`);

    // ===== 4 · The report =====
    log('Scene 4 · report');
    await page.reload();
    await page.locator('.rp-hero').waitFor({ timeout: 20_000 });
    await stage.install();
    await page.evaluate(() => window.scrollTo(0, 0));
    {
      const h = await heroNumbers(page);
      log(`  report: grade ${h.grade}, understanding ${h.understanding}, right-answer-wrong-reason ${h.n}`);
      const because =
        h.n > 1
          ? `, because ${h.n} of their correct answers rested on misconceptions.`
          : h.n === 1
            ? ', because one of their correct answers rested on a misconception.'
            : '.';
      if (h.n < 1) warn('the demo learner has no right-answer-wrong-reason answers; the narration drops that clause');
      const lines = narration[3].map((s) =>
        s
          .replace('⟨grade⟩', h.grade)
          .replace(/⟨understanding⟩,? because ⟨n⟩ of their correct answers rested on misconceptions\./, `${h.understanding}${because}`),
      );
      const tl = await timeline(
        'report',
        0.6,
        plan(lines, {
          0: { hold: 0.35 },
          1: { hold: 0.35 },
          2: { hold: 0.6 },
          3: { breaks: [{ after: 'advanced ideas above,', hold: 0.8 }], hold: 1.2 },
        }),
      );
      await record('report', tl, async (take) => {
        await take.until(startOf(tl, 1) + 0.3);
        await stage.hover(page.locator('.rp-stat--grade .rp-stat__num'), { fx: 0.5, fy: 0.55 });
        await take.until(startOf(tl, 2) + 0.4);
        await stage.hover(page.locator('.rp-stat--und .rp-stat__num'), { fx: 0.5, fy: 0.55 });
        await take.until(startOf(tl, 3));
        await stage.scrollToEl(page.locator('#rp-tree'), 70, 1300);
        const tree = page.locator('#rp-tree svg').first();
        if (await tree.count()) await stage.hover(tree, { fx: 0.5, fy: 0.72, reveal: false });
        await take.until(startOf(tl, 3, 1));
        await stage.scrollToEl(page.locator('section[aria-labelledby="rp-roots-title"]'), 80, 1300);
        const root = page.locator('.rp-root').first();
        if (await root.count()) await stage.hover(root, { fx: 0.3, fy: 0.25 });
      });
    }

    // ===== 5 · Repair: the Conflict Lab =====
    log('Scene 5 · conflict lab');
    await go(`#/repair/${encodeURIComponent(sessionId)}/${encodeURIComponent(IMPETUS.id)}`, '.rpr-flow__title');
    {
      const tl = await timeline(
        'lab',
        0.6,
        plan(narration[4], { 0: { hold: 0.3 }, 1: { hold: 0.6 }, 2: { hold: 0.5 }, 3: { hold: 1.4 }, 4: { hold: 2.4 }, 5: { hold: 1.0 }, 6: { hold: 1.4 } }),
      );
      await record('lab', tl, async (take) => {
        await stage.hover(page.locator('.rpr-flow__title'), { fx: 0.2 });
        await take.until(startOf(tl, 1) + 0.2);
        await openLab(page, cam);
        await take.until(startOf(tl, 2) + 0.2);
        const prompt = page.getByText(/what happens to the puck/i).first();
        if (await prompt.count()) await stage.hover(prompt, { fx: 0.15 });
        await take.until(startOf(tl, 3));
        await cam.click(page.locator('label.rpr-lab__option', { has: page.locator(`input[value="${IMPETUS.wrongPrediction}"]`) }));
        await cam.click(page.locator('label.rpr-lab__conf-chip', { hasText: 'Certain' }));
        await cam.click(button(page, /Lock in my prediction/));
        await page.getByRole('heading', { name: 'Run the experiment' }).waitFor({ timeout: 10_000 });
        await take.until(startOf(tl, 4));
        await cam.click(page.locator('.rpr-lab__sim--wide').getByRole('button', { name: /^Shove/ }).first());
        await waitObserved(page);
        await take.until(startOf(tl, 5));
        await compare(page, cam);
        await stage.reveal(page.locator('.rpr-lab__verdict'));
        await take.until(startOf(tl, 6) - 0.5);
        await offCamera(take, async () => {
          await explainToBridge(page, off, IMPETUS.explain);
          await page.evaluate(() => window.scrollTo(0, 0));
          await sleep(300);
        });
        const bridge = page.locator('.rpr-bridge, .rpr-flow__panel').first();
        await stage.hover(bridge, { fx: 0.3, fy: 0.35 });
      });
    }

    // ===== 6 · Teach Sprout =====
    log('Scene 6 · teach Sprout');
    await transferToSprout(page, physics, off);
    await stage.reveal(page.locator('.rpr-ts'));
    {
      const tl = await timeline('sprout', 0.6, plan(narration[5], { 0: { hold: 0.4 }, 1: { hold: 0.6 }, 2: { hold: 0.6 }, 3: { hold: 1.0 } }));
      await record('sprout', tl, async (take) => {
        await take.until(startOf(tl, 1));
        let done = false;
        for (const line of IMPETUS.teach) {
          done = await teachTurn(page, cam, line);
          if (done) break;
        }
        if (!done) throw new Error('Sprout did not flower after the three teaching turns');
        await stage.reveal(page.locator('.rpr-ts__done'));
        await sleep(1800);
      });
    }

    // ===== 7 · For teachers =====
    log('Scene 7 · teacher dashboard');
    await go('#/teacher', '#td-s-scatter');
    {
      const tl = await timeline(
        'teacher',
        0.6,
        plan(narration[6], {
          0: {
            breaks: [
              { after: 'the whole class:', hold: 0.5 },
              { after: 'for every student,', hold: 0.8 },
              { after: 'a gradebook misses,', hold: 0.8 },
            ],
            hold: 1.6,
          },
        }),
      );
      await record('teacher', tl, async (take) => {
        await take.until(startOf(tl, 0, 1) - 0.3);
        await stage.scrollToEl(page.locator('#td-s-scatter'), 70, 1100);
        await take.until(startOf(tl, 0, 2));
        const hidden = page.locator('#td-s-scatter g.td-pt[aria-label*="idden"]');
        if (await hidden.count()) await cam.click(hidden.first());
        else await stage.hover(page.locator('#td-s-scatter svg').first(), { fx: 0.3, fy: 0.3, reveal: false });
        await take.until(startOf(tl, 0, 3));
        await stage.scrollToEl(page.locator('#td-s-groups'), 70, 1300);
        const group = page.locator('.td-group__title').first();
        if (await group.count()) await stage.hover(group, { fx: 0.2 });
      });
    }

    // ===== 8 · Evidence, then back to the roots =====
    log('Scene 8 · evaluation and close');
    await go('#/evidence', '#ev-results');
    {
      const tl = await timeline('evidence', 0.6, plan(narration[7], { 0: { hold: 0.4 }, 1: { hold: 0.5 }, 2: { hold: 0.5 }, 3: { hold: 0.6 }, 4: { hold: 0.15 }, 5: { hold: 1.6 } }));
      await record('evidence', tl, async (take) => {
        await stage.scrollToEl(page.locator('#ev-results'), 70, 1400);
        await take.until(startOf(tl, 1));
        const tile = page.locator('.ev-tile', { hasText: 'Top root cause correct' }).first();
        if (await tile.count()) await stage.hover(tile, { fx: 0.5, fy: 0.6 });
        await take.until(startOf(tl, 3) - 0.3);
        await offCamera(take, async () => {
          await go('#/', '.lp-hero');
          await stage.showCursor(false);
        });
        await take.until(startOf(tl, 4) - 0.3);
        await stage.pushIn('.lp-hero__art', 1.05, 5000, '50% 65%');
      });
    }

    // ===== 9 · End card =====
    log('Scene 9 · end card');
    await go(cards.end, 'body');
    await stage.showCursor(false);
    await record('end', null, async () => {}, 4.2);
  } finally {
    await browser.close();
    await served.stop();
  }

  // ---------- audio, captions, final encode ----------
  log('Mixing narration and captions…');
  let offset = 0;
  const cues: Cue[] = [];
  const tracks: Int16Array[] = [];
  for (const s of scenes) {
    tracks.push(renderSceneAudio(s.tl, s.frames));
    if (s.tl) cues.push(...captionCues(s.tl, offset));
    offset += s.frames / FPS;
  }
  const total = tracks.reduce((a, t) => a + t.length, 0);
  const audio = new Int16Array(total);
  let at = 0;
  for (const t of tracks) {
    audio.set(t, at);
    at += t.length;
  }
  const wav = path.join(WORK, 'narration.wav');
  await writeWav(wav, audio);
  const list = path.join(WORK, 'scenes.txt');
  await writeFile(list, scenes.map((s) => `file '${s.file.replace(/'/g, "'\\''")}'`).join('\n') + '\n');

  const mp4 = path.join(OUT_DIR, 'taproot-demo.mp4');
  log('Encoding the final MP4…');
  await run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', list,
    '-i', wav,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
    '-movflags', '+faststart', '-shortest',
    mp4,
  ]);
  // Never let one caption overlap the next (some players stack overlapping cues).
  for (let i = 0; i + 1 < cues.length; i++) cues[i].end = Math.min(cues[i].end, cues[i + 1].start - 0.02);
  await writeFile(path.join(OUT_DIR, 'taproot-demo.srt'), toSrt(cues));
  const size = (await stat(mp4)).size;
  log(`\nDone in ${Math.round((Date.now() - t0) / 1000)} s:`);
  log(`  ${mp4}  (${formatClock(offset)}, ${formatBytes(size)})`);
  log(`  ${path.join(OUT_DIR, 'taproot-demo.srt')}  (${cues.length} captions)`);
  log(`  ${path.join(OUT_DIR, 'taproot-demo-poster.png')}`);
  for (const s of scenes) log(`    ${s.name.padEnd(14)} ${(s.frames / FPS).toFixed(1)} s`);
}

main().catch((e) => {
  console.error(`\nVideo failed: ${(e as Error).stack ?? e}`);
  process.exit(1);
});
