/**
 * One "take": a CDP screencast of a page piped straight into ffmpeg.
 *
 * Playwright's built-in recordVideo is low-bitrate VP8/VP9 and smears small UI text, so we use
 * Page.startScreencast (JPEG ~q92) and feed frames to ffmpeg over stdin (image2pipe). Frames are
 * placed by their *capture* timestamps onto a constant 30 fps timeline, duplicating the latest
 * frame when the page is static — so video time is exactly wall-clock take time, which keeps the
 * narration, captions and on-screen actions in sync. Nothing piles up on disk.
 *
 * pause()/resume() cut time out of the take (used for off-camera steps behind a paper "dip").
 */
import type { CDPSession, Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import type { Stage } from './stage.mts';
import { sleep, warn } from './util.mts';

export const FPS = 30;
/** How long the writer trails real time so late-arriving frames still land in order. */
const WRITE_LAG = 0.16;

export interface Cue {
  start: number;
  end: number;
  text: string;
}

interface Frame {
  ts: number;
  buf: Buffer;
}

export class Take {
  private ff: ChildProcess | null = null;
  private cdp: CDPSession | null = null;
  private ffError = '';
  private startWall = 0;
  private pausedTotal = 0;
  private pausedAt: number | null = null;
  private queue: Frame[] = [];
  private latest: Buffer | null = null;
  private heldDuringPause: Buffer | null = null;
  private written = 0;
  private frameLimit = Number.POSITIVE_INFINITY;
  private pump: NodeJS.Timeout | null = null;
  private capTimer: NodeJS.Timeout | null = null;
  private capSent = '\u0000';
  private capSentAt = 0;
  private capBusy = false;
  private received = 0;

  constructor(
    private readonly page: Page,
    private readonly outFile: string,
    private readonly opts: { quality?: number } = {},
  ) {}

  /** Seconds of recorded time (excludes paused stretches). */
  t(): number {
    if (!this.startWall) return 0;
    const now = this.pausedAt ?? Date.now() / 1000;
    return now - this.startWall - this.pausedTotal;
  }

  async until(t: number): Promise<void> {
    while (this.t() < t) await sleep(Math.min(40, Math.max(4, (t - this.t()) * 1000)));
  }

  async start(): Promise<void> {
    this.ff = spawn(
      'ffmpeg',
      [
        '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
        // JPEG frames are full-range BT.601; convert once to tagged limited-range BT.709 for H.264.
        '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-g', String(FPS * 2),
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        this.outFile,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );
    this.ff.stderr?.on('data', (d: Buffer) => (this.ffError = (this.ffError + d.toString()).slice(-4000)));
    this.ff.stdin?.on('error', (e) => (this.ffError += `\nstdin: ${e.message}`));

    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', (f) => {
      void this.cdp?.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      this.received++;
      const buf = Buffer.from(f.data, 'base64');
      if (this.pausedAt !== null) {
        this.heldDuringPause = buf;
        return;
      }
      const captured = typeof f.metadata.timestamp === 'number' ? f.metadata.timestamp : Date.now() / 1000;
      this.queue.push({ ts: Math.max(0, captured - this.startWall - this.pausedTotal), buf });
    });
    this.startWall = Date.now() / 1000;
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: this.opts.quality ?? 92, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
    await this.nudge();
    this.pump = setInterval(() => this.writeDue(), 8);
  }

  /** Force a repaint so the screencast emits the current screen even if nothing moves. */
  private async nudge(): Promise<void> {
    await this.page
      .evaluate(() => {
        const el = document.getElementById('__stage');
        if (el) el.style.opacity = el.style.opacity === '0.999' ? '1' : '0.999';
      })
      .catch(() => {});
  }

  private writeDue(): void {
    const ff = this.ff;
    if (!ff?.stdin || ff.stdin.destroyed) return;
    const due = Math.min(this.frameLimit, Math.floor((this.t() - WRITE_LAG) * FPS) + 1);
    while (this.written < due) {
      const at = this.written / FPS;
      while (this.queue.length && this.queue[0].ts <= at + 1e-6) this.latest = this.queue.shift()!.buf;
      if (!this.latest) {
        if (!this.queue.length) return; // nothing captured yet
        this.latest = this.queue[0].buf;
      }
      ff.stdin.write(this.latest);
      this.written++;
    }
  }

  pause(): void {
    if (this.pausedAt !== null) return;
    this.pausedAt = Date.now() / 1000;
    this.heldDuringPause = null;
  }

  async resume(): Promise<void> {
    if (this.pausedAt === null) return;
    this.pausedTotal += Date.now() / 1000 - this.pausedAt;
    this.pausedAt = null;
    if (this.heldDuringPause) this.queue.push({ ts: this.t(), buf: this.heldDuringPause });
    this.heldDuringPause = null;
    await this.nudge();
  }

  /** Drive the in-page caption bar from Node on a timer, following the take clock. */
  startCaptions(stage: Stage, cues: Cue[]): void {
    const tick = async () => {
      if (this.capBusy) return;
      const t = this.t();
      const cue = cues.find((c) => t >= c.start && t < c.end);
      const text = cue?.text ?? '';
      const now = Date.now();
      // Re-send periodically too: idempotent in the page, and it heals after any reload.
      if (text === this.capSent && now - this.capSentAt < 600) return;
      this.capBusy = true;
      try {
        if (await stage.caption(text)) {
          this.capSent = text;
          this.capSentAt = now;
        }
      } finally {
        this.capBusy = false;
      }
    };
    void tick();
    this.capTimer = setInterval(() => void tick(), 30);
  }

  /** Finish the take at exactly `seconds` of recorded time. Returns the frame count. */
  async stopAt(seconds: number): Promise<number> {
    const frames = Math.max(1, Math.round(seconds * FPS));
    this.frameLimit = frames;
    await this.until(frames / FPS + WRITE_LAG + 0.02);
    this.writeDue();
    if (this.written < frames) {
      // Should not happen (the clock only moves forward), but never leave the video short.
      while (this.written < frames && this.latest) {
        this.ff?.stdin?.write(this.latest);
        this.written++;
      }
    }
    if (this.pump) clearInterval(this.pump);
    if (this.capTimer) clearInterval(this.capTimer);
    await this.cdp?.send('Page.stopScreencast').catch(() => {});
    await this.cdp?.detach().catch(() => {});
    await this.closeFfmpeg();
    if (this.received < 2) warn(`only ${this.received} screencast frame(s) arrived for ${this.outFile}`);
    return frames;
  }

  /** Abort without caring about the output (used when a scene fails and will be retried). */
  async abort(): Promise<void> {
    if (this.pump) clearInterval(this.pump);
    if (this.capTimer) clearInterval(this.capTimer);
    await this.cdp?.send('Page.stopScreencast').catch(() => {});
    await this.cdp?.detach().catch(() => {});
    try {
      this.ff?.stdin?.end();
    } catch {
      /* ignore */
    }
    this.ff?.kill('SIGKILL');
  }

  private closeFfmpeg(): Promise<void> {
    const ff = this.ff;
    if (!ff) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const done = (code: number | null) =>
        code === 0 ? resolve() : reject(new Error(`ffmpeg (take ${this.outFile}) exited ${code}: ${this.ffError.trim()}`));
      if (ff.exitCode !== null) return done(ff.exitCode);
      ff.on('close', done);
      ff.stdin?.end();
    });
  }
}
