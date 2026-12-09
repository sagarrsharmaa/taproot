/**
 * Stable recording target: production build → private snapshot → `vite preview` on a fixed port.
 *
 * Never record against the dev server: other people edit `src/` all the time and HMR reloads
 * would ruin takes. We run `npm run build`, copy `dist/` into a private temp folder (so a
 * concurrent rebuild can't swap chunks mid-take), and serve that snapshot with
 * `npx vite preview --port <port> --strictPort`. The server is killed when we are done.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { cp, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { log, run, sleep, warn } from './util.mts';

export interface Served {
  /** Base URL, e.g. http://127.0.0.1:5600/ (HashRouter routes go after "#/"). */
  base: string;
  /** Snapshot folder being served (we may add helper pages such as the title cards). */
  dir: string;
  stop(): Promise<void>;
}

export interface ServeOptions {
  root: string;
  tmp: string;
  port: number;
  /** Skip `npm run build` and serve the existing dist/ (debugging only). */
  skipBuild?: boolean;
}

async function exists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function build(root: string, tmp: string): Promise<string> {
  const dist = path.join(root, 'dist');
  log('Building the app (npm run build)…');
  try {
    await run('npm', ['run', 'build'], { cwd: root });
    return dist;
  } catch (e) {
    // A teammate's in-flight type error must not block the video: fall back to a plain Vite build.
    warn(`npm run build failed — falling back to "vite build" without the typecheck.\n${String(e).split('\n').slice(-8).join('\n')}`);
    const out = path.join(tmp, 'dist-fallback');
    await run('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { cwd: root });
    return out;
  }
}

/** If a stale `vite preview` from an earlier crashed run still owns the port, stop it. */
async function freePort(port: number): Promise<void> {
  let pids: string[] = [];
  try {
    const { stdout } = await run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t']);
    pids = stdout.toString().split(/\s+/).filter(Boolean);
  } catch {
    return; // lsof exits 1 when nothing listens
  }
  for (const pid of pids) {
    let cmd = '';
    try {
      cmd = (await run('ps', ['-o', 'command=', '-p', pid])).stdout.toString();
    } catch {
      continue;
    }
    if (/vite/.test(cmd) && /preview/.test(cmd)) {
      warn(`Port ${port} is held by a stale "vite preview" (pid ${pid}) — stopping it.`);
      try {
        process.kill(Number(pid), 'SIGTERM');
      } catch {
        /* already gone */
      }
      await sleep(600);
    } else {
      throw new Error(`Port ${port} is in use by another program (pid ${pid}: ${cmd.trim().slice(0, 120)}). Free it and re-run.`);
    }
  }
}

async function waitForHttp(url: string, timeoutMs: number, child: ChildProcess): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (child.exitCode !== null) throw new Error(`vite preview exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error(`vite preview did not answer on ${url} within ${timeoutMs / 1000}s`);
}

export async function buildAndServe(opts: ServeOptions): Promise<Served> {
  const src = opts.skipBuild ? path.join(opts.root, 'dist') : await build(opts.root, opts.tmp);
  if (!(await exists(path.join(src, 'index.html')))) throw new Error(`No build found at ${src}`);
  const dir = path.join(opts.tmp, 'site');
  await rm(dir, { recursive: true, force: true });
  await cp(src, dir, { recursive: true });
  log(`Serving a private snapshot of the build (${path.relative(opts.root, src) || src}) on port ${opts.port}`);

  await freePort(opts.port);
  const child = spawn('npx', ['vite', 'preview', '--outDir', dir, '--port', String(opts.port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: opts.root,
    detached: true, // own process group, so we can stop npx *and* vite together
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout?.on('data', (d: Buffer) => (output += d.toString()));
  child.stderr?.on('data', (d: Buffer) => (output += d.toString()));

  // Signal the whole group: npx may already have exited while vite (its child) still serves.
  const killGroup = (signal: NodeJS.Signals) => {
    if (child.pid === undefined) return;
    try {
      process.kill(-child.pid, signal);
    } catch {
      /* already gone */
    }
  };
  const onExit = () => killGroup('SIGTERM');
  process.on('exit', onExit);

  const base = `http://127.0.0.1:${opts.port}/`;
  try {
    await waitForHttp(base, 30_000, child);
  } catch (e) {
    killGroup('SIGTERM');
    throw new Error(`${String(e)}\n${output.trim().slice(-800)}`);
  }

  return {
    base,
    dir,
    async stop() {
      process.off('exit', onExit);
      killGroup('SIGTERM');
      for (let i = 0; i < 20 && child.exitCode === null; i++) await sleep(100);
      killGroup('SIGKILL');
    },
  };
}
