/**
 * Claude layer tests — a fake client is injected, so NO network calls are made.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import {
  ClaudeUnusableError,
  classifyReasonClaude,
  describeError,
  mergeSprout,
  sproutTurnClaude,
  testConnection,
  tidyReply,
  type ClaudeLike,
} from './claude';
import { domain, impetus, items } from './fixtures';
import type { AiSettings, SproutContext } from './types';

const ctx: SproutContext = { domain, misconception: impetus };
const settings: AiSettings = { enabled: true, apiKey: 'sk-ant-test', model: 'claude-sonnet-5-5' };

function message(text: string, stop_reason: Anthropic.Message['stop_reason'] = 'end_turn'): Anthropic.Message {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-5',
    content: [{ type: 'text', text, citations: null }],
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 10 },
  } as unknown as Anthropic.Message;
}

function fakeClient(respond: (body: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>) {
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client: ClaudeLike = {
    messages: {
      create: (body) => {
        calls.push(body);
        return respond(body);
      },
    },
  };
  return { client, calls };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('sproutTurnClaude', () => {
  it('sends a structured-output request with low effort and maps labels back to key idea ids', async () => {
    const { client, calls } = fakeClient(async () =>
      message(JSON.stringify({ reply: 'Ooh, so friction slows it down! What about ice?', coveredKeyIdeas: ['idea2'], misconceptionDetected: false, understood: false })),
    );
    const r = await sproutTurnClaude(ctx, [{ role: 'sprout', text: 'Hi!' }], 'friction slows things', [], settings, { client });
    expect(r.coveredKeyIdeas).toEqual(['k-friction']);
    expect(r.reply).toMatch(/friction/);

    const body = calls[0];
    expect(body.model).toBe('claude-sonnet-5-5');
    expect(body.output_config?.effort).toBe('low');
    expect(body.output_config?.format?.type).toBe('json_schema');
    expect(body).not.toHaveProperty('thinking');
    expect(body).not.toHaveProperty('temperature');
    const sys = JSON.stringify(body.system);
    expect(sys).toContain(impetus.studentVoice);
    expect(sys).toContain('idea1');
    expect(sys).not.toContain('k-friction'); // content ids are replaced by neutral labels
    const user = JSON.stringify(body.messages);
    expect(user).toContain('friction slows things');
    const schema = body.output_config?.format?.schema as { properties: { coveredKeyIdeas: { items: { enum: string[] } } } };
    expect(schema.properties.coveredKeyIdeas.items.enum).toEqual(['idea1', 'idea2', 'idea3']);
  });

  it('uses the default model when settings have none', async () => {
    const { client, calls } = fakeClient(async () => message(JSON.stringify({ reply: 'Hi', coveredKeyIdeas: [], misconceptionDetected: false, understood: false })));
    await sproutTurnClaude(ctx, [], 'hello', [], { ...settings, model: '' }, { client });
    expect(calls[0].model).toBe('claude-opus-5-5');
  });

  it.each([
    ['refusal', message('{}', 'refusal')],
    ['max_tokens', message('{"reply": "Ooh', 'max_tokens')],
    ['invalid JSON', message('not json')],
    ['schema mismatch', message(JSON.stringify({ text: 'hi' }))],
    ['empty reply', message(JSON.stringify({ reply: '  ', coveredKeyIdeas: [], misconceptionDetected: false, understood: false }))],
  ])('throws on %s so the caller can fall back', async (_label, msg) => {
    const { client } = fakeClient(async () => msg);
    await expect(sproutTurnClaude(ctx, [], 'hello', [], settings, { client })).rejects.toBeInstanceOf(ClaudeUnusableError);
  });

  it('throws on API errors', async () => {
    const { client } = fakeClient(async () => {
      throw Object.assign(new Error('401'), { status: 401 });
    });
    await expect(sproutTurnClaude(ctx, [], 'hello', [], settings, { client })).rejects.toThrow();
  });

  it('times out after 20 s', async () => {
    vi.useFakeTimers();
    const { client } = fakeClient(() => new Promise<Anthropic.Message>(() => {}));
    const p = sproutTurnClaude(ctx, [], 'hello', [], settings, { client });
    const assertion = expect(p).rejects.toThrow(/20 s/);
    await vi.advanceTimersByTimeAsync(20_001);
    await assertion;
  });

  it('drops unknown idea labels', async () => {
    const { client } = fakeClient(async () =>
      message(JSON.stringify({ reply: 'Hmm!', coveredKeyIdeas: ['idea9', 'idea1', 'idea1'], misconceptionDetected: false, understood: false })),
    );
    const r = await sproutTurnClaude(ctx, [], 'it keeps moving', [], settings, { client });
    expect(r.coveredKeyIdeas).toEqual(['k-keeps']);
  });
});

describe('mergeSprout', () => {
  const base = { reply: 'Yay!', misconceptionDetected: false, understood: false };

  it('unions regex and Claude coverage (monotonic) in key-idea order', () => {
    const r = mergeSprout(ctx, ['k-friction'], { ...base, coveredKeyIdeas: ['k-keeps'] });
    expect(r.coveredKeyIdeas).toEqual(['k-keeps', 'k-friction']);
    expect(r.source).toBe('claude');
    expect(r.growth).toBe(3);
  });

  it('requires full coverage, no misconception and Claude agreement for understood', () => {
    const all = ['k-keeps', 'k-friction', 'k-change'];
    expect(mergeSprout(ctx, all, { ...base, coveredKeyIdeas: [], understood: true }).understood).toBe(true);
    expect(mergeSprout(ctx, all, { ...base, coveredKeyIdeas: [], understood: true }).growth).toBe(4);
    expect(mergeSprout(ctx, all, { ...base, coveredKeyIdeas: [], understood: false }).understood).toBe(false);
    expect(mergeSprout(ctx, all, { ...base, coveredKeyIdeas: [], understood: true, misconceptionDetected: true }).understood).toBe(false);
    expect(mergeSprout(ctx, ['k-keeps'], { ...base, coveredKeyIdeas: [], understood: true }).understood).toBe(false);
  });
});

describe('tidyReply', () => {
  it('keeps short replies and trims rambling ones to 3 sentences', () => {
    expect(tidyReply('  Ooh!  Tell me more?  ')).toBe('Ooh! Tell me more?');
    const long = Array.from({ length: 8 }, (_, i) => `This is sentence number ${i + 1} and it is fairly long indeed.`).join(' ');
    const t = tidyReply(long);
    expect(t.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(3);
  });
});

describe('classifyReasonClaude', () => {
  const item = items[0];

  it('maps neutral misconception labels back to ids (item-tagged misconceptions first)', async () => {
    const { client, calls } = fakeClient(async () => message(JSON.stringify({ label: 'M1', confidence: 'high' })));
    const r = await classifyReasonClaude(domain, item, 'the push wears off', settings, { client });
    expect(r).toEqual({ misconceptionId: 'test.mc.impetus', correct: false, confidence: 0.9, source: 'claude' });
    expect(JSON.stringify(calls[0])).not.toContain('test.mc.impetus');
    expect(calls[0].output_config?.effort).toBe('low');
  });

  it('handles correct and unclear labels', async () => {
    const ok = fakeClient(async () => message(JSON.stringify({ label: 'correct', confidence: 'medium' })));
    expect(await classifyReasonClaude(domain, item, 'no net force', settings, { client: ok.client })).toMatchObject({ correct: true, source: 'claude' });
    const unclear = fakeClient(async () => message(JSON.stringify({ label: 'unclear', confidence: 'high' })));
    const r = await classifyReasonClaude(domain, item, 'eh', settings, { client: unclear.client });
    expect(r.correct).toBe(false);
    expect(r.misconceptionId).toBeUndefined();
  });

  it('throws on unknown labels (caller falls back to regex)', async () => {
    const { client } = fakeClient(async () => message(JSON.stringify({ label: 'M99', confidence: 'high' })));
    await expect(classifyReasonClaude(domain, item, 'x y z', settings, { client })).rejects.toBeInstanceOf(ClaudeUnusableError);
  });
});

describe('testConnection', () => {
  it('reports success with latency', async () => {
    const { client, calls } = fakeClient(async () => message('{"ok":true}'));
    const r = await testConnection('sk-ant-x', 'claude-haiku-5-5', { client });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.model).toBe('claude-haiku-5-5');
    expect(calls[0].output_config?.effort).toBe('low');
  });

  it('asks for a key when empty', async () => {
    const r = await testConnection('   ', 'claude-opus-5-5');
    expect(r).toMatchObject({ ok: false, kind: 'no-key' });
  });

  it('maps API errors to friendly messages', () => {
    expect(describeError({ status: 401 }, 'm')).toMatchObject({ kind: 'auth' });
    expect(describeError({ status: 404 }, 'claude-x')).toMatchObject({ kind: 'model' });
    expect(describeError({ status: 429 }, 'm')).toMatchObject({ kind: 'rate-limit' });
    expect(describeError({ status: 529 }, 'm')).toMatchObject({ kind: 'overloaded' });
    expect(describeError({ status: 400, error: { error: { message: 'bad thing' } } }, 'm').message).toContain('bad thing');
    expect(describeError(Object.assign(new Error('x'), { name: 'APIConnectionError' }), 'm')).toMatchObject({ kind: 'network' });
  });

  it('never leaks the key in error messages', async () => {
    const { client } = fakeClient(async () => {
      throw Object.assign(new Error('401 invalid x-api-key sk-ant-secret'), { status: 401 });
    });
    const r = await testConnection('sk-ant-secret', 'claude-opus-5-5', { client });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).not.toContain('sk-ant-secret');
  });
});
