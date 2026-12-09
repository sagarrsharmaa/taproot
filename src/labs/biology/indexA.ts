import type { LabDefinition } from '../types';
import { beetlesLab } from './a-beetles';
import { giraffesLab } from './a-giraffes';
import { chanceVsSelectionLab } from './a-islands';

// labs-bio-a: beetles (need-driven, individuals-evolve), chance vs selection (all-random),
// giraffes & Weismann's mice (acquired-inherited).
export const biologyLabsA: LabDefinition[] = [beetlesLab, chanceVsSelectionLab, giraffesLab];
