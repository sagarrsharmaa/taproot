/**
 * Narration: text → per-sentence speech (macOS `say`) → exact timelines → audio tracks + SRT.
 *
 * The narration text is read from docs/VIDEO_SCRIPT.md (8 scenes). Each sentence is synthesised
 * separately, its leading/trailing silence is trimmed, and its exact length measured, so caption
 * timing is sample-accurate. Scenes add natural gaps (~0.25 s between sentences, ~0.6 s between
 * scenes) plus deliberate holds where the picture needs time ("dwell on key moments").
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FPS } from './recorder.mts';
import { log, numberWords, run, warn } from './util.mts';

export const AUDIO_RATE = 48_000;
const SAMPLES_PER_FRAME = AUDIO_RATE / FPS;
/** Silence between scenes (the tail of every scene). */
export const SCENE_GAP = 0.6;
/** Default pause between sentences. */
export const SENTENCE_GAP = 0.25;

/** Fallback copy of docs/VIDEO_SCRIPT.md, used only if the doc can't be parsed. */
const BUILTIN: string[] = [
  "Grades show the leaves. Taproot finds the roots. Between 2010 and 2021, the average grades of ACT-tested students went up, while their test scores went down. A report card counts right answers. It can't see why a student got there.",
  "Here are two students with the same right answer. One understands. The other chose it for a reason that doesn't hold up: a misconception. A normal test marks them both correct. Taproot doesn't.",
  'Every Taproot question asks three things: your answer, your reason, and how sure you are. After each answer, a Bayesian network over a map of prerequisite concepts updates what it believes, and picks the question that will tell it the most next. A diagnosis takes at most twelve questions.',
  'Then comes the reveal. A traditional test would give this learner ⟨grade⟩. Taproot finds they understand ⟨understanding⟩, because ⟨n⟩ of their correct answers rested on misconceptions. The taproot tree draws foundations as roots underground and advanced ideas above, and marks the misconception rotting a root, ranked by how much it holds back.',
  "To repair a root, Taproot doesn't lecture. It runs a conflict lab. Predict what happens to a puck shoved across perfectly frictionless ice. Many people say it slows down and stops. Run it, and it never does. That surprise is where ideas change. A bridging analogy and fresh transfer questions make it stick.",
  'Finally, the learner teaches Sprout, a curious seedling who still believes the misconception. Sprout only grows when the learner explains the key ideas. Here the AI asks, and the learner does the thinking. It runs fully offline, or with Claude if you add your own key.',
  'Teachers see the whole class: grade against understanding for every student, the hidden strugglers a gradebook misses, and ready-made groups, each with a fifteen-minute lesson for its root.',
  'We tested the engine on nine hundred simulated learners whose hidden misconceptions we knew. Its top-ranked root cause was right ninety-four percent of the time. Next comes a classroom pilot. Taproot runs entirely in the browser, with no accounts and no tracking. Grades show the leaves. Taproot finds the roots.',
];

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9⟨“"])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cleanMarkdown(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

/**
 * Sentences per scene. Uses the doc when its structure matches what the choreography expects
 * (same sentence count per scene), so wording edits in the doc flow into the video.
 */
export async function loadNarration(root: string): Promise<string[][]> {
  const builtin = BUILTIN.map(splitSentences);
  let md = '';
  try {
    md = await readFile(path.join(root, 'docs', 'VIDEO_SCRIPT.md'), 'utf8');
  } catch {
    warn('docs/VIDEO_SCRIPT.md not found — using the built-in narration');
    return builtin;
  }
  const rows = md.split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l));
  if (rows.length !== builtin.length) {
    warn(`VIDEO_SCRIPT.md has ${rows.length} scene rows (expected ${builtin.length}) — using the built-in narration`);
    return builtin;
  }
  return rows.map((row, i) => {
    const cells = row.split('|').map((c) => c.trim());
    const sentences = splitSentences(cleanMarkdown(cells[3] ?? ''));
    if (sentences.length !== builtin[i].length) {
      warn(`Scene ${i + 1}: the doc has ${sentences.length} sentences, the choreography expects ${builtin[i].length} — using the built-in text for this scene`);
      return builtin[i];
    }
    return sentences;
  });
}

