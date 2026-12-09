/**
 * Public AI API: offline by default, Claude when enabled, silent fallback on any failure.
 * The SDK is mocked — NO network calls are made.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { domain, impetus, items } from './fixtures';
import type { SproutContext, SproutTurn } from './types';

const create = vi.fn();

vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    messages = { create };
    constructor(_opts: unknown) {}
  }
  return { default: Anthropic, Anthropic };
});

// Minimal in-memory localStorage for the store.
const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  },
});

const api = await import('./index');
const { saveSettings } = await import('../state/store');

const ctx: SproutContext = { domain, misconception: impetus };
const opening = (): SproutTurn[] => [{ role: 'sprout', text: api.sproutOpening(ctx) }];

function reply(json: unknown, stop_reason = 'end_turn') {
  return { content: [{ type: 'text', text: JSON.stringify(json) }], stop_reason };
}

beforeEach(() => {
  mem.clear();
  create.mockReset();
});

describe('public AI API', () => {
  it('keeps every legacy export', () => {
    for (const k of ['aiAvailable', 'sproutOpening', 'sproutReply', 'classifyReason', 'safeRe']) {
      expect(typeof (api as Record<string, unknown>)[k]).toBe('function');
    }
  });

  it('is offline by default and never calls the SDK', async () => {
    expect(api.aiAvailable()).toBe(false);
    const r = await api.sproutReply(ctx, opening(), 'friction slows it down');
    expect(r.source).toBe('offline');
    expect(r.coveredKeyIdeas).toEqual(['k-friction']);
    expect(create).not.toHaveBeenCalled();
    // Exactly the SproutResult contract — no engine internals leak to the UI.
    expect(Object.keys(r).sort()).toEqual(['coveredKeyIdeas', 'growth', 'misconceptionDetected', 'reply', 'source', 'understood']);
  });

  it('needs both the toggle and a key', () => {
    saveSettings({ enabled: true, apiKey: '  ', model: 'claude-opus-5-5' });
    expect(api.aiAvailable()).toBe(false);
    saveSettings({ enabled: false, apiKey: 'sk-ant-x', model: 'claude-opus-5-5' });
    expect(api.aiAvailable()).toBe(false);
    saveSettings({ enabled: true, apiKey: 'sk-ant-x', model: 'claude-opus-5-5' });
    expect(api.aiAvailable()).toBe(true);
  });

  it('uses Claude when enabled and merges coverage', async () => {
    saveSettings({ enabled: true, apiKey: 'sk-ant-x', model: 'claude-haiku-5-5' });
    create.mockResolvedValue(reply({ reply: 'Ooh! So it just keeps gliding?', coveredKeyIdeas: ['idea1'], misconceptionDetected: false, understood: false }));
    const r = await api.sproutReply(ctx, opening(), 'friction slows it, otherwise it would glide on');
    expect(create).toHaveBeenCalledTimes(1);
    expect(r.source).toBe('claude');
    expect(r.reply).toBe('Ooh! So it just keeps gliding?');
    expect(r.coveredKeyIdeas).toEqual(['k-keeps', 'k-friction']); // Claude's paraphrase credit ∪ regex credit
  });

  it('remembers Claude-credited ideas even if the next turn falls back offline', async () => {
    saveSettings({ enabled: true, apiKey: 'sk-ant-x', model: 'claude-opus-5-5' });
    create.mockResolvedValueOnce(reply({ reply: 'Whoa!', coveredKeyIdeas: ['idea3'], misconceptionDetected: false, understood: false }));
    const h = opening();
    const first = await api.sproutReply(ctx, h, 'you only push to make it go different');
    expect(first.coveredKeyIdeas).toEqual(['k-change']);
    h.push({ role: 'learner', text: 'you only push to make it go different' }, { role: 'sprout', text: first.reply });
    create.mockRejectedValueOnce(new Error('network down'));
    const second = await api.sproutReply(ctx, h, 'hmm');
    expect(second.source).toBe('offline');
    expect(second.coveredKeyIdeas).toEqual(['k-change']);
  });

  it.each([
    ['an API error', () => create.mockRejectedValue(Object.assign(new Error('boom'), { status: 500 }))],
    ['a refusal', () => create.mockResolvedValue(reply({}, 'refusal'))],
    ['truncation', () => create.mockResolvedValue(reply({ reply: 'Oo' }, 'max_tokens'))],
    ['garbage', () => create.mockResolvedValue({ content: [{ type: 'text', text: '<html>' }], stop_reason: 'end_turn' })],
  ])('silently falls back to offline on %s', async (_label, arrange) => {
    saveSettings({ enabled: true, apiKey: 'sk-ant-x', model: 'claude-opus-5-5' });
    arrange();
    const r = await api.sproutReply(ctx, opening(), 'friction slows it down');
    expect(r.source).toBe('offline');
    expect(r.reply.length).toBeGreaterThan(10);
    expect(r.coveredKeyIdeas).toEqual(['k-friction']);
  });

  it('uses what the experiment showed (from labSummary) in offline conflicts', async () => {
    const labCtx: SproutContext = {
      ...ctx,
      labSummary:
        'In the lab the learner predicted "It slows down and stops." (a common, sensible wrong prediction); the experiment showed "It keeps sliding at the same speed."',
    };
    const r = await api.sproutReply(labCtx, [{ role: 'sprout', text: api.sproutOpening(labCtx) }], 'the push wears off');
    expect(r.misconceptionDetected).toBe(true);
    expect(r.reply).toMatch(/in your experiment, it keeps sliding at the same speed/i);
    expect(api.labHintFromSummary('nothing useful here')).toBeNull();
  });

  it('classifyReason: offline by default, Claude when enabled, regex on failure', async () => {
    const item = items[0];
    const off = await api.classifyReason(domain, item, 'the push wears off');
    expect(off).toMatchObject({ misconceptionId: 'test.mc.impetus', source: 'offline' });

    saveSettings({ enabled: true, apiKey: 'sk-ant-x', model: 'claude-opus-5-5' });
    create.mockResolvedValueOnce(reply({ label: 'correct', confidence: 'high' }));
    expect(await api.classifyReason(domain, item, 'nothing changes its velocity')).toMatchObject({ correct: true, source: 'claude' });

    create.mockRejectedValueOnce(new Error('offline'));
    expect(await api.classifyReason(domain, item, 'the push wears off')).toMatchObject({ misconceptionId: 'test.mc.impetus', source: 'offline' });
  });
});
