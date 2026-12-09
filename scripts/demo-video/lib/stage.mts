/**
 * The "stage": an overlay injected into every page we record.
 *
 * Headless Chromium draws no cursor, so we add our own: an SVG arrow that glides between
 * targets on an eased curve, with a click ripple. The same overlay carries the caption bar
 * (one sentence at a time, timed from Node), a paper-coloured "dip" curtain for in-scene cuts,
 * and eased smooth scrolling. The runtime is a plain string so bundler helpers never leak in.
 */
import type { Locator, Page } from '@playwright/test';
import { clamp, sleep, warn } from './util.mts';

export interface StageApi {
  ensure(): boolean;
  place(x: number, y: number): void;
  showCursor(on: boolean): void;
  glide(x: number, y: number, ms: number): Promise<boolean>;
  press(down: boolean): void;
  ripple(x: number, y: number): void;
  caption(text: string): void;
  dip(on: boolean): void;
  scrollTo(y: number, ms: number): Promise<number>;
  pushIn(selector: string, scale: number, ms: number, origin: string): boolean;
  replay(selector: string): number;
  hits(x: number, y: number): string;
}

declare global {
  interface Window {
    __stage?: StageApi;
  }
}

/** Injected with addInitScript, so it is present on every document of the context. */
export const STAGE_RUNTIME = String.raw`
(() => {
  if (window.__stage) return;
  globalThis.__name = globalThis.__name || ((f) => f);
  const CSS = ${'`'}
#__stage{position:fixed;inset:0;pointer-events:none;z-index:2147483646;contain:strict}
#__stage .stg-dip{position:absolute;inset:0;background:#f6f1e7;opacity:0;transition:opacity 260ms ease}
#__stage .stg-dip.on{opacity:1}
#__stage .stg-cap{position:absolute;left:50%;bottom:18px;width:max-content;max-width:min(1090px,88vw);box-sizing:border-box;
  padding:10px 24px 12px;border-radius:14px;background:rgba(17,27,21,.89);color:#fffdf8;
  font:600 23px/1.36 var(--font-body,'Inter Variable',system-ui,sans-serif);letter-spacing:-.003em;text-align:center;text-wrap:balance;
  box-shadow:0 10px 30px rgba(8,14,10,.28),inset 0 0 0 1px rgba(255,255,255,.07);
  opacity:0;transform:translate(-50%,8px);transition:opacity 200ms ease,transform 200ms ease;-webkit-font-smoothing:antialiased}
#__stage .stg-cap.on{opacity:1;transform:translate(-50%,0)}
#__stage .stg-cap span{display:block;transition:opacity 110ms ease}
#__stage .stg-cap span.swap{opacity:0}
#__stage .stg-cur{position:absolute;left:0;top:0;width:28px;height:38px;opacity:0;transition:opacity 220ms ease;will-change:transform}
#__stage .stg-cur.on{opacity:1}
#__stage .stg-cur i{position:absolute;left:-4px;top:-3px;width:28px;height:38px;transform-origin:4px 3px;transition:transform 110ms ease;
  filter:drop-shadow(0 2px 2.5px rgba(0,0,0,.30))}
#__stage .stg-cur.down i{transform:scale(.84)}
#__stage .stg-rip{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;
  border:2.5px solid rgba(31,61,43,.62);background:rgba(63,143,90,.17);animation:stg-rip 640ms cubic-bezier(.2,.7,.3,1) forwards}