/** Caption text → what the voice should say (years, acronyms, percentages). */
export function spoken(text: string): string {
  return text
    .replace(/[⟨⟩*_`]/g, '')
    .replace(/\b20(\d\d)\b/g, (_m, yy: string) => {
      const n = Number(yy);
      return n >= 10 ? `twenty ${numberWords(n)}` : `two thousand${n ? ` ${numberWords(n)}` : ''}`;
    })
    .replace(/\bACT\b/g, 'A C T')
    .replace(/(\d+(?:\.\d+)?)\s?%/g, '$1 percent');
}

/** Prefer an installed Premium/Enhanced US voice; otherwise Samantha. Override with VOICE=… */
export async function pickVoice(): Promise<string> {
  const lines = (await run('say', ['-v', '?'])).stdout.toString().split('\n');
  const want = process.env.VOICE?.trim();
  const nameOf = (l: string) => l.split(/\s{2,}|\s+(?=[a-z]{2}_[A-Z]{2}\s)/)[0].trim();
  if (want) {
    if (!lines.some((l) => nameOf(l) === want)) throw new Error(`VOICE="${want}" is not installed (see: say -v '?')`);
    return want;
  }
  const better = lines.find((l) => /\((Premium|Enhanced)\)\s+en_US/.test(l));
  if (better) return nameOf(better);
  if (lines.some((l) => /^Samantha\s/.test(l))) return 'Samantha';
  throw new Error('The macOS voice "Samantha" is not installed (System Settings → Accessibility → Spoken Content).');
}

export interface TtsOptions {
  dir: string;
  voice: string;
  rate: number;
}

function trimSilence(pcm: Int16Array): Int16Array {
  const thr = 110; // ≈ −50 dBFS
  let a = 0;
  let b = pcm.length - 1;
  while (a < pcm.length && Math.abs(pcm[a]) < thr) a++;
  while (b > a && Math.abs(pcm[b]) < thr) b--;
  if (a >= b) return pcm;
  const pre = Math.round(AUDIO_RATE * 0.03);
  const post = Math.round(AUDIO_RATE * 0.06);
  return pcm.slice(Math.max(0, a - pre), Math.min(pcm.length, b + post));
}

/** Synthesise one phrase → 48 kHz mono PCM with silence trimmed. Cached by content. */
export async function synth(text: string, o: TtsOptions): Promise<Int16Array> {
  const key = createHash('sha1').update(`${o.voice}|${o.rate}|${text}`).digest('hex').slice(0, 16);
  const aiff = path.join(o.dir, `${key}.aiff`);
  if (!existsSync(aiff)) await run('say', ['-v', o.voice, '-r', String(o.rate), '-o', aiff, text]);
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', aiff, '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', String(AUDIO_RATE), '-']);
  const bytes = new Uint8Array(stdout); // copy → offset 0, safe for Int16Array
  return trimSilence(new Int16Array(bytes.buffer, 0, bytes.byteLength >> 1));
}

export interface SentencePlan {
  /** Caption text (exactly as shown on screen and in the SRT). */
  caption: string;
  /** Silence after the sentence (default 0.25 s; the last sentence's hold precedes the scene gap). */
  hold?: number;
  /** Optional pauses inside a long sentence, after the given phrase, to let the picture catch up. */
  breaks?: { after: string; hold: number }[];
}

export interface PartTiming {
  say: string;
  start: number;
  dur: number;
  pcm: Int16Array;
}

export interface SentenceTiming {
  caption: string;
  start: number;
  end: number;
  parts: PartTiming[];
}

export interface SceneTimeline {
  sentences: SentenceTiming[];
  /** Nominal scene length: last sentence + its hold + the scene gap. */
  duration: number;
}

function splitParts(caption: string, breaks: SentencePlan['breaks']): { text: string; hold: number }[] {
  const parts: { text: string; hold: number }[] = [];
  let rest = caption;
  for (const b of breaks ?? []) {
    const i = rest.indexOf(b.after);
    if (i < 0) {
      warn(`break "${b.after}" not found in "${caption.slice(0, 50)}…" — ignored`);
      continue;
    }
    const cut = i + b.after.length;
    parts.push({ text: rest.slice(0, cut).trim(), hold: b.hold });
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push({ text: rest, hold: 0 });
  return parts;
}

export async function buildTimeline(lead: number, plans: SentencePlan[], tts: TtsOptions): Promise<SceneTimeline> {
  let t = lead;
  const sentences: SentenceTiming[] = [];
  let lastHold = 0.4;
  for (const plan of plans) {
    const parts: PartTiming[] = [];
    const start = t;
    const pieces = splitParts(plan.caption, plan.breaks);
    for (let j = 0; j < pieces.length; j++) {
      const say = spoken(pieces[j].text);
      const pcm = await synth(say, tts);
      const dur = pcm.length / AUDIO_RATE;
      parts.push({ say, start: t, dur, pcm });
      t += dur + (j < pieces.length - 1 ? pieces[j].hold : 0);
    }
    sentences.push({ caption: plan.caption, start, end: t, parts });
    lastHold = plan.hold ?? SENTENCE_GAP;
    t += lastHold;
  }
  const end = sentences.length ? sentences[sentences.length - 1].end : lead;
  return { sentences, duration: end + lastHold + SCENE_GAP };
}

/** Caption cues for the in-page bar: shown while spoken, lingering briefly into pauses. */
export function captionCues(tl: SceneTimeline, offset = 0): { start: number; end: number; text: string }[] {
  return tl.sentences.map((s, i) => {
    const next = tl.sentences[i + 1]?.start ?? Number.POSITIVE_INFINITY;
    const linger = Math.min(next - s.end - 0.03, i === tl.sentences.length - 1 ? 1.1 : 0.8);
    return { start: offset + s.start - 0.05, end: offset + s.end + Math.max(0.12, linger), text: s.caption };
  });
}

/** The scene's narration placed on a buffer exactly `frames` video frames long. */
export function renderSceneAudio(tl: SceneTimeline | null, frames: number): Int16Array {
  const out = new Int16Array(frames * SAMPLES_PER_FRAME);
  for (const s of tl?.sentences ?? []) {
    for (const p of s.parts) {
      const off = Math.round(p.start * AUDIO_RATE);
      if (off >= out.length) continue;
      out.set(p.pcm.subarray(0, Math.min(p.pcm.length, out.length - off)), off);
    }
  }
  return out;
}

export async function writeWav(file: string, samples: Int16Array, rate = AUDIO_RATE): Promise<void> {
  const header = Buffer.alloc(44);
  const dataBytes = samples.length * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);
  await writeFile(file, Buffer.concat([header, Buffer.from(samples.buffer, samples.byteOffset, dataBytes)]));
}

function srtTime(sec: number): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

/** Balance a long caption over two lines (subtitle convention). */
function wrap(text: string, max = 46): string {
  if (text.length <= max) return text;
  const words = text.split(' ');
  let best = text;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const score = Math.abs(a.length - b.length) + (/[,:;]$/.test(a) ? -6 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = `${a}\n${b}`;
    }
  }
  return best;
}

export function toSrt(cues: { start: number; end: number; text: string }[]): string {
  return (
    cues
      .map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${wrap(c.text)}\n`)
      .join('\n')
      .trim() + '\n'
  );
}

export function logTimeline(name: string, tl: SceneTimeline): void {
  const spoken = tl.sentences.reduce((a, s) => a + s.parts.reduce((b, p) => b + p.dur, 0), 0);
  log(`  narration for ${name}: ${tl.sentences.length} sentences, ${spoken.toFixed(1)}s of speech, scene ${tl.duration.toFixed(1)}s`);
}
