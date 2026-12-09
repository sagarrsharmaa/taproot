import type { LabDefinition } from '../types';
import { decimalZoomLab } from './a-decimal-zoom';
import { fractionAddLab } from './a-fraction-add';
import { fractionCompareLab } from './a-fraction-compare';

// labs-math-a: fraction compare (bigger denominator), fraction add (add across), decimal zoom (longer/shorter decimals).
export const mathLabsA: LabDefinition[] = [fractionCompareLab, fractionAddLab, decimalZoomLab];
