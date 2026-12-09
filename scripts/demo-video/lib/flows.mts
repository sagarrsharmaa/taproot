/**
 * Drives the real Taproot UI through the flows the demo video and the write-up screenshots need:
 * a three-tier probe, the report, a Conflict Lab, the bridge, a transfer check and Teach Sprout.
 *
 * Every action goes through an Actor, so the same flow can run "on camera" (the Stage's gliding
 * cursor and human-paced typing) or instantly (plain Playwright clicks) for off-camera steps.
 */
import type { Locator, Page } from '@playwright/test';
import type { Domain, Item, Option } from '../../../src/content/schema.ts';

export interface Actor {
  click(loc: Locator): Promise<void>;
  type(text: string): Promise<void>;
}

/** Plain Playwright actions: used off camera and for screenshots. */
export function instant(page: Page): Actor {
  return {
    click: (loc) => loc.click(),
    type: (text) => page.keyboard.type(text),
  };
}

export interface Pick {
  answerId: string;
  reasonId: string;
  confidence: 1 | 2 | 3 | 4;
}

const correctOf = (opts: Option[]) => {
  const o = opts.find((x) => x.correct);
  if (!o) throw new Error('item has no correct option');
  return o;
};

/** A confident holder of `held`: picks the misconception's answer and reason wherever offered. */
export function holderPick(held: string[]) {
  return (item: Item): Pick => {
    const a = item.answers.find((o) => o.misconceptionId && held.includes(o.misconceptionId)) ?? correctOf(item.answers);
    const r = item.reasons.find((o) => o.misconceptionId && held.includes(o.misconceptionId)) ?? correctOf(item.reasons);
    return { answerId: a.id, reasonId: r.id, confidence: 4 };
  };
}

export const expertPick = (item: Item): Pick => ({
  answerId: correctOf(item.answers).id,
  reasonId: correctOf(item.reasons).id,
  confidence: 4,
});

/** Locators for the first visible three-tier item inside `scope` (default: the page). */
export function itemParts(page: Page, scope = '') {
  const art = page.locator(`${scope} article.tt-item`.trim()).first();
  const option = (tier: number, id: string) =>
    art.locator('fieldset.tt-tier').nth(tier).locator('label.tt-option', { has: page.locator(`input[value="${id}"]`) });
  return {
    art,
    stem: art.locator('.tt-item__stem'),
    answer: (id: string) => option(0, id),
    reason: (id: string) => option(1, id),
    conf: (n: number) => art.locator(`.tt-conf--${n}`),
    submit: art.locator('.tt-actions button'),
  };
}

/** The content item behind the visible three-tier question (matched by its stem id). */
export async function currentItem(page: Page, domain: Domain, scope = ''): Promise<Item> {
  const { art } = itemParts(page, scope);
  await art.waitFor({ timeout: 15_000 });
  const lb = (await art.getAttribute('aria-labelledby')) ?? '';
  const item = domain.items.find((it) => `${it.id}-stem` === lb);
  if (!item) throw new Error(`no content item for the visible question (aria-labelledby="${lb}")`);
  return item;
}

/** Answer the visible question with `pick` through `actor`. Does not submit. */
export async function fillItem(page: Page, domain: Domain, pick: (it: Item) => Pick, actor: Actor, scope = ''): Promise<Item> {
  const item = await currentItem(page, domain, scope);
  const p = pick(item);
  const parts = itemParts(page, scope);
  await actor.click(parts.answer(p.answerId));
  await parts.reason(p.reasonId).waitFor({ timeout: 10_000 });
  await actor.click(parts.reason(p.reasonId));
  await actor.click(parts.conf(p.confidence));
  return item;
}

/** Wait for a probe question different from `lastId`, or for the report. Returns its stem id, or null on the report. */
export async function nextQuestion(page: Page, lastId: string, timeoutMs = 25_000): Promise<string | null> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (/#\/report\//.test(page.url())) return null;
    const lb = await page
      .locator('article.tt-item')
      .first()
      .getAttribute('aria-labelledby', { timeout: 200 })
      .catch(() => null);
    if (lb && lb !== lastId) return lb;
    await page.waitForTimeout(80);
  }
  throw new Error(`the probe stalled (url ${page.url()})`);
}

