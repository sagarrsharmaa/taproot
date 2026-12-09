/**
 * Self-contained test fixtures for the AI layer (not imported by the app).
 * A realistic misconception so the offline engine is exercised like real content.
 */
import type { Domain, Item, Misconception } from '../content/schema';

export const impetus: Misconception = {
  id: 'test.mc.impetus',
  name: 'Motion needs a force (impetus)',
  studentVoice: 'If nothing keeps pushing it, it slows down and stops.',
  explanation:
    'This idea makes total sense from everyday experience: a toy car you stop pushing soon stops. That happens because friction and air resistance are forces acting on it. On frictionless ice, a moving puck just keeps sliding at the same speed.',
  conceptIds: ['test.inertia'],
  prevalence: 0.6,
  sources: [{ label: 'Fixture source' }],
  labId: 'lab.test.ice-puck',
  bridge:
    'Think about a puck on an air-hockey table: with the air on, it glides almost forever. The smoother the surface, the farther it goes, so what would happen with no friction at all?',
  keyIdeas: [
    {
      id: 'k-keeps',
      statement: 'An object keeps moving at a constant velocity unless a net force acts on it.',
      patterns: ['keeps? (on )?(moving|going|sliding|gliding)', '(constant|same|steady) (speed|velocity)', 'moves? forever', "won'?t stop", 'never stops?'],
    },
    {
      id: 'k-friction',
      statement: 'Friction is a force that slows moving things down.',
      patterns: ['friction', 'air resistance', '\\bdrag\\b'],
    },
    {
      id: 'k-change',
      statement: 'A force is needed to change motion, not to keep it going.',
      patterns: ['force.*(change|speed up|slow|stop|turn)', '(change|changes|changing) (its|the) (motion|speed|velocity|direction)', 'accelerat'],
    },
  ],
  flagPatterns: [
    '(force|push).*(runs? out|used up|wears? off)',
    'needs? (a |constant |another )?(force|push) to keep (it )?(moving|going)',
    'stops? (because|when) (nothing|no one|you stop)',
    'slows? down (because|when) (nothing|no force|you stop)',
  ],
  sproutQuestions: [
    'But why does my toy car always stop when I stop pushing it?',
    'What would happen to a puck on super-slippery ice?',
    'If a force is not needed to keep things moving, what are forces for?',
    'Is there something invisible slowing things down?',
  ],
};

export const heavier: Misconception = {
  id: 'test.mc.heavier',
  name: 'Heavier objects fall faster',
  studentVoice: 'The heavy ball obviously hits the ground first.',
  explanation: 'A feather falls slowly, so it feels like weight matters. Without air resistance, all objects fall with the same acceleration.',
  conceptIds: ['test.free-fall'],
  prevalence: 0.5,
  sources: [{ label: 'Fixture source' }],
  bridge: 'Imagine two identical bricks dropped side by side. Now glue them together. Does the double brick suddenly fall twice as fast?',
  keyIdeas: [
    { id: 'h-same', statement: 'Without air resistance, all objects fall with the same acceleration.', patterns: ['same (time|rate|acceleration|speed)', 'together', 'at once'] },
    { id: 'h-air', statement: 'Air resistance is what makes light, spread-out things fall slowly.', patterns: ['air resistance', '\\bair\\b', '\\bdrag\\b'] },
  ],
  flagPatterns: ['heav(y|ier).*(falls?|drops?|lands?|hits?).*(faster|first|quicker|sooner)', 'weight makes (it|things) fall faster'],
  sproutQuestions: ['Why would a bowling ball and a tennis ball land together?', 'What makes a feather float down so slowly?'],
};

export const items: Item[] = [
  {
    id: 'test.q.puck',
    conceptId: 'test.inertia',
    representation: 'real-world',
    stem: 'A puck slides across **frictionless** ice after a shove. What happens next?',
    answers: [
      { id: 'a', text: 'It slows down and stops.', correct: false, misconceptionId: 'test.mc.impetus' },
      { id: 'b', text: 'It keeps sliding at the same speed.', correct: true },
      { id: 'c', text: 'It speeds up.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'The force from the shove gradually runs out.', correct: false, misconceptionId: 'test.mc.impetus' },
      { id: 'b', text: 'No net force acts on it, so its velocity cannot change.', correct: true },
      { id: 'c', text: 'Ice makes things speed up.', correct: false },
    ],
    explanation: 'No friction means no net force, so velocity stays constant.',
  },
];

export const domain: Domain = {
  id: 'physics',
  name: 'Forces & Motion',
  subject: 'Physics',
  tagline: 'Fixture domain',
  whyItMatters: 'Fixture',
  gradeBand: 'Grades 8–12',
  color: '#2f6fdb',
  emoji: '🚀',
  concepts: [
    { id: 'test.inertia', name: 'Inertia', summary: 'Objects keep their motion unless a net force acts.', prerequisites: [], gradeBand: 'Grades 8–10' },
    { id: 'test.free-fall', name: 'Free fall', summary: 'All objects fall with the same acceleration without air.', prerequisites: [], gradeBand: 'Grades 9–12' },
  ],
  misconceptions: [impetus, heavier],
  items,
  references: [{ label: 'Fixture' }],
};
