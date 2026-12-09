import type { LabDefinition } from '../types';
import { antibioticLab } from './b-antibiotic';
import { treeOfLifeLab } from './b-tree-of-life';

// labs-bio-b: replica plating (bio.mc.mutation-on-demand) and tree of life (bio.mc.progress-ladder).
export const biologyLabsB: LabDefinition[] = [antibioticLab, treeOfLifeLab];
