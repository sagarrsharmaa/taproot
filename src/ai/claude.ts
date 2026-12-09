/**
 * OPTIONAL Claude mode (bring-your-own key). Uses the official @anthropic-ai/sdk directly
 * from the browser (`dangerouslyAllowBrowser`) — the key never touches any Taproot server
 * because there is none.
 *
 * - The SDK is lazy-loaded, so the offline app never downloads it unless Claude is used.
 * - Structured outputs (`output_config.format`) guarantee parseable JSON.
 * - `output_config.effort: 'low'` keeps replies snappy. (No `thinking` param: these models
 *   reject `{type:'disabled'}` / `budget_tokens`.)
 * - Every function here may throw; the public API in index.ts catches and silently falls
 *   back to the offline engine.
 */
import type Anthropic from '@anthropic-ai/sdk';
import type { Domain, Item } from '../content/schema';
import type { AiSettings, ReasonClassification, SproutContext, SproutResult, SproutTurn } from './types';
import { resolveModel } from './models';
import { classifyPrompt, ideaLabels, sproutSchema, sproutSystemPrompt, sproutUserMessage } from './prompts';
import type { LabHint } from './offline';
import { cleanText, sentences } from './text';

export const CLAUDE_TIMEOUT_MS = 20_000;

/* ------------------------------------------------------------------ client */

export interface ClaudeRequestOptions {
  timeout?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** The slice of the SDK client we use (lets tests inject a fake — no network in tests). */
export interface ClaudeLike {
  messages: {
    create(body: Anthropic.MessageCreateParamsNonStreaming, options?: ClaudeRequestOptions): PromiseLike<Anthropic.Message>;
  };
}

type SdkModule = typeof import('@anthropic-ai/sdk');
let sdkPromise: Promise<SdkModule> | null = null;

/** The SDK code chunk itself failed to download (offline, or a stale deploy/dev-server cache). */
class SdkLoadError extends Error {
  constructor() {
    super('Could not load the Claude connector');
    this.name = 'SdkLoadError';
  }
}

function loadSdk(): Promise<SdkModule> {
  if (!sdkPromise) {
    sdkPromise = import('@anthropic-ai/sdk').catch(() => {
      sdkPromise = null; // allow a retry later
      throw new SdkLoadError();
    });
  }
  return sdkPromise;
}

let cached: { key: string; client: ClaudeLike } | null = null;

export async function getClaudeClient(apiKey: string): Promise<ClaudeLike> {
  if (cached && cached.key === apiKey) return cached.client;
  const sdk = await loadSdk();
  const client = new sdk.Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 0, timeout: CLAUDE_TIMEOUT_MS });
  cached = { key: apiKey, client: client as unknown as ClaudeLike };
  return cached.client;
}

/** Raised when Claude answered but the answer can't be used (refusal, truncation, bad JSON). */
export class ClaudeUnusableError extends Error {
  constructor(public readonly reason: string) {
    super(`Claude response unusable: ${reason}`);
    this.name = 'ClaudeUnusableError';
  }
}

class ClaudeTimeoutError extends Error {
  constructor() {
    super(`No reply within ${CLAUDE_TIMEOUT_MS / 1000} s`);
    this.name = 'ClaudeTimeoutError';
  }
}

