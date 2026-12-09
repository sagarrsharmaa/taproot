import type { LabDefinition } from './types';
import { physicsLabsA } from './physics/indexA';
import { physicsLabsB } from './physics/indexB';
import { mathLabsA } from './math/indexA';
import { mathLabsB } from './math/indexB';
import { biologyLabsA } from './biology/indexA';
import { biologyLabsB } from './biology/indexB';

export const LABS: LabDefinition[] = [
  ...physicsLabsA,
  ...physicsLabsB,
  ...mathLabsA,
  ...mathLabsB,
  ...biologyLabsA,
  ...biologyLabsB,
];

export function getLab(id: string | undefined): LabDefinition | undefined {
  return id ? LABS.find((l) => l.id === id) : undefined;
}

export type { LabDefinition, SimulationProps, PredictionOption } from './types';