/** Answer every remaining probe question instantly until the report opens. Returns the session id. */
export async function finishProbe(page: Page, domain: Domain, pick: (it: Item) => Pick, lastId = ''): Promise<string> {
  const actor = instant(page);
  for (let q = 0; q < 40; q++) {
    const id = await nextQuestion(page, lastId);
    if (id === null) break;
    lastId = id;
    await fillItem(page, domain, pick, actor);
    await itemParts(page).submit.click();
  }
  await page.waitForURL(/#\/report\//, { timeout: 25_000 });
  await page.locator('.rp-hero').waitFor({ timeout: 20_000 });
  return decodeURIComponent(page.url().split('#/report/')[1]);
}

export interface SavedSessionLite {
  id: string;
  domainId: string;
  diagnosis: { rootCauses: { id: string; kind: string }[]; traditionalScore: number; understandingScore: number };
}

export async function readSession(page: Page, id: string): Promise<SavedSessionLite | undefined> {
  return page.evaluate((sid) => {
    const all = JSON.parse(localStorage.getItem('taproot.sessions.v1') || '[]') as { id: string }[];
    return all.find((s) => s.id === sid);
  }, id) as Promise<SavedSessionLite | undefined>;
}

/** The numbers the report hero shows: grade %, understanding %, and the right-answer-wrong-reason count. */
export async function heroNumbers(page: Page): Promise<{ grade: string; understanding: string; correct: number; understood: number; n: number }> {
  const text = async (sel: string) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const grade = await text('.rp-stat--grade .rp-stat__num');
  const understanding = await text('.rp-stat--und .rp-stat__num');
  const correct = Number((await text('.rp-stat--grade .rp-stat__sub')).match(/(\d+)\s+of/)?.[1] ?? NaN);
  const understood = Number((await text('.rp-stat--und .rp-stat__sub')).match(/(\d+)\s+of/)?.[1] ?? NaN);
  return { grade, understanding, correct, understood, n: correct - understood };
}

export const button = (page: Page, name: RegExp) => page.getByRole('button', { name }).first();

/** Repair intro → prediction screen (lab roots). */
export async function openLab(page: Page, actor: Actor): Promise<void> {
  await page.locator('.rpr-flow__title').waitFor({ timeout: 15_000 });
  await actor.click(button(page, /Start the experiment/));
  await page.getByRole('heading', { name: 'Make a prediction' }).waitFor({ timeout: 10_000 });
}

/** Choose a prediction + confidence chip and lock it in. */
export async function predict(page: Page, actor: Actor, optionId: string, chip = 'Certain'): Promise<void> {
  await actor.click(page.locator('label.rpr-lab__option', { has: page.locator(`input[value="${optionId}"]`) }));
  await actor.click(page.locator('label.rpr-lab__conf-chip', { hasText: chip }));
  await actor.click(button(page, /Lock in my prediction/));
  await page.getByRole('heading', { name: 'Run the experiment' }).waitFor({ timeout: 10_000 });
}

export async function waitObserved(page: Page, timeoutMs = 20_000): Promise<void> {
  await page.locator('.rpr-lab__status.is-done').waitFor({ timeout: timeoutMs });
}

export async function compare(page: Page, actor: Actor): Promise<void> {
  await actor.click(button(page, /Compare with my prediction/));
  await page.locator('.rpr-lab__verdict').waitFor({ timeout: 10_000 });
}

/** Lab verdict → explanation (checked) → bridge panel. */
export async function explainToBridge(page: Page, actor: Actor, explanation: string): Promise<void> {
  await actor.click(button(page, /Explain it in my words/));
  const ta = page.locator('.rpr-explain__ta');
  await ta.waitFor({ timeout: 10_000 });
  await ta.fill(explanation);
  await actor.click(button(page, /Check my explanation/));
  await page.locator('.rpr-explain__result').waitFor({ timeout: 10_000 });
  await actor.click(page.locator('.rpr-explain__result button', { hasText: /On to the bridge/ }));
  await page.locator('.rpr-bridge, .rpr-flow__panel').first().waitFor({ timeout: 10_000 });
}

/** Bridge → transfer check answered correctly (as many items as it asks) → Sprout. */
export async function transferToSprout(page: Page, domain: Domain, actor: Actor): Promise<void> {
  await actor.click(button(page, /Try a fresh question/));
  for (let k = 0; k < 4; k++) {
    await page.locator('.rpr-tc article.tt-item').waitFor({ timeout: 10_000 });
    await fillItem(page, domain, expertPick, actor, '.rpr-tc');
    await actor.click(itemParts(page, '.rpr-tc').submit);
    await page.locator('.rpr-tc__feedback').waitFor({ timeout: 10_000 });
    const next = page.getByRole('button', { name: /Next question|See how it went/ }).first();
    const label = await next.innerText();
    await actor.click(next);
    if (/See how it went/.test(label)) break;
  }
  await page.getByRole('heading', { name: 'The new idea held up' }).waitFor({ timeout: 10_000 });
  await actor.click(button(page, /Teach Sprout/));
  await page.locator('.rpr-ts').waitFor({ timeout: 10_000 });
}

/** One teach-back turn: type, send, wait for Sprout's reply. Returns true once Sprout has flowered. */
export async function teachTurn(page: Page, actor: Actor, text: string): Promise<boolean> {
  const input = page.locator('#rpr-ts-input');
  await input.waitFor({ timeout: 10_000 });
  await actor.click(input);
  await actor.type(text);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.locator('.rpr-ts__typing').waitFor({ state: 'detached', timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(250);
  return (await page.locator('.rpr-ts__done').count()) > 0;
}

/** Copy used by both the video and the screenshots (the QA-verified teach-back for impetus). */
export const IMPETUS = {
  id: 'phys.mc.impetus',
  labId: 'lab.phys.ice-puck',
  wrongPrediction: 'fades',
  explain:
    'Nothing was pushing it after the shove, but on the ice it kept going at the same speed. It only slows down on the floor because friction pushes against it.',
  teach: [
    'A moving thing keeps moving at the same speed in a straight line unless a force acts on it.',
    'Things slow down in real life because friction and air resistance push against the motion.',
    'You only need a force to change the motion, like to speed it up, slow it down or turn it.',
  ],
};

/** The persona behind the demo session: confidently holds two classic physics misconceptions. */
export const DEMO_HELD = ['phys.mc.impetus', 'phys.mc.heavier-falls-faster'];
