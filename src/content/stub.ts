/**
 * TEMPORARY helpers used only by the initial content spines so the app compiles
 * before content authors finish. Content files should NOT import this once complete.
 */
import type { Misconception } from './schema';

export function stubMisconception(
  id: string,
  name: string,
  studentVoice: string,
  conceptIds: string[],
  prevalence: number,
  labId?: string,
): Misconception {
  return {
    id,
    name,
    studentVoice,
    explanation: 'TODO',
    conceptIds,
    prevalence,
    sources: [{ label: 'TODO' }],
    labId,
    bridge: 'TODO',
    keyIdeas: [{ id: 'k1', statement: 'TODO', patterns: ['todo'] }],
    flagPatterns: ['todo'],
    sproutQuestions: ['TODO?'],
  };
}