/** One structured-output request with a hard 20 s deadline. Returns the parsed JSON object. */
async function requestJson(client: ClaudeLike, body: Anthropic.MessageCreateParamsNonStreaming): Promise<unknown> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new ClaudeTimeoutError());
    }, CLAUDE_TIMEOUT_MS);
  });
  try {
    const msg = await Promise.race([
      Promise.resolve(client.messages.create(body, { timeout: CLAUDE_TIMEOUT_MS, maxRetries: 0, signal: ctrl.signal })),
      deadline,
    ]);
    // Check why generation stopped BEFORE reading content.
    if (msg.stop_reason === 'refusal') throw new ClaudeUnusableError('refusal');
    if (msg.stop_reason === 'max_tokens' || msg.stop_reason === 'model_context_window_exceeded') {
      throw new ClaudeUnusableError(msg.stop_reason);
    }
    const text = msg.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim();
    if (!text) throw new ClaudeUnusableError('empty');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ClaudeUnusableError('invalid-json');
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/* ------------------------------------------------------------ Sprout turn */

export interface ClaudeSproutTurn {
  reply: string;
  /** Content key idea ids (already mapped back from neutral labels). */
  coveredKeyIdeas: string[];
  misconceptionDetected: boolean;
  understood: boolean;
}

/** Keep Sprout's line short even if the model rambles: max 3 sentences / ~420 chars. */
export function tidyReply(reply: string): string {
  const t = cleanText(reply).replace(/^["']|["']$/g, '');
  if (t.length <= 420) return t;
  const s = sentences(t).slice(0, 3).join(' ');
  return s.length <= 480 ? s : `${s.slice(0, 460).replace(/\s+\S*$/, '')}…`;
}

export interface ClaudeDeps {
  client?: ClaudeLike;
  lab?: LabHint | null;
}

export async function sproutTurnClaude(
  ctx: SproutContext,
  history: SproutTurn[],
  learnerText: string,
  credited: string[],
  settings: AiSettings,
  deps: ClaudeDeps = {},
): Promise<ClaudeSproutTurn> {
  if (!settings.apiKey) throw new Error('No API key');
  const client = deps.client ?? (await getClaudeClient(settings.apiKey));
  const m = ctx.misconception;
  const raw = await requestJson(client, {
    model: resolveModel(settings.model),
    max_tokens: 2048,
    system: [{ type: 'text', text: sproutSystemPrompt(ctx.domain, m, deps.lab, ctx.labSummary), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: sproutUserMessage(history, learnerText, credited, m) }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: sproutSchema(m) } },
  });
  if (!isRecord(raw) || typeof raw.reply !== 'string' || !raw.reply.trim()) throw new ClaudeUnusableError('schema');
  const labels = ideaLabels(m);
  const ids = Array.isArray(raw.coveredKeyIdeas)
    ? raw.coveredKeyIdeas
        .filter((x): x is string => typeof x === 'string')
        .map((x) => labels.toId.get(x) ?? (labels.toLabel.has(x) ? x : undefined))
        .filter((x): x is string => !!x)
    : [];
  return {
    reply: tidyReply(raw.reply),
    coveredKeyIdeas: [...new Set(ids)],
    misconceptionDetected: raw.misconceptionDetected === true,
    understood: raw.understood === true,
  };
}

/**
 * Merge Claude's judgement with the regex engine's cumulative coverage.
 * Coverage is a union (monotonic); Claude decides whether the latest message expresses
 * the misconception; `understood` requires full coverage, no misconception, and Claude's agreement.
 */
export function mergeSprout(ctx: SproutContext, offlineCovered: string[], claude: ClaudeSproutTurn): SproutResult {
  const ids = ctx.misconception.keyIdeas.map((k) => k.id);
  const covered = new Set([...offlineCovered, ...claude.coveredKeyIdeas].filter((id) => ids.includes(id)));
  const all = covered.size === ids.length;
  const understood = all && !claude.misconceptionDetected && claude.understood;
  const ratio = ids.length ? covered.size / ids.length : 0;
  const growth = (understood ? 4 : Math.max(covered.size > 0 ? 1 : 0, Math.min(3, Math.round(ratio * 4)))) as SproutResult['growth'];
  return {
    reply: claude.reply,
    coveredKeyIdeas: ids.filter((id) => covered.has(id)),
    misconceptionDetected: claude.misconceptionDetected,
    understood,
    growth,
    source: 'claude',
  };
}

/* ------------------------------------------------------- reason classifier */

export async function classifyReasonClaude(
  domain: Domain,
  item: Item,
  text: string,
  settings: AiSettings,
  deps: { client?: ClaudeLike } = {},
): Promise<ReasonClassification> {
  if (!settings.apiKey) throw new Error('No API key');
  const client = deps.client ?? (await getClaudeClient(settings.apiKey));
  const { system, user, labels, schema } = classifyPrompt(domain, item, text);
  const raw = await requestJson(client, {
    model: resolveModel(settings.model),
    max_tokens: 1024,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
  });
  if (!isRecord(raw) || typeof raw.label !== 'string') throw new ClaudeUnusableError('schema');
  const conf = raw.confidence === 'high' ? 0.9 : raw.confidence === 'medium' ? 0.7 : 0.45;
  if (raw.label === 'correct') return { correct: true, confidence: conf, source: 'claude' };
  if (raw.label === 'unclear') return { correct: false, confidence: Math.min(conf, 0.5), source: 'claude' };
  const id = labels.toId.get(raw.label);
  if (!id) throw new ClaudeUnusableError('unknown-label');
  return { misconceptionId: id, correct: false, confidence: conf, source: 'claude' };
}

/* --------------------------------------------------------- test connection */

export type ConnectionResult =
  | { ok: true; model: string; ms: number }
  | { ok: false; kind: ConnectionErrorKind; message: string };

export type ConnectionErrorKind =
  | 'no-key'
  | 'auth'
  | 'permission'
  | 'model'
  | 'rate-limit'
  | 'billing'
  | 'overloaded'
  | 'network'
  | 'timeout'
  | 'bad-request'
  | 'unknown';

/** A tiny structured-output request using the same features Sprout uses. */
export async function testConnection(apiKey: string, model: string, deps: { client?: ClaudeLike } = {}): Promise<ConnectionResult> {
  const key = apiKey.trim();
  if (!key) return { ok: false, kind: 'no-key', message: 'Paste an API key first.' };
  const resolved = resolveModel(model);
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const client = deps.client ?? (await getClaudeClient(key));
    const raw = await requestJson(client, {
      model: resolved,
      max_tokens: 512,
      messages: [{ role: 'user', content: 'Connection check. Respond with ok set to true.' }],
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false } },
      },
    });
    if (!isRecord(raw)) throw new ClaudeUnusableError('schema');
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return { ok: true, model: resolved, ms: Math.round(t1 - t0) };
  } catch (err) {
    if (err instanceof ClaudeUnusableError) {
      // Key and model both work — the tiny probe just ended unusually (e.g. truncated). That's a pass.
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return { ok: true, model: resolved, ms: Math.round(t1 - t0) };
    }
    return describeError(err, resolved);
  }
}

