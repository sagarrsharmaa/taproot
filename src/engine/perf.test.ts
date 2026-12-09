import { describe, expect, it } from 'vitest';
import { createSession, createSimulatedStudent, diagnose, probeItems } from './index';
import type { Domain } from '../content/schema';
import type { ItemResponse } from './types';
import { forcesFixture, randomDomain } from './fixtures';

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

function twelveResponses(domain: Domain, seed: number): ItemResponse[] {
  const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed });
  return probeItems(domain)
    .slice(0, 12)
    .map((i) => student.respond(i));
}

// Wall-clock budgets only mean something on a quiet machine. Shared CI runners are noisy, so the
// suite is skipped there (a perf blip must never block a deploy) and retried locally under load.
// Reference numbers (≈ 3 ms per diagnose()) are measured on an idle Apple M2; see docs/ENGINE.md.
describe.skipIf(!!process.env.CI)('performance budget (default inference: 4 chains × (200 burn-in + 500 samples))', { retry: 2 }, () => {
  const domains: [string, Domain][] = [
    ['forces fixture (14 concepts, 8 misconceptions)', forcesFixture()],
    ['random (14 concepts, 9 misconceptions)', randomDomain(9, { concepts: 14, misconceptions: 9, items: 27 })],
  ];

  it.each(domains)('%s: diagnose() with 12 responses < 60 ms (median)', (_n, domain) => {
    const responses = twelveResponses(domain, 3);
    diagnose(domain, responses); // warm-up (JIT)
    diagnose(domain, responses, { seed: 2 });
    const times: number[] = [];
    for (let i = 0; i < 7; i++) {
      const t0 = performance.now();
      diagnose(domain, responses, { seed: 10 + i });
      times.push(performance.now() - t0);
    }
    expect(median(times)).toBeLessThan(60);
  });

  it.each(domains)('%s: adaptive nextItem() (Gibbs + EIG over all candidates) < 60 ms (median)', (_n, domain) => {
    const responses = twelveResponses(domain, 4).slice(0, 6);
    const times: number[] = [];
    for (let i = 0; i < 8; i++) {
      const s = createSession(domain, { seed: i });
      for (const r of responses) s.record(r);
      const t0 = performance.now();
      s.nextItem();
      times.push(performance.now() - t0);
    }
    expect(median(times.slice(1))).toBeLessThan(60);
  });
});