@keyframes stg-rip{from{transform:scale(.25);opacity:1}to{transform:scale(1.35);opacity:0}}
${'`'};
  const ARROW = '<svg width="28" height="38" viewBox="0 0 28 38" aria-hidden="true"><path d="M4 3 L4 28.5 L10.4 22.4 L15 33.4 L19.7 31.4 L15.1 20.7 L23.8 20.7 Z" fill="#17211b" stroke="#fffdf8" stroke-width="2.2" stroke-linejoin="round"/></svg>';
  const st = { root: null, cur: null, cap: null, span: null, dipEl: null, rip: null, cx: -60, cy: -60, on: false, text: '', capTimer: 0, glideId: 0, scrollId: 0 };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function ensure() {
    if (st.root && st.root.isConnected) return true;
    const host = document.body || document.documentElement;
    if (!host) return false;
    const root = document.createElement('div');
    root.id = '__stage';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<style>' + CSS + '</style><div class="stg-dip"></div><div class="stg-rips"></div><div class="stg-cap"><span></span></div><div class="stg-cur"><i>' + ARROW + '</i></div>';
    host.appendChild(root);
    st.root = root;
    st.dipEl = root.querySelector('.stg-dip');
    st.rip = root.querySelector('.stg-rips');
    st.cap = root.querySelector('.stg-cap');
    st.span = st.cap.firstChild;
    st.cur = root.querySelector('.stg-cur');
    place(st.cx, st.cy);
    st.cur.classList.toggle('on', st.on);
    if (st.text) { st.span.textContent = st.text; st.cap.classList.add('on'); }
    return true;
  }
  function place(x, y) {
    st.cx = x; st.cy = y;
    if (st.cur) st.cur.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
  }
  function showCursor(on) { st.on = !!on; if (ensure()) st.cur.classList.toggle('on', st.on); }
  function glide(x, y, ms) {
    ensure();
    const x0 = st.cx, y0 = st.cy, dx = x - x0, dy = y - y0, dist = Math.hypot(dx, dy);
    if (dist < 0.5 || ms <= 0) { place(x, y); return Promise.resolve(true); }
    // A gentle arc (quadratic Bézier with a sideways control point) reads as a human hand.
    const bow = Math.min(70, dist * 0.14) * (dx >= 0 ? 1 : -1);
    const cx = x0 + dx / 2 - (dy / dist) * bow, cy = y0 + dy / 2 + (dx / dist) * bow;
    const id = ++st.glideId, t0 = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        if (id !== st.glideId) return resolve(false);
        const t = Math.min(1, (now - t0) / ms), e = ease(t), u = 1 - e;
        place(u * u * x0 + 2 * u * e * cx + e * e * x, u * u * y0 + 2 * u * e * cy + e * e * y);
        if (t < 1) requestAnimationFrame(step); else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }
  function press(down) { if (ensure()) st.cur.classList.toggle('down', !!down); }
  function ripple(x, y) {
    if (!ensure()) return;
    const r = document.createElement('div');
    r.className = 'stg-rip';
    r.style.left = x + 'px'; r.style.top = y + 'px';
    st.rip.appendChild(r);
    setTimeout(() => r.remove(), 800);
  }
  function caption(text) {
    text = text || '';
    if (!ensure()) { st.text = text; return; }
    if (text === st.text && (text === '') === !st.cap.classList.contains('on')) return;
    st.text = text;
    clearTimeout(st.capTimer);
    if (!text) { st.cap.classList.remove('on'); return; }
    if (st.cap.classList.contains('on') && st.span.textContent) {
      st.span.classList.add('swap');
      st.capTimer = setTimeout(() => { st.span.textContent = text; st.span.classList.remove('swap'); }, 110);
    } else {
      st.span.classList.remove('swap');
      st.span.textContent = text;
      st.cap.classList.add('on');
    }
  }
  function dip(on) { if (ensure()) st.dipEl.classList.toggle('on', !!on); }
  function scrollTo(y, ms) {
    const se = document.scrollingElement || document.documentElement;
    const max = Math.max(0, se.scrollHeight - window.innerHeight);
    const target = Math.max(0, Math.min(max, y)), y0 = window.scrollY, d = target - y0;
    if (Math.abs(d) < 1 || ms <= 0) { window.scrollTo({ top: target, behavior: 'instant' }); return Promise.resolve(window.scrollY); }
    const id = ++st.scrollId, t0 = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        if (id !== st.scrollId) return resolve(window.scrollY);
        const t = Math.min(1, (now - t0) / ms);
        window.scrollTo({ top: y0 + d * ease(t), behavior: 'instant' });
        if (t < 1) requestAnimationFrame(step); else resolve(window.scrollY);
      };
      requestAnimationFrame(step);
    });
  }
  function pushIn(selector, scale, ms, origin) {
    const el = document.querySelector(selector);
    if (!el) return false;
    el.style.transformOrigin = origin || '50% 50%';
    el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.33,.1,.3,1)';
    void el.getBoundingClientRect();
    el.style.transform = 'scale(' + scale + ')';
    return true;
  }
  function replay(selector) {
    const el = document.querySelector(selector);
    if (!el || !el.getAnimations) return 0;
    const list = el.getAnimations({ subtree: true }).filter((a) => a.playState === 'finished');
    list.forEach((a) => { a.cancel(); a.play(); });
    return list.length;
  }
  function hits(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return '';
    return (el.closest('button,a,label,[role],input,textarea,select') || el).outerHTML.slice(0, 160);
  }
  window.__stage = { ensure, place, showCursor, glide, press, ripple, caption, dip, scrollTo, pushIn, replay, hits };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => ensure(), { once: true });
  else ensure();
})();
`;

export interface MoveOpts {
  /** Point inside the element, as fractions of its box (default: centre). */
  fx?: number;
  fy?: number;
  /** Pixel nudge after the fraction is applied. */
  dx?: number;
  dy?: number;
  /** Glide duration (default: from the distance). */
  ms?: number;
  /** Scroll the element into the safe area first (default true). */
  reveal?: boolean;
}

/** Node-side handle for the overlay of one page. Keeps the cursor state so it survives reloads. */
export class Stage {
  cx = 1180;
  cy = 660;
  visible = false;
  /** Vertical band that is neither under the sticky header nor under the caption bar. */
  safeTop = 84;
  safeBottom = 604;
  readonly vw = 1280;
  readonly vh = 720;

  constructor(readonly page: Page) {
    // A full document load wipes the overlay state; restore the cursor where it was.
    page.on('load', () => void this.sync().catch(() => {}));
  }

  async sync(): Promise<void> {
    await this.page.evaluate(
      ([x, y, on]) => {
        const s = window.__stage;
        if (!s || !s.ensure()) return;
        s.place(x, y);
        s.showCursor(on);
      },
      [this.cx, this.cy, this.visible] as [number, number, boolean],
    );
  }

  async install(): Promise<void> {
    await this.page.waitForFunction(() => !!window.__stage && window.__stage.ensure(), null, { timeout: 15_000 });
    await this.sync();
  }

  async caption(text: string): Promise<boolean> {
    try {
      await this.page.evaluate((t) => window.__stage?.caption(t), text);
      return true;
    } catch {
      return false; // mid-navigation; the ticker will try again
    }
  }

  async showCursor(on = true, at?: { x: number; y: number }): Promise<void> {
    if (at) {
      this.cx = at.x;
      this.cy = at.y;
    }
    this.visible = on;
    await this.sync();
  }

  async glide(x: number, y: number, ms?: number): Promise<void> {
    x = clamp(x, 2, this.vw - 2);
    y = clamp(y, 2, this.vh - 2);
    const dist = Math.hypot(x - this.cx, y - this.cy);
    const dur = Math.round(ms ?? clamp(360 + dist * 0.62, 420, 1150));
    if (!this.visible) await this.showCursor(true);
    await this.page.evaluate(([gx, gy, gms]) => window.__stage?.glide(gx, gy, gms), [x, y, dur] as [number, number, number]);
    this.cx = x;
    this.cy = y;
    await this.page.mouse.move(x, y);
  }

  async scrollY(): Promise<number> {
    return this.page.evaluate(() => window.scrollY);
  }

  /** Eased smooth scroll to an absolute page offset. */
  async scrollTo(y: number, ms?: number): Promise<number> {
    const from = await this.scrollY();
    const dur = Math.round(ms ?? clamp(520 + Math.abs(y - from) * 0.55, 600, 1700));
    return this.page.evaluate(([sy, sms]) => window.__stage?.scrollTo(sy, sms) ?? window.scrollY, [y, dur] as [number, number]);
  }

  async scrollBy(dy: number, ms?: number): Promise<number> {
    return this.scrollTo((await this.scrollY()) + dy, ms);
  }

  async box(loc: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
    await loc.waitFor({ state: 'visible', timeout: 10_000 });
    const b = await loc.boundingBox();
    if (!b) throw new Error(`no box for ${loc}`);
    return b;
  }

  /** Absolute page offset of an element's top edge. */
  async absTop(loc: Locator): Promise<number> {
    const b = await this.box(loc);
    return b.y + (await this.scrollY());
  }

  /** Scroll so that the element's top sits at viewport y = `at` (default: just under the header). */
  async scrollToEl(loc: Locator, at = this.safeTop, ms?: number): Promise<void> {
    await this.scrollTo((await this.absTop(loc)) - at, ms);
  }

  /** Bring an element fully into the safe band if it isn't already (centred when it fits). */
  async reveal(loc: Locator, ms?: number): Promise<void> {
    const b = await this.box(loc);
    const band = this.safeBottom - this.safeTop;
    if (b.y >= this.safeTop - 2 && b.y + b.height <= this.safeBottom + 2) return;
    const y = await this.scrollY();
    const target = b.height <= band ? b.y + y - this.safeTop - (band - b.height) / 2 : b.y + y - this.safeTop - 8;
    await this.scrollTo(target, ms);
  }

  async point(loc: Locator, o: MoveOpts = {}): Promise<{ x: number; y: number }> {
    const b = await this.box(loc);
    return { x: b.x + b.width * (o.fx ?? 0.5) + (o.dx ?? 0), y: b.y + b.height * (o.fy ?? 0.5) + (o.dy ?? 0) };
  }

  async moveTo(loc: Locator, o: MoveOpts = {}): Promise<{ x: number; y: number }> {
    if (o.reveal !== false) await this.reveal(loc);
    const p = await this.point(loc, o);
    await this.glide(p.x, p.y, o.ms);
    return p;
  }

  /** Hover = glide there; the real mouse lands too, so :hover and pointer events fire. */
  async hover(loc: Locator, o: MoveOpts = {}): Promise<void> {
    await this.moveTo(loc, o);
  }

  /** Glide, press (ripple + squash), and click with the real mouse at the same spot. */
  async click(loc: Locator, o: MoveOpts = {}): Promise<void> {
    const p = await this.moveTo(loc, o);
    const onTarget = await loc
      .evaluate((el, [x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return !!hit && (el === hit || el.contains(hit) || hit.contains(el));
      }, [p.x, p.y] as [number, number])
      .catch(() => false);
    await this.page.evaluate(([x, y]) => {
      window.__stage?.press(true);
      window.__stage?.ripple(x, y);
    }, [p.x, p.y] as [number, number]);
    if (onTarget) {
      await this.page.mouse.down();
      await sleep(70);
      await this.page.mouse.up();
    } else {
      const what = await this.page.evaluate(([x, y]) => window.__stage?.hits(x, y) ?? '', [p.x, p.y] as [number, number]);
      warn(`click target was covered at (${Math.round(p.x)},${Math.round(p.y)}) by ${what.slice(0, 80)} — using a direct click`);
      await loc.click({ timeout: 5_000 });
    }
    await sleep(90);
    await this.page.evaluate(() => window.__stage?.press(false));
  }

  /** Type like a person (deterministic jitter), at roughly `cps` characters per second. */
  async type(text: string, cps = 30): Promise<void> {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const base = 1000 / cps;
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      const pause = ch === ' ' ? base * 1.25 : /[,.!?:]/.test(ch) ? base * 2.6 : base;
      await sleep(pause * (0.7 + rnd() * 0.6));
    }
  }

  async dip(on: boolean): Promise<void> {
    await this.page.evaluate((v) => window.__stage?.dip(v), on);
    await sleep(300);
  }

  async pushIn(selector: string, scale: number, ms: number, origin = '50% 50%'): Promise<boolean> {
    return this.page.evaluate(([s, k, d, o]) => window.__stage?.pushIn(s, k, d, o) ?? false, [selector, scale, ms, origin] as [string, number, number, string]);
  }

  async replay(selector: string): Promise<number> {
    return this.page.evaluate((s) => window.__stage?.replay(s) ?? 0, selector);
  }
}
