/**
 * Small shared helpers for the demo-video pipeline: logging, child processes, retries.
 * Everything runs locally; nothing here touches the network except 127.0.0.1.
 */
import { spawn } from 'node:child_process';

const T0 = Date.now();

function stamp(): string {
  return `[${((Date.now() - T0) / 1000).toFixed(1).padStart(6)}s]`;
}

export function log(...parts: unknown[]): void {
  console.log(stamp(), ...parts);
}

export function warn(...parts: unknown[]): void {
  console.warn(stamp(), '⚠', ...parts);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export interface RunResult {
  stdout: Buffer;
  stderr: string;
}

/** Run a command to completion. Rejects (with the stderr tail) on a non-zero exit. */
export function run(
  cmd: string,
  args: string[],
  opts: { cwd?: string; input?: Buffer | string; env?: NodeJS.ProcessEnv; echo?: boolean } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: opts.cwd, env: opts.env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    let err = '';
    child.stdout.on('data', (d: Buffer) => {
      out.push(d);
      if (opts.echo) process.stdout.write(d);
    });
    child.stderr.on('data', (d: Buffer) => {
      err += d.toString();
      if (err.length > 200_000) err = err.slice(-100_000);
      if (opts.echo) process.stderr.write(d);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout: Buffer.concat(out), stderr: err });
      else {
        const tail = (err || Buffer.concat(out).toString()).trim().split('\n').slice(-25).join('\n');
        reject(new Error(`${cmd} ${args.slice(0, 6).join(' ')}… exited with ${code}\n${tail}`));
      }
    });
    if (opts.input !== undefined) child.stdin.end(opts.input);
    else child.stdin.end();
  });
}

/** Retry a flaky step (selector races, animations still settling). */
export async function retry<T>(label: string, fn: (attempt: number) => Promise<T>, tries = 3, delayMs = 350): Promise<T> {
  let last: unknown;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      return await fn(attempt);
    } catch (e) {
      last = e;
      if (attempt < tries) {
        warn(`${label} failed (attempt ${attempt}/${tries}): ${firstLine(e)} — retrying`);
        await sleep(delayMs * attempt);
      }
    }
  }
  throw new Error(`${label} failed after ${tries} attempts: ${firstLine(last)}`);
}

export function firstLine(e: unknown): string {
  const s = e instanceof Error ? e.message : String(e);
  return s.split('\n')[0];
}

/** Duration of a media file in seconds (ffprobe). */
export async function probeDuration(file: string): Promise<number> {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  const d = Number.parseFloat(stdout.toString().trim());
  if (!Number.isFinite(d)) throw new Error(`ffprobe could not read a duration from ${file}`);
  return d;
}

/** 0–9999 in words, for narration ("nine hundred", "ninety-four"). */
export function numberWords(n: number): string {
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const v = Math.round(Math.abs(n));
  if (v < 20) return ones[v];
  if (v < 100) return tens[Math.floor(v / 10)] + (v % 10 ? `-${ones[v % 10]}` : '');
  if (v < 1000) return `${ones[Math.floor(v / 100)]} hundred${v % 100 ? ` ${numberWords(v % 100)}` : ''}`;
  if (v < 10000) return `${ones[Math.floor(v / 1000)]} thousand${v % 1000 ? ` ${numberWords(v % 1000)}` : ''}`;
  return String(v);
}

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.round(n / 1024)} KB`;
}

export function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
