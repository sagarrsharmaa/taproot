import type { LabDefinition } from '../types';
import { dropTowerLab } from './b-drop-tower';
import { tossLab } from './b-toss';
import { curvedExitLab } from './b-curved-exit';

// labs-physics-b: drop tower (heavier-falls-faster), vertical toss (zero velocity ≠ zero acceleration),
// curved exit (curved memory + centrifugal).
export const physicsLabsB: LabDefinition[] = [dropTowerLab, tossLab, curvedExitLab];
