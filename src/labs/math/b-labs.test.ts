import { describe, expect, it } from 'vitest';
import { math } from '../../content/math';
import { mathLabsB } from './indexB';

const MC_IDS = new Set(math.misconceptions.map((m) => m.id));

describe('labs-math-b definitions', () => {
  it('exports the three assigned labs', () => {
    expect(mathLabsB.map((l) => l.id).sort()).toEqual(['lab.math.balance', 'lab.math.scaling', 'lab.math.stretch']);
  });

  for (const lab of mathLabsB) {
    describe(lab.id, () => {
      it('is linked from the misconceptions it confronts', () => {
        for (const id of lab.misconceptionIds) {
          expect(MC_IDS.has(id)).toBe(true);
          expect(math.misconceptions.find((m) => m.id === id)?.labId).toBe(lab.id);
        }
      });

      it('has 3–4 options, exactly one correct, every wrong one mapped to a real misconception', () => {
        const opts = lab.prediction.options;
        expect(opts.length).toBeGreaterThanOrEqual(3);
        expect(opts.length).toBeLessThanOrEqual(4);
        expect(opts.filter((o) => o.correct)).toHaveLength(1);
        expect(new Set(opts.map((o) => o.id)).size).toBe(opts.length);
        for (const o of opts.filter((x) => !x.correct)) expect(MC_IDS.has(o.misconceptionId ?? '')).toBe(true);
      });

      it('has complete texts; the reveal bolds the key idea; the prompt is plain text', () => {
        for (const t of [lab.title, lab.tagline, lab.setup, lab.observeInstructions, lab.reveal, lab.explainPrompt]) expect(t.trim().length).toBeGreaterThan(10);
        expect(lab.reveal).toMatch(/\*\*[^*]+\*\*/);
        expect(lab.prediction.prompt).not.toMatch(/\*/); // rendered as plain text by the lab shell
        expect(lab.domain).toBe('math');
      });
    });
  }
});