/** Turn any SDK/network error into a friendly, specific message. Never exposes the key. */
export function describeError(err: unknown, model: string): Extract<ConnectionResult, { ok: false }> {
  const e = (isRecord(err) || err instanceof Error ? err : {}) as { status?: unknown; name?: unknown; message?: unknown; error?: unknown };
  const status = typeof e.status === 'number' ? e.status : undefined;
  const name = typeof e.name === 'string' ? e.name : '';
  const apiMsg = extractApiMessage(e.error);

  if (name === 'SdkLoadError') {
    return { ok: false, kind: 'network', message: "Couldn't load the Claude connector. Check your internet connection, then reload the page and try again." };
  }
  if (name === 'ClaudeTimeoutError' || name === 'APIConnectionTimeoutError' || name === 'AbortError') {
    return { ok: false, kind: 'timeout', message: `No reply within ${CLAUDE_TIMEOUT_MS / 1000} seconds. Check your connection and try again.` };
  }
  if (name === 'APIConnectionError' || (err instanceof TypeError && status === undefined)) {
    return { ok: false, kind: 'network', message: "Couldn't reach Anthropic. Are you offline, or is a firewall blocking api.anthropic.com?" };
  }
  switch (status) {
    case 401:
      return { ok: false, kind: 'auth', message: "That key wasn't accepted (401). Check you copied the whole key, starting with sk-ant-." };
    case 403:
      return { ok: false, kind: 'permission', message: `This key doesn't have permission to use ${model} (403).` };
    case 404:
      return { ok: false, kind: 'model', message: `Model "${model}" wasn't found for this key (404). Try another model.` };
    case 402:
      return { ok: false, kind: 'billing', message: 'Anthropic says this account needs billing set up or more credit (402).' };
    case 429:
      return { ok: false, kind: 'rate-limit', message: 'Rate limited (429). Wait a few seconds and try again.' };
    case 400:
      return { ok: false, kind: 'bad-request', message: `Anthropic rejected the request (400)${apiMsg ? `: ${apiMsg}` : '.'}` };
    case 500:
    case 502:
    case 503:
    case 504:
    case 529:
      return { ok: false, kind: 'overloaded', message: `Anthropic is busy right now (${status}). Try again in a moment.` };
    default:
      return {
        ok: false,
        kind: 'unknown',
        message: status ? `Unexpected error from Anthropic (${status})${apiMsg ? `: ${apiMsg}` : '.'}` : 'Something went wrong while connecting. Try again.',
      };
  }
}

function extractApiMessage(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  const inner = isRecord(body.error) ? body.error : body;
  const msg = inner.message;
  return typeof msg === 'string' ? msg.slice(0, 160) : undefined;
}
