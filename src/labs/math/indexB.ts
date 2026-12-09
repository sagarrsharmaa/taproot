import type { LabDefinition } from '../types';
import { balanceLab } from './b-balance';
import { scalingLab } from './b-scaling';
import { stretchLab } from './b-stretch';

// labs-math-b: scaling (multiplying can shrink), stretch (proportion is multiplicative),
// balance (= means "same value as").
export const mathLabsB: LabDefinition[] = [scalingLab, stretchLab, balanceLab];
