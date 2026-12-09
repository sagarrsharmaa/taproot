import type { LabDefinition } from '../types';
import { collisionLab } from './a-collision';
import { icePuckLab } from './a-ice-puck';
import { thrustCartLab } from './a-thrust-cart';

// labs-physics-a: ice puck (impetus), fan cart (force ≠ velocity), truck vs. car (third law).
export const physicsLabsA: LabDefinition[] = [icePuckLab, thrustCartLab, collisionLab];
