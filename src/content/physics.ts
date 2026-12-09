/**
 * Taproot — Forces & Motion (physics) domain.
 * Owner: content-physics. Design notes, misconception → item map and sources: docs/content-physics.md.
 *
 * Built on the classic mechanics misconception literature:
 *   Hestenes, Wells & Swackhamer 1992 (Force Concept Inventory) · Halloun & Hestenes 1985 ·
 *   McCloskey 1983; McCloskey, Caramazza & Green 1980 · Clement 1982, 1993 · Minstrell 1982 ·
 *   Trowbridge & McDermott 1980/1981 · Hake 1998.
 *
 * Conventions
 * - Ignore air resistance unless an item says otherwise; every item states its assumptions.
 * - Option ids are assigned "a", "b", "c", "d" by position (see `tier`). The UI shuffles display order.
 * - Distractors use students' own words from the literature. Several items are deliberate
 *   FALSE-POSITIVE traps: the right answer can be reached with a misconception reason
 *   (e.g. "friction slowly uses up the push"), so only the reason tier exposes the root.
 * - Regex sources (keyIdeas / flagPatterns) were tested against realistic learner sentences with
 *   the app's own negation-aware matcher (src/ai/text.ts); flags do not fire on correct explanations.
 */
import type { Citation, Domain, Item, Option } from './schema';

/* ------------------------------------------------------------------ ids -- */

type McId =
  | 'phys.mc.impetus'
  | 'phys.mc.force-velocity'
  | 'phys.mc.heavier-falls-faster'
  | 'phys.mc.zero-velocity-zero-accel'
  | 'phys.mc.bigger-pushes-harder'
  | 'phys.mc.curved-memory'
  | 'phys.mc.centrifugal'
  | 'phys.mc.passive-surfaces';

const IMP: McId = 'phys.mc.impetus';
const FV: McId = 'phys.mc.force-velocity';
const HF: McId = 'phys.mc.heavier-falls-faster';
const ZV: McId = 'phys.mc.zero-velocity-zero-accel';
const BP: McId = 'phys.mc.bigger-pushes-harder';
const CM: McId = 'phys.mc.curved-memory';
const CF: McId = 'phys.mc.centrifugal';
const PS: McId = 'phys.mc.passive-surfaces';

/** Marks the single correct option in a tier. */
const OK = true as const;
/** [text, mark]: mark is OK (correct), a misconception id (its signature distractor) or omitted (generic distractor). */
type Opt = readonly [text: string, mark?: typeof OK | McId];

/** Build a tier; option ids are "a", "b", "c", "d" in the order given. */
function tier(...opts: Opt[]): Option[] {
  return opts.map(([text, mark], i) => {
    const o: Option = { id: String.fromCharCode(97 + i), text, correct: mark === OK };
    if (typeof mark === 'string') o.misconceptionId = mark;
    return o;
  });
}

/**
 * Every misconception's flagPatterns pass through `flags()`, which hardens them for BOTH app matchers
 * (the negation-aware `matchPattern` in src/ai/text.ts, and the repair ExplainBox check in
 * src/components/repair/checks.ts, which only looks for negation *before* a match):
 * 1. Question guard: a sentence that ends in "?" never flags ("Would the heavier ball fall faster?").
 * 2. Negation-proof gaps: each bounded gap `[^.]{0,N}` outside a lookahead becomes a gap that cannot
 *    run across a negator, so "heavy balls do NOT fall faster" or "the truck doesn't push harder"
 *    never flag. Negators that are fixed parts of a pattern ("tables can't push") still match.
 */
const NEGATOR = "\\b(?:not|never|cannot|dont|doesnt|didnt|isnt|arent|wasnt|werent|wont|cant|wouldnt|couldnt|no longer)\\b|n't\\b";
function flags(...sources: string[]): string[] {
  return sources.map(
    (src) =>
      '(?![^.!?]*\\?)(?:' +
      src
        .replace(/(?<!\(\?[!=])\(\[\^\.\]\|\\\.\\d\)\{0,(\d+)\}/g, `(?:(?!${NEGATOR})(?:[^.]|\\.\\d)){0,$1}`)
        .replace(/(?<!\(\?[!=])\[\^\.\]\{0,(\d+)\}/g, `(?:(?!${NEGATOR})[^.]){0,$1}`) +
      ')',
  );
}

/* ------------------------------------------------------------ citations -- */

const FCI: Citation = {
  label: 'Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. The Physics Teacher, 30(3), 141–158.',
  url: 'https://doi.org/10.1119/1.2343497',
};
const HALLOUN_HESTENES: Citation = {
  label: 'Halloun, I. A., & Hestenes, D. (1985). Common sense concepts about motion. American Journal of Physics, 53(11), 1056–1065.',
};
const HAKE: Citation = {
  label:
    'Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. American Journal of Physics, 66(1), 64–74.',
  url: 'https://doi.org/10.1119/1.18809',
};
const FMCE: Citation = {
  label:
    "Thornton, R. K., & Sokoloff, D. R. (1998). Assessing student learning of Newton's laws: The Force and Motion Conceptual Evaluation and the evaluation of active learning laboratory and lecture curricula. American Journal of Physics, 66(4), 338–352.",
};
const MCCLOSKEY_83: Citation = {
  label: 'McCloskey, M. (1983). Intuitive physics. Scientific American, 248(4), 122–130.',
};
const MCCLOSKEY_80: Citation = {
  label:
    'McCloskey, M., Caramazza, A., & Green, B. (1980). Curvilinear motion in the absence of external forces: Naïve beliefs about the motion of objects. Science, 210(4474), 1139–1141.',
  url: 'https://doi.org/10.1126/science.210.4474.1139',
};
const KAISER: Citation = {
  label:
    'Kaiser, M. K., McCloskey, M., & Proffitt, D. R. (1986). Development of intuitive theories of motion: Curvilinear motion in the absence of external forces. Developmental Psychology, 22(1), 67–71.',
};
const CLEMENT_82: Citation = {
  label: "Clement, J. (1982). Students' preconceptions in introductory mechanics. American Journal of Physics, 50(1), 66–71.",
};
const CLEMENT_93: Citation = {
  label:
    "Clement, J. (1993). Using bridging analogies and anchoring intuitions to deal with students' preconceptions in physics. Journal of Research in Science Teaching, 30(10), 1241–1257.",
};
const CAMP_CLEMENT: Citation = {
  label:
    "Camp, C. W., & Clement, J. J. (1994). Preconceptions in Mechanics: Lessons Dealing with Students' Conceptual Difficulties. Kendall/Hunt.",
};
const MINSTRELL: Citation = {
  label: 'Minstrell, J. (1982). Explaining the "at rest" condition of an object. The Physics Teacher, 20(1), 10–14.',
};
const TROWBRIDGE_80: Citation = {
  label:
    'Trowbridge, D. E., & McDermott, L. C. (1980). Investigation of student understanding of the concept of velocity in one dimension. American Journal of Physics, 48(12), 1020–1028.',
};
const TROWBRIDGE_81: Citation = {
  label:
    'Trowbridge, D. E., & McDermott, L. C. (1981). Investigation of student understanding of the concept of acceleration in one dimension. American Journal of Physics, 49(3), 242–253.',
};
const CHAMPAGNE: Citation = {
  label:
    'Champagne, A. B., Klopfer, L. E., & Anderson, J. H. (1980). Factors influencing the learning of classical mechanics. American Journal of Physics, 48(12), 1074–1079.',
};
const MALONEY: Citation = {
  label: "Maloney, D. P. (1984). Rule-governed approaches to physics: Newton's third law. Physics Education, 19(1), 37–42.",
};
const BROWN: Citation = {
  label:
    "Brown, D. E. (1989). Students' concept of force: The importance of understanding Newton's third law. Physics Education, 24(6), 353–358.",
};
const GARDNER: Citation = {
  label: 'Gardner, P. L. (1984). Circular motion: Some post-instructional alternative frameworks. Research in Science Education, 14, 136–145.',
};
const VIENNOT: Citation = {
  label: 'Viennot, L. (1979). Spontaneous reasoning in elementary dynamics. European Journal of Science Education, 1(2), 205–221.',
};

/* -------------------------------------------------------------- figures -- */
// Inline SVG figures: viewBox-based, palette colors only, no ids/markers (safe to repeat on a page),
// role="img" + aria-label so screen-reader users get the same information as the picture.

const INK = '#1d2a22';
const SOFT = '#46564c';
const MUTED = '#7d8a82';
const LINE = '#e3dccd';
const SURFACE = '#fffdf8';
const BLUE = '#2f6fdb';
const ROOT = '#c8924f';
const ROOT_LIGHT = '#e8c48a';

function svg(w: number, h: number, label: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" font-size="13">${body}</svg>`;
}
/** Numbered badge used to label strips and candidate paths. */
function badge(x: number, y: number, n: number): string {
  return `<circle cx="${x}" cy="${y}" r="10" fill="${SURFACE}" stroke="${INK}" stroke-width="1.5"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-weight="700" fill="${INK}">${n}</text>`;
}
function dots(cx: number[] | number, cy: number[] | number, r: number): string {
  const xs = Array.isArray(cx) ? cx : [];
  const ys = Array.isArray(cy) ? cy : [];
  const n = Math.max(xs.length, ys.length);
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle cx="${Array.isArray(cx) ? cx[i] : cx}" cy="${Array.isArray(cy) ? cy[i] : cy}" r="${r}"/>`;
  return `<g fill="${BLUE}">${out}</g>`;
}
const DASH = `fill="none" stroke="${SOFT}" stroke-width="2" stroke-dasharray="5 4"`;

/** Vertical strobe strips for a ball tossed straight up (flash every 0.1 s). */
const TOSS_SVG = svg(
  300,
  220,
  "Three vertical strips of dots, numbered 1 to 3, showing the ball's position every 0.1 s from the hand (bottom) to the top. Strip 1: the gaps shrink steadily toward the top. Strip 2: the gaps are all equal. Strip 3: the same shrinking gaps, then three flashes land on the same spot at the top.",
  `<path d="M70 12V188M150 12V188M230 12V188" stroke="${LINE}" stroke-width="2"/>` +
    `<path d="M40 193H258" stroke="${SOFT}" stroke-width="1.5" stroke-dasharray="4 4"/><text x="262" y="197" fill="${SOFT}" font-size="11">hand</text>` +
    `<path d="M20 150V54" stroke="${SOFT}" stroke-width="2"/><path d="M14 60l6-12 6 12z" fill="${SOFT}"/><text x="20" y="168" text-anchor="middle" fill="${SOFT}" font-size="11">up</text>` +
    // Strip 1 (correct): gaps 10:8:6:4:2, uniform deceleration; the top falls just after the last flash.
    dots(70, [184, 130, 86.8, 54.4, 32.8, 22], 4.5) +
    dots(150, [184, 151.6, 119.2, 86.8, 54.4, 22], 4.5) +
    dots(230, [184, 130, 86.8, 54.4, 32.8, 22], 4.5) +
    `<circle cx="230" cy="22" r="9" fill="none" stroke="${BLUE}" stroke-width="1.5"/><text x="244" y="26" fill="${INK}" font-size="12">×3</text>` +
    badge(70, 207, 1) +
    badge(150, 207, 2) +
    badge(230, 207, 3),
);

/** Horizontal strobe strips for a puck on frictionless ice (flash every 0.5 s). */
const PUCK_SVG = svg(
  320,
  150,
  "Three strips of dots, numbered 1 to 3, showing the puck's position every 0.5 s as it moves to the right. Strip 1: equal gaps. Strip 2: the gaps get smaller. Strip 3: the gaps get bigger.",
  `<text x="40" y="17" fill="${SOFT}" font-size="12">motion</text><path d="M86 13H134" stroke="${SOFT}" stroke-width="2"/><path d="M132 8l10 5-10 5z" fill="${SOFT}"/>` +
    `<path d="M34 55H306M34 97H306M34 139H306" stroke="${LINE}" stroke-width="2"/>` +
    dots([40, 92, 144, 196, 248, 300], 46, 6) +
    dots([40, 116, 178, 228, 268, 300], 88, 6) +
    dots([40, 72, 112, 162, 224, 300], 130, 6) +
    badge(16, 46, 1) +
    badge(16, 88, 2) +
    badge(16, 130, 3),
);

/** Velocity–time graph of a cart shoved up a smooth ramp. */
const RAMP_SVG = svg(
  300,
  200,
  'Velocity–time graph. The velocity starts at +4 m/s at t = 0, falls in a straight line through 0 at t = 2 s, and reaches −4 m/s at t = 4 s. The point at t = 2 s is marked.',
  `<path d="M50 23H260M50 59H260M50 131H260M50 167H260M100 15V185M150 15V185M200 15V185M250 15V185" stroke="${LINE}"/>` +
    `<path d="M50 186V14M50 95H270" stroke="${SOFT}" stroke-width="1.5"/><path d="M45 18l5-10 5 10zM266 90l10 5-10 5z" fill="${SOFT}"/>` +
    `<text x="58" y="14" fill="${INK}" font-size="12">v (m/s)</text><text x="282" y="86" text-anchor="end" fill="${INK}" font-size="12">t (s)</text>` +
    `<g fill="${SOFT}" font-size="12" text-anchor="end"><text x="44" y="27">+4</text><text x="44" y="63">+2</text><text x="44" y="99">0</text><text x="44" y="135">−2</text><text x="44" y="171">−4</text></g>` +
    `<g fill="${SOFT}" font-size="12" text-anchor="middle"><text x="100" y="113">1</text><text x="150" y="113">2</text><text x="200" y="113">3</text><text x="250" y="113">4</text></g>` +
    `<path d="M50 23L250 167" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="150" cy="95" r="5.5" fill="${SURFACE}" stroke="${INK}" stroke-width="2"/><text x="160" y="84" fill="${INK}" font-weight="600">t = 2 s</text>`,
);

/** Golf ball at the top of its flight. */
const GOLF_SVG = svg(
  320,
  172,
  "A golf ball's curved path through the air, from the tee on the left to the ground on the right. The ball is shown at the highest point of the path, moving to the right.",
  `<path d="M10 150H310" stroke="${SOFT}" stroke-width="2"/>` +
    `<path d="M30 150Q160-70 290 150" fill="none" stroke="${MUTED}" stroke-width="2" stroke-dasharray="6 5"/>` +
    `<path d="M172 40H210" stroke="${BLUE}" stroke-width="2.5"/><path d="M208 34l12 6-12 6z" fill="${BLUE}"/><text x="226" y="44" fill="${BLUE}" font-size="12">motion</text>` +
    `<circle cx="160" cy="40" r="8" fill="${SURFACE}" stroke="${BLUE}" stroke-width="3"/>` +
    `<text x="160" y="22" text-anchor="middle" fill="${INK}" font-weight="600">highest point</text>` +
    `<path d="M30 150v-9" stroke="${INK}" stroke-width="2"/><text x="30" y="166" text-anchor="middle" fill="${SOFT}" font-size="12">tee</text>`,
);

/** Cart rolling left with two horizontal forces. */
const CART_SVG = svg(
  320,
  140,
  'A cart moving to the left. A long 12 N force arrow points to the right and a short 4 N force arrow points to the left.',
  `<path d="M10 124H310" stroke="${SOFT}" stroke-width="2"/>` +
    `<path d="M188 36H142" stroke="${BLUE}" stroke-width="2.5" stroke-dasharray="5 4"/><path d="M144 30l-12 6 12 6z" fill="${BLUE}"/>` +
    `<text x="160" y="22" text-anchor="middle" fill="${BLUE}" font-size="12">velocity (moving left)</text>` +
    `<rect x="125" y="70" width="70" height="34" rx="4" fill="${ROOT_LIGHT}" stroke="${INK}" stroke-width="1.5"/>` +
    `<circle cx="142" cy="113" r="9" fill="${SOFT}"/><circle cx="178" cy="113" r="9" fill="${SOFT}"/>` +
    `<path d="M195 87H276" stroke="${INK}" stroke-width="3"/><path d="M274 80l14 7-14 7z" fill="${INK}"/><text x="240" y="76" text-anchor="middle" fill="${INK}" font-weight="700">12 N</text>` +
    `<path d="M125 87H108" stroke="${INK}" stroke-width="3"/><path d="M110 80l-14 7 14 7z" fill="${INK}"/><text x="108" y="76" text-anchor="middle" fill="${INK}" font-weight="700">4 N</text>`,
);

/** Top view of a curved tube with four candidate exit paths (McCloskey, Caramazza & Green 1980). */
const TUBE_SVG = svg(
  300,
  220,
  "Top view of a curved tube bent through more than half a circle. The ball enters at the lower right and leaves at the top, moving right. Four dashed paths start where it leaves: path 1 keeps curving along the tube's circle; path 2 is a straight line continuing to the right; path 3 bends outward, away from the centre; path 4 curves gently, then straightens.",
  `<text x="10" y="20" fill="${MUTED}" font-size="12">top view</text>` +
    `<path d="M142 172A60 60 0 1 1 100 70" fill="none" stroke="${INK}" stroke-width="16"/>` +
    `<path d="M142 172A60 60 0 1 1 100 70" fill="none" stroke="${SURFACE}" stroke-width="11"/>` +
    `<path d="M174 144L156 162" stroke="${BLUE}" stroke-width="2"/><path d="M152 158l-2 10 10-2z" fill="${BLUE}"/><text x="178" y="142" fill="${BLUE}" font-size="12">in</text>` +
    `<g ${DASH}><path d="M100 70A60 60 0 0 1 146 91"/><path d="M100 70H262"/><path d="M100 70Q165 70 228 26"/><path d="M100 70Q150 70 190 95L246 130"/></g>` +
    `<circle cx="100" cy="70" r="5" fill="${BLUE}"/><text x="88" y="58" text-anchor="end" fill="${BLUE}" font-size="12">out</text>` +
    badge(146, 91, 1) +
    badge(262, 70, 2) +
    badge(228, 26, 3) +
    badge(246, 130, 4),
);

/** Top view of a stone whirled on a string; the string breaks at P. */
const STRING_SVG = svg(
  300,
  220,
  'Top view of a stone whirled on a string in a circle, moving clockwise. The string breaks when the stone is at point P, at the top of the circle. Three dashed paths start at P: path 1 is a straight line to the right, along the tangent; path 2 goes straight up, away from the centre; path 3 curves at first, then straightens.',
  `<text x="10" y="20" fill="${MUTED}" font-size="12">top view</text>` +
    `<circle cx="120" cy="140" r="70" fill="none" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="3 5"/>` +
    `<path d="M184 128l6 12 6-12z" fill="${MUTED}"/>` +
    `<path d="M120 140V70" stroke="${INK}" stroke-width="1.5"/><circle cx="120" cy="140" r="3.5" fill="${INK}"/>` +
    `<text x="120" y="160" text-anchor="middle" fill="${SOFT}" font-size="12">centre</text>` +
    `<g ${DASH}><path d="M120 70H268"/><path d="M120 70V16"/><path d="M120 70Q166 70 198 94L242 127"/></g>` +
    `<circle cx="120" cy="70" r="7" fill="${BLUE}"/><text x="104" y="66" text-anchor="end" fill="${INK}" font-weight="700">P</text>` +
    badge(268, 70, 1) +
    badge(120, 16, 2) +
    badge(242, 127, 3),
);

/** Ball rolling off a table edge with four candidate paths. */
const EDGE_SVG = svg(
  300,
  210,
  'A ball rolling to the right along a high table reaches the edge. Four dashed paths start at the edge: path 1 goes straight out horizontally, then turns sharply straight down; path 2 is a smooth curve that bends more and more steeply downward; path 3 is a straight slanted line down; path 4 drops straight down beside the table.',
  `<path d="M8 198H292" stroke="${SOFT}" stroke-width="2"/>` +
    `<rect x="10" y="40" width="82" height="8" fill="${ROOT}"/><rect x="18" y="48" width="6" height="150" fill="${ROOT}"/><rect x="78" y="48" width="6" height="150" fill="${ROOT}"/>` +
    `<path d="M44 18H68" stroke="${BLUE}" stroke-width="2"/><path d="M66 13l10 5-10 5z" fill="${BLUE}"/>` +
    `<circle cx="84" cy="32" r="8" fill="${BLUE}"/>` +
    `<g ${DASH}><path d="M92 32H170V186"/><path d="M92 32Q171 32 250 186"/><path d="M92 32L140 186"/><path d="M98 40V186"/></g>` +
    badge(170, 186, 1) +
    badge(250, 186, 2) +
    badge(140, 186, 3) +
    badge(98, 186, 4),
);

/* ---------------------------------------------------------------- items -- */

const probeItems: Item[] = [
  /* ---------- Position & displacement ---------- */
  {
    id: 'phys.q.toss-strobe',
    conceptId: 'phys.position',
    alsoTests: ['phys.acceleration', 'phys.free-fall'],
    representation: 'visual',
    stem: "A ball is tossed straight up. A camera flashes every 0.1 s as the ball rises from the hand to its highest point. Which strip shows the ball's positions? (Ignore air resistance.)",
    figureSvg: TOSS_SVG,
    answers: tier(
      ['Strip 2 — the gaps between dots stay equal all the way up.', FV],
      ['Strip 3 — the gaps shrink, then it sits at the top for 3 flashes.', ZV],
      ['Strip 1 — the gaps shrink steadily, right up to the top.', OK],
    ),
    reasons: tier(
      ['Gravity is a steady force, so the ball rises at a steady speed.', FV],
      ['Gravity removes the same amount of speed every 0.1 s, all the way up.', OK],
      ['At the top it has stopped, so its acceleration is zero and it hangs there.', ZV],
      ["The throw's upward force fades until gravity balances it at the top.", IMP],
    ),
    explanation:
      'Once the ball leaves the hand, gravity is the only force, so its velocity drops by about 1 m/s every 0.1 s and the gaps shrink evenly all the way up. At the top its velocity is zero for just an instant — its acceleration is still 9.8 m/s² downward, so the next flash already catches it falling. A steady force gives a steady *acceleration*, not a steady speed.',
  },
  {
    id: 'phys.q.puck-strobe',
    conceptId: 'phys.position',
    alsoTests: ['phys.inertia'],
    representation: 'visual',
    stem: "A puck is shoved across a long sheet of **frictionless** ice and let go. A camera flashes every 0.5 s after the hand lets go. Which strip shows the puck's positions?",
    figureSvg: PUCK_SVG,
    answers: tier(
      ['Strip 1 — the gaps all stay the same.', OK],
      ['Strip 2 — the gaps get smaller and smaller.', IMP],
      ['Strip 3 — the gaps get bigger and bigger.'],
    ),
    reasons: tier(
      ['The force from the shove wears off, so it covers less ground each time.', IMP],
      ['The force from the shove stays in the puck and carries it along.', IMP],
      ['Ice is so slippery that the puck keeps picking up speed.'],
      ['With no force along its path, it covers equal distances in equal times.', OK],
    ),
    explanation:
      "After the hand lets go, nothing pushes the puck forward or backward, so the net force is zero and its velocity can't change: equal distances in equal times. The puck doesn't carry a 'force from the shove' — a force exists only while two objects interact. On real ice, a little friction would make the gaps shrink slowly.",
  },

  /* ---------- Velocity ---------- */
  {
    id: 'phys.q.swing-top',
    conceptId: 'phys.velocity',
    alsoTests: ['phys.acceleration'],
    representation: 'real-world',
    stem: 'A parent gives a child on a swing one big push and steps back. The child swings up to her highest point. At that exact instant, what is her velocity?',
    answers: tier(
      ['Small, but she is still moving forward.'],
      ['Zero — at that instant she is not moving.', OK],
      ['Pointing down, the way gravity pulls her.'],
      ['At its largest, since she is at her highest point.'],
    ),
    reasons: tier(
      ['Her velocity flips from forward to backward, passing through zero.', OK],
      ["The parent's push has been used up by the time she gets there.", IMP],
      ['She has stopped, so for that moment she is not accelerating either.', ZV],
      ['The higher she swings, the faster she must be going.'],
    ),
    explanation:
      "At the highest point she is switching from moving forward to moving backward, so her velocity is zero — but only for an instant. Gravity is still pulling on her, so she is still accelerating (back down the arc) and never pauses. Nothing was 'used up' on the way: she slowed because gravity pulled against her motion as she rose. Saying 'zero' is right; thinking she stops accelerating is the hidden root.",
  },
  {
    id: 'phys.q.track-exit',
    conceptId: 'phys.velocity',
    alsoTests: ['phys.inertia'],
    representation: 'numeric',
    stem: 'A marble rolls through a curved plastic tube lying flat on a table. It comes out of the end moving **north** at 0.5 m/s. Just after it leaves the tube (ignore friction), what is its velocity?',
    answers: tier(
      ['0.5 m/s, but still turning the way the tube curved.', CM],
      ['Less than 0.5 m/s north, as the tube no longer pushes it.', IMP],
      ['0.5 m/s, heading north in a straight line.', OK],
      ['0.5 m/s, but swerving outward, away from the curve.', CF],
    ),
    reasons: tier(
      ['It built up a curving motion in the tube that fades only gradually.', CM],
      ['Nothing pushes it sideways now, so its velocity stops changing.', OK],
      ['The curve gave it an outward force that now pushes it sideways.', CF],
      ['Without the tube pushing it along, it starts to lose speed.', IMP],
    ),
    explanation:
      'Inside the tube, the wall pushes the marble sideways, and that push is what bends its path. The moment it leaves, the sideways push is gone, so nothing changes its velocity: it carries on at 0.5 m/s north in a straight line. Objects keep their velocity, not the shape of their old path.',
  },

  /* ---------- Acceleration ---------- */
  {
    id: 'phys.q.toss-top-accel',
    conceptId: 'phys.acceleration',
    alsoTests: ['phys.free-fall'],
    representation: 'verbal',
    stem: 'A ball is thrown straight up. Ignoring air resistance, what is its acceleration at the very top of its flight?',
    answers: tier(
      ['9.8 m/s² upward.'],
      ['Zero at that instant.', ZV],
      ['Downward, but less than 9.8 m/s².'],
      ['9.8 m/s² downward.', OK],
    ),
    reasons: tier(
      ['Gravity still pulls, so its velocity keeps changing from up to down.', OK],
      ['The upward force of the throw and gravity cancel out at the top.', IMP],
      ["It isn't moving at that instant, so it can't be accelerating either.", ZV],
      ['Acceleration points the way the ball was moving, which is up.'],
    ),
    explanation:
      "Velocity and acceleration are different quantities. At the top the velocity is zero for an instant, but gravity hasn't switched off: it is still changing the velocity at 9.8 m/s² downward, from 'moving up' to 'moving down'. If the acceleration were really zero there, the ball would stay floating at the top.",
  },
  {
    id: 'phys.q.ramp-graph',
    conceptId: 'phys.acceleration',
    alsoTests: ['phys.velocity'],
    representation: 'visual',
    stem: "A cart is shoved up a smooth ramp. It rolls up, stops for an instant, and rolls back down. The graph shows its velocity, with **up the ramp** counted as positive. What is the cart's acceleration at **t = 2 s**?",
    figureSvg: RAMP_SVG,
    answers: tier(
      ['4 m/s² down the ramp.'],
      ['2 m/s² up the ramp.'],
      ['0 m/s² at that instant.', ZV],
      ['2 m/s² down the ramp.', OK],
    ),
    reasons: tier(
      ["Acceleration is the graph's slope, and the slope never changes.", OK],
      ['Where the velocity is zero, the acceleration must be zero too.', ZV],
      ['Acceleration is read from how high or low the line is.'],
      ['At the turning point the shove has run out, so nothing acts on it.', IMP],
    ),
    explanation:
      'Acceleration is the *slope* of a velocity–time graph. The velocity falls from +4 m/s to −4 m/s in 4 s, so the acceleration is −2 m/s² (2 m/s² down the ramp) at every instant — including t = 2 s, where the line crosses zero without changing its steepness. Gravity pulls the cart down the slope the whole time, on the way up and on the way down.',
  },

  /* ---------- Force as an interaction ---------- */
  {
    id: 'phys.q.golf-top',
    conceptId: 'phys.force',
    alsoTests: ['phys.projectile'],
    representation: 'visual',
    stem: 'A golf ball has been hit and is flying through the air. The picture shows it at the highest point of its path. Ignoring air resistance, which force(s) act on the ball at that point?',
    figureSvg: GOLF_SVG,
    answers: tier(
      ['Only gravity, pulling it down.', OK],
      ['No forces at all — at the top it is weightless for a moment.', ZV],
      ['Gravity down, and the force of the hit pushing it forward.', IMP],
      ['Gravity down, and an upward lift that balances it.'],
    ),
    reasons: tier(
      ['The force of the hit travels with the ball and keeps it going forward.', IMP],
      ['It is moving forward, so there has to be a forward force on it.', FV],
      ['The club touched it only for an instant; now only Earth pulls on it.', OK],
      ['It has stopped rising, so for an instant gravity stops acting.', ZV],
    ),
    explanation:
      'A force needs an agent — something doing the pushing or pulling. The club pushed the ball only while they were in contact; after that, the only thing interacting with the ball (ignoring air) is Earth, so gravity is the only force. The ball keeps moving forward without a forward force because no horizontal force acts to change its horizontal velocity.',
  },
  {
    id: 'phys.q.box-letgo',
    conceptId: 'phys.force',
    alsoTests: ['phys.friction'],
    representation: 'real-world',
    stem: 'You slide a heavy box across a rough floor and let go. It slides on for a moment before stopping. **While it is still sliding** (after your hands leave it), which horizontal force(s) act on the box? (Ignore air resistance.)',
    answers: tier(
      ['Your push, fading away, plus friction from the floor.', IMP],
      ['A forward force just big enough to match friction.', FV],
      ['None — the floor only holds the box up.', PS],
      ['Only friction from the floor, pointing backward.', OK],
    ),
    reasons: tier(
      ['Your push stays in the box for a while and slowly fades.', IMP],
      ['Your push ended when you let go; only the floor still rubs on it.', OK],
      ['It is still moving forward, so something must still push it forward.', FV],
      ["A floor can't push on a box; it just stops it from falling.", PS],
    ),
    explanation:
      'Your push acted only while your hands touched the box. Once you let go, the only thing pushing on it horizontally is the floor, and friction points backward — which is exactly why the box slows down and stops. The box keeps moving for a moment without any forward force, because a force is needed to change motion, not to keep it going.',
  },

  /* ---------- Net force ---------- */
  {
    id: 'phys.q.elevator',
    conceptId: 'phys.net-force',
    alsoTests: ['phys.inertia'],
    representation: 'real-world',
    stem: 'An elevator is pulled upward by its cable at a **steady speed**. Ignoring friction and air resistance, how does the upward pull of the cable compare with the downward pull of gravity on the elevator?',
    answers: tier(
      ["The cable's pull is greater than gravity.", FV],
      ["The cable's pull is less than gravity."],
      ["The cable's pull equals gravity.", OK],
      ['It depends on how fast the elevator is going.', FV],
    ),
    reasons: tier(
      ['The upward force has to win, or the elevator could not keep rising.', FV],
      ['Gravity gets much weaker as the elevator goes higher.'],
      ['The faster it rises, the bigger the pull it needs.', FV],
      ['Steady speed means zero net force, so the two forces balance.', OK],
    ),
    explanation:
      "Steady speed in a straight line means zero acceleration, so the net force must be zero: the cable's pull exactly balances gravity. An unbalanced upward force would make the elevator speed up, not just keep rising. The cable pulls harder than gravity only while the elevator is speeding up.",
  },
  {
    id: 'phys.q.cart-forces',
    conceptId: 'phys.net-force',
    alsoTests: ['phys.second-law'],
    representation: 'numeric',
    stem: 'A cart is rolling to the **left**. At this moment two forces act on it: 12 N to the right and 4 N to the left, as shown. What is the net force, and what happens next?',
    figureSvg: CART_SVG,
    answers: tier(
      ['8 N to the left — it keeps rolling left.', FV],
      ['16 N — the two forces add together.'],
      ['8 N to the right — it instantly rolls right.', FV],
      ['8 N to the right — it slows down.', OK],
    ),
    reasons: tier(
      ['The net force points against the motion, so the cart slows.', OK],
      ['An object always moves in the direction of the net force on it.', FV],
      ['Forces in opposite directions add up to a bigger total.'],
      ['The biggest single force decides where the cart goes.'],
    ),
    explanation:
      'Net force = 12 N right − 4 N left = 8 N to the right. A net force changes velocity in its own direction, so a rightward net force makes this leftward-moving cart slow down; if the forces stay the same it will stop and then start moving right. The net force tells you the direction of the *acceleration*, not the direction of motion.',
  },

  /* ---------- Contact (normal) forces ---------- */
  {
    id: 'phys.q.book-table',
    conceptId: 'phys.normal-force',
    alsoTests: ['phys.net-force'],
    representation: 'real-world',
    stem: 'A book is resting on a table. Which forces act **on the book**?',
    answers: tier(
      ['Gravity down, and an upward push from the table.', OK],
      ['Only gravity, pulling it down.', PS],
      ["No forces at all, since it isn't moving."],
      ['Gravity down, and air pressure pressing it down.'],
    ),
    reasons: tier(
      ["A table isn't alive or powered, so it can't push; it just gets in the way.", PS],
      ['If something is at rest, there are no forces acting on it.'],
      ['The tabletop squashes very slightly and pushes back, like a stiff spring.', OK],
      ['Gravity is too weak to matter for something as light as a book.'],
    ),
    explanation:
      "If gravity were the only force, the book would speed up downward right through the table. The tabletop compresses a tiny amount — like a very stiff spring — and pushes up with a *normal force* equal to the book's weight. The two forces balance, so the net force is zero and the book stays at rest.",
  },
  {
    id: 'phys.q.lean-wall',
    conceptId: 'phys.normal-force',
    alsoTests: ['phys.third-law'],
    representation: 'real-world',
    stem: 'You lean against a wall, pushing on it with a force of 100 N. Nothing moves. Does the wall push on you?',
    answers: tier(
      ['No — nothing is moving, so there are no forces.'],
      ['Yes — but with less than 100 N.', BP],
      ['Yes — with a force of 100 N.', OK],
      ['No — a wall can only block you.', PS],
    ),
    reasons: tier(
      ["You're the one doing the pushing, so your force must be bigger.", BP],
      ['Walls are not alive or powered, so they cannot exert forces.', PS],
      ['The wall pushes back just as hard because it is so much heavier than you.', BP],
      ['The wall compresses slightly and pushes back; pushes come in pairs.', OK],
    ),
    explanation:
      "Pushes always come in pairs: if you push the wall with 100 N, the wall pushes you with 100 N in the opposite direction (Newton's third law). The wall does this the way a spring does, by compressing a tiny, invisible amount. Mass doesn't enter into it — the pair is equal however heavy, alive or 'active' each object is.",
  },

  /* ---------- Friction ---------- */
  {
    id: 'phys.q.rolling-ball',
    conceptId: 'phys.friction',
    alsoTests: ['phys.inertia'],
    representation: 'real-world',
    stem: 'A ball is kicked across a level carpet. It rolls more and more slowly and finally stops. Why does it slow down?',
    answers: tier(
      ['Gravity pulls down on it and drags it to a stop.'],
      ['Friction from the carpet acts against its motion.', OK],
      ['Only the air slows it; the carpet just holds it up.', PS],
    ),
    reasons: tier(
      ['Friction slowly uses up the push that the kick stored in the ball.', IMP],
      ['With no backward force, it would roll at a steady speed forever.', OK],
      ['Moving things naturally come to rest once their push is over.', IMP],
      ['A floor can hold a ball up, but it cannot push it sideways.', PS],
    ),
    explanation:
      "The carpet's friction (plus a little air resistance) pushes backward on the ball — the carpet's fibres squash and drag on it — and that backward force is what slows it. The ball never contained a 'force from the kick' to use up: the kick's force existed only while foot and ball were touching. So 'friction' is the right answer, but picturing friction draining a supply of 'kick' inside the ball is the hidden root. On a perfectly frictionless surface the ball would keep rolling at the same speed forever.",
  },
  {
    id: 'phys.q.push-crate',
    conceptId: 'phys.friction',
    alsoTests: ['phys.net-force'],
    representation: 'real-world',
    stem: 'You push a crate across a rough floor so that it slides at a **steady speed**. How does your push compare with the friction force on the crate?',
    answers: tier(
      ['Your push is equal to the friction force.', OK],
      ['Your push is bigger than the friction force.', FV],
      ['There is no friction — the floor only holds it up.', PS],
      ['Your push is smaller than the friction force.'],
    ),
    reasons: tier(
      ["If your push weren't bigger, the crate would slow down and stop.", FV],
      ['They are an action–reaction pair, so they must be equal.'],
      ['Friction only acts while something is starting to move.'],
      ['Steady speed means zero net force, so the two forces cancel.', OK],
    ),
    explanation:
      "Steady speed in a straight line means the velocity isn't changing, so the net force is zero: your push and friction are equal and opposite. You only need to push harder than friction to *speed the crate up*. Careful: your push and friction are not a third-law pair — they act on the same object and come from two different interactions.",
  },

  /* ---------- Inertia ---------- */
  {
    id: 'phys.q.space-probe',
    conceptId: 'phys.inertia',
    representation: 'real-world',
    stem: 'A space probe far from any star or planet is moving at 10 km/s when its engine shuts off for good. What happens to the probe from then on?',
    answers: tier(
      ['It keeps moving at 10 km/s in a straight line.', OK],
      ['It gradually slows down and eventually stops.', IMP],
      ['It floats in place, since there is no gravity there.'],
      ['It speeds up, since nothing is holding it back.'],
    ),
    reasons: tier(
      ['Anything stops once nothing keeps pushing it along.', IMP],
      ['With no gravity, things in space just float where they are.'],
      ['The speed the engine gave it is stored up and slowly used up.', IMP],
      ['No force acts on it, so nothing can change its velocity.', OK],
    ),
    explanation:
      'Far from stars and planets, essentially no force acts on the probe once the engine stops. With zero net force its velocity cannot change, so it keeps moving at 10 km/s in a straight line. That is why Voyager 1, launched in 1977, is still coasting away from the Sun with no engine pushing it. On Earth, moving things stop only because forces such as friction and air resistance act on them.',
  },
  {
    id: 'phys.q.spiral-tube',
    conceptId: 'phys.inertia',
    alsoTests: ['phys.circular'],
    representation: 'visual',
    stem: 'Seen from above, a curved tube lies flat on a table. A ball is shot into one end and comes out of the other end at high speed. Which path does the ball follow after it leaves the tube? (Ignore friction.)',
    figureSvg: TUBE_SVG,
    answers: tier(
      ['Path 1 — it keeps curving the way the tube did.', CM],
      ['Path 3 — it swings outward, away from the centre.', CF],
      ['Path 4 — it curves at first, then gradually straightens.', CM],
      ['Path 2 — a straight line, the way it was heading.', OK],
    ),
    reasons: tier(
      ['Outside the tube nothing pushes it sideways, so it stops turning.', OK],
      ['Going round creates an outward force that throws it from the centre.', CF],
      ['In the tube it built up a curving motion that fades gradually.', CM],
      ['The force from the launch keeps pushing it until it runs out.', IMP],
    ),
    explanation:
      'Inside the tube the wall pushes the ball sideways at every point, and that push is what bends its path. Once the ball leaves, no sideways force acts, so its velocity — speed *and* direction — stays constant: it travels in a straight line in the direction it was moving at the exit. Many university students draw a curved path here (McCloskey, Caramazza & Green, 1980).',
  },

  /* ---------- Newton's 2nd law ---------- */
  {
    id: 'phys.q.fan-cart',
    conceptId: 'phys.second-law',
    alsoTests: ['phys.net-force'],
    representation: 'verbal',
    stem: 'A cart sits at rest on a level, frictionless track. A fan on the cart is switched on and pushes it with a **constant** force. How does the cart move while the fan keeps running?',
    answers: tier(
      ['It speeds up at first, then cruises at a steady speed.', FV],
      ['It keeps speeding up, gaining equal speed each second.', OK],
      ['It moves at one steady speed the whole time.', FV],
      ["It speeds up, then slows as the fan's push gets used up.", IMP],
    ),
    reasons: tier(
      ['A constant net force produces a constant acceleration.', OK],
      ['A steady push can only ever give a steady speed.', FV],
      ["The cart's speed builds up until it matches the fan's force.", FV],
      ["The cart uses up the fan's force as it travels.", IMP],
    ),
    explanation:
      "With no friction, the fan's push is the net force, and a constant net force produces a constant acceleration (a = F/m): the cart gains the same amount of speed every second for as long as the fan runs. Everyday experience misleads us here — a pushed shopping cart settles at a steady speed only because friction and air drag end up balancing the push.",
  },
  {
    id: 'phys.q.double-force',
    conceptId: 'phys.second-law',
    representation: 'numeric',
    stem: 'On a frictionless track, a 2 kg cart is pulled with a net force of 6 N and accelerates at 3 m/s². The net force is then doubled to 12 N. What happens?',
    answers: tier(
      ['It moves at a steady speed, twice as fast as before.', FV],
      ['The acceleration stays at 3 m/s², since the mass is the same.'],
      ['The acceleration doubles to 6 m/s².', OK],
      ['The acceleration halves to 1.5 m/s².'],
    ),
    reasons: tier(
      ['Acceleration is net force divided by mass: 12 N ÷ 2 kg.', OK],
      ['Force decides how fast it goes, so double the force means double the speed.', FV],
      ['Acceleration depends only on the mass, not on the force.'],
    ),
    explanation:
      "Newton's second law: a = F/m, where F is the net force. Doubling the net force on the same 2 kg cart doubles the acceleration: 12 N ÷ 2 kg = 6 m/s². The cart doesn't settle at a faster speed — while a net force acts, its speed keeps increasing, now twice as quickly.",
  },

  /* ---------- Newton's 3rd law ---------- */
  {
    id: 'phys.q.truck-car',
    conceptId: 'phys.third-law',
    representation: 'real-world',
    stem: 'A heavy, slow-moving truck and a small, fast-moving car collide head-on. **During the collision**, how does the force of the truck on the car compare with the force of the car on the truck?',
    answers: tier(
      ['They push on each other equally hard.', OK],
      ['The car pushes harder, since it was going faster.', BP],
      ['The truck pushes harder on the car.', BP],
      ['Only the truck exerts a force; the car just gets hit.', BP],
    ),
    reasons: tier(
      ['The heavier vehicle always exerts the bigger force on the other.', BP],
      ['The car is damaged more, so it must feel a bigger force.', BP],
      ["The forces are two ends of one interaction, so they're equal.", OK],
      ['The faster vehicle carries more force with it into the crash.', IMP],
    ),
    explanation:
      "Newton's third law: the truck pushes on the car exactly as hard as the car pushes on the truck — the two forces are the two ends of a single interaction. The car fares worse because the same size force gives the much less massive car a much larger acceleration (a = F/m). Mass and speed change the *effects*, not the size of the paired forces.",
  },
  {
    id: 'phys.q.skaters',
    conceptId: 'phys.third-law',
    representation: 'real-world',
    stem: "Two skaters with **the same mass** stand face to face on smooth ice and push off each other's hands. How does the force of skater A on skater B compare with the force of B on A?",
    answers: tier(
      ['The skater with stronger arms exerts more force.', BP],
      ['The two forces are equal in size.', OK],
      ['The skater who pushes first exerts more force.', BP],
      ['Neither feels a force; they just glide apart.'],
    ),
    reasons: tier(
      ["They're equal only because the two skaters have exactly the same mass.", BP],
      ['Whoever starts the push is the one putting the force in.', BP],
      ['Their two pushes cancel out, so no force is left over.'],
      ['Every push between two objects comes with an equal, opposite push.', OK],
    ),
    explanation:
      "The forces are equal — but not because the masses are equal. Newton's third law says the two forces in any interaction are always equal and opposite: a 30 kg child and a 90 kg adult pushing off each other also feel equal forces (the child just glides away faster). It doesn't matter who starts it — you can't push on someone without them pushing back on you just as hard.",
  },
  {
    id: 'phys.q.earth-pull',
    conceptId: 'phys.third-law',
    alsoTests: ['phys.mass-weight'],
    representation: 'numeric',
    stem: 'Earth pulls down on you with a gravitational force of 600 N. How hard do **you** pull on Earth?',
    answers: tier(
      ['600 N, pulling Earth toward you.', OK],
      ['Almost 0 N, because you are tiny next to Earth.', BP],
      ["You don't pull on Earth at all."],
    ),
    reasons: tier(
      ['Gravity is one interaction; you and Earth pull each other equally.', OK],
      ["The floor pushes you up with 600 N, and that's the matching pair."],
      ['The bigger object always pulls with the bigger force, so Earth wins.', BP],
      ['Only huge objects like planets can pull with gravity.'],
    ),
    explanation:
      "Gravity is an interaction between you and Earth, so the two pulls are a third-law pair: you pull Earth toward you with 600 N. Earth doesn't noticeably move because its mass is enormous, so 600 N gives it a vanishingly small acceleration. If you are standing on a floor, its upward push on you is also about 600 N, but it is not gravity's partner — it comes from a different interaction (you and the floor).",
  },

  /* ---------- Mass vs. weight ---------- */
  {
    id: 'phys.q.gravity-pull',
    conceptId: 'phys.mass-weight',
    alsoTests: ['phys.free-fall'],
    representation: 'numeric',
    stem: 'A bowling ball has 10 times the mass of a soccer ball. How does the force of gravity on the bowling ball (its weight) compare with the force of gravity on the soccer ball?',
    answers: tier(
      ['The same, since gravity pulls equally on everything.'],
      ['About 10 times bigger, so it falls 10 times faster.', HF],
      ['Bigger, but only while the ball is falling.'],
      ['About 10 times bigger.', OK],
    ),
    reasons: tier(
      ['A bigger pull makes it fall faster in the same proportion.', HF],
      ['Weight = mass × g, so 10 times the mass means 10 times the pull.', OK],
      ['Everything falls at the same rate, so the pulls must be the same.'],
      ['Gravity only pulls harder on objects that are bigger in size.'],
    ),
    explanation:
      'Weight is the gravitational force on an object, W = mg, so ten times the mass means ten times the weight. But the bowling ball does *not* fall ten times faster: its ten-times-bigger pull has ten times as much mass to accelerate, so without air resistance both balls fall with the same acceleration, g.',
  },
  {
    id: 'phys.q.moon-drop',
    conceptId: 'phys.mass-weight',
    alsoTests: ['phys.free-fall'],
    representation: 'real-world',
    stem: 'On the Moon there is no air, and gravity is about 1/6 as strong as on Earth. An astronaut drops a 10 kg rock and a 1 kg rock from the same height at the same time. What happens?',
    answers: tier(
      ['They land together, but more slowly than on Earth.', OK],
      ['The 10 kg rock lands first, just as it would on Earth.', HF],
      ['They land together, just as fast as on Earth.'],
      ['They float, because there is no gravity on the Moon.'],
    ),
    reasons: tier(
      ['The Moon pulls every kilogram equally — just less than Earth does.', OK],
      ['The 10 kg rock weighs ten times more, so the Moon pulls it down faster.', HF],
      ["With no air on the Moon, there's nothing to push things down."],
      ['On the Moon, objects have mass but no weight.'],
    ),
    explanation:
      'On the Moon each rock weighs about 1/6 of its Earth weight, but the pull *per kilogram* (about 1.6 N/kg) is the same for both rocks. So they share the same acceleration, about 1.6 m/s², and land together — just more slowly than on Earth. The 10 kg rock does weigh ten times more; it also has ten times the mass to get moving.',
  },

  /* ---------- Gravity & free fall ---------- */
  {
    id: 'phys.q.two-balls',
    conceptId: 'phys.free-fall',
    alsoTests: ['phys.mass-weight'],
    representation: 'verbal',
    stem: 'Two metal balls are the same size, but one is twice as heavy as the other. They are dropped from a rooftop at the same instant. Ignoring air resistance, how do their times to reach the ground compare?',
    answers: tier(
      ['The heavier ball takes about half as long.', HF],
      ['They take about the same time.', OK],
      ['The lighter ball takes less time.'],
      ['The heavier ball takes a bit less time, but not half.', HF],
    ),
    reasons: tier(
      ['Gravity pulls on both balls with exactly the same force.'],
      ['The heavier ball is pulled harder, so it falls faster.', HF],
      ['Twice the pull acts on twice the mass, so both accelerate equally.', OK],
      ['Heavier things are harder to get moving, so they fall more slowly.'],
    ),
    explanation:
      "The heavier ball does feel twice the gravitational pull, but it also has twice the mass to accelerate, so a = F/m comes out the same: about 9.8 m/s² for both. They land together. Note that the pulls are *not* equal — 'gravity pulls them equally' is a tempting wrong reason for the right answer.",
  },
  {
    id: 'phys.q.paper-ball',
    conceptId: 'phys.free-fall',
    alsoTests: ['phys.mass-weight'],
    representation: 'real-world',
    stem: 'Two identical sheets of paper are dropped from the same height in a classroom. One is flat; the other has been crumpled into a tight ball. Which lands first?',
    answers: tier(
      ['The flat sheet lands first.'],
      ['They both land at the same time.'],
      ['The crumpled ball lands first.', OK],
    ),
    reasons: tier(
      ['Crumpling makes the paper heavier, and heavier things fall faster.', HF],
      ['They weigh the same, so they must fall in the same way.'],
      ["Air pushes much harder on the flat sheet's large surface.", OK],
      ['The flat sheet is wider, so more gravity acts on it.'],
    ),
    explanation:
      "Both pieces of paper have the same mass and the same weight — crumpling doesn't make paper heavier. The difference is air resistance: the flat sheet pushes against a lot of air and drifts down slowly, while the compact ball barely feels the air. Take the air away and they would land together.",
  },

  /* ---------- Projectile motion ---------- */
  {
    id: 'phys.q.table-edge',
    conceptId: 'phys.projectile',
    alsoTests: ['phys.inertia'],
    representation: 'visual',
    stem: 'A ball rolls along a high table at a steady speed and off the edge. Ignoring air resistance, which path does it follow after it leaves the edge?',
    figureSvg: EDGE_SVG,
    answers: tier(
      ['Path 4 — straight down from the edge.'],
      ['Path 2 — a smooth downward curve.', OK],
      ['Path 1 — straight out, then straight down.', IMP],
      ['Path 3 — a straight slanted line.'],
    ),
    reasons: tier(
      ['Its forward push carries it out until the push runs out; then it falls.', IMP],
      ['Once nothing holds it up, it simply drops straight down.'],
      ['It keeps its sideways speed while gravity keeps adding downward speed.', OK],
      ['Its weight bends the path down; a heavier ball would curve down more steeply.', HF],
    ),
    explanation:
      "Two things happen at once, independently: no horizontal force acts, so the ball keeps its horizontal velocity, while gravity steadily increases its downward velocity. Together they make a parabola that gets steeper and steeper. The ball's mass doesn't change the path — without air resistance, every ball leaving the edge at the same speed follows the same curve.",
  },
  {
    id: 'phys.q.bullets',
    conceptId: 'phys.projectile',
    alsoTests: ['phys.free-fall'],
    representation: 'verbal',
    stem: 'At the same instant, one bullet is fired horizontally from a rifle and an identical bullet is simply dropped from the same height. Over flat ground and ignoring air resistance, which hits the ground first?',
    answers: tier(
      ['The dropped bullet hits first.', IMP],
      ['The fired bullet hits first.'],
      ['They hit the ground together.', OK],
    ),
    reasons: tier(
      ['They hit together because they weigh the same.', HF],
      ["The fired bullet's forward force holds it up until that force runs out.", IMP],
      ['Faster objects are pulled down harder by gravity.'],
      ["Sideways motion doesn't change falling; both speed up downward equally.", OK],
    ),
    explanation:
      "Horizontal and vertical motion are independent. Both bullets start with zero vertical velocity and have the same downward acceleration, g, so they fall the same height in the same time — the fired one just lands far away. It's not because they weigh the same: a heavier dropped bullet would land at the same moment too.",
  },

  /* ---------- Circular motion ---------- */
  {
    id: 'phys.q.string-snap',
    conceptId: 'phys.circular',
    alsoTests: ['phys.inertia'],
    representation: 'visual',
    stem: 'Seen from above, a stone on a string is whirled in a flat circle. The string snaps when the stone is at point **P**. Which path does the stone follow?',
    figureSvg: STRING_SVG,
    answers: tier(
      ['Path 2 — straight outward, away from the centre.', CF],
      ['Path 3 — curving at first, then straightening out.', CM],
      ['Path 1 — straight on, the way it was moving at P.', OK],
    ),
    reasons: tier(
      ['The outward force that was pulling on it now flings it away.', CF],
      ['It keeps some of its circular motion for a little while after release.', CM],
      ['Its speed stays the same, so its path stays the same too.'],
      ['Once the string is gone, nothing pulls it inward; it goes straight.', OK],
    ),
    explanation:
      "While the stone circles, the string pulls it *inward*, toward the centre — that inward pull is what keeps bending its path. When the string snaps, no horizontal force acts, so the stone keeps the velocity it had at P and moves off in a straight line along the tangent. There was never an outward force to fling it away, and it doesn't 'remember' the circle.",
  },
  {
    id: 'phys.q.icy-curve',
    conceptId: 'phys.circular',
    alsoTests: ['phys.friction'],
    representation: 'real-world',
    stem: 'A car is driving around a bend in the road. Halfway round, it hits a patch of perfectly slick ice with **no friction at all**. Which way does the car slide while it is on the ice?',
    answers: tier(
      ['It slides straight ahead, the way it was moving.', OK],
      ['It keeps following the curve of the road.', CM],
      ['It slides directly outward, away from the bend.', CF],
      ['It follows the curve less and less, then goes straight.', CM],
    ),
    reasons: tier(
      ["The car's turning motion carries on after the grip is lost.", CM],
      ['The outward force of the turn throws it toward the outside.', CF],
      ['The driver can still steer it around the bend.'],
      ['Road friction turned the car; on the ice, nothing turns it.', OK],
    ),
    explanation:
      "On a bend, the sideways friction of the road on the tires is the force that turns the car toward the centre. On frictionless ice that force vanishes, so the car's velocity stops changing: it slides straight ahead along the tangent. It ends up toward the outside of the bend not because something pushes it outward, but because nothing turns it any more.",
  },
  {
    id: 'phys.q.car-door',
    conceptId: 'phys.circular',
    alsoTests: ['phys.normal-force'],
    representation: 'real-world',
    stem: 'A car turns sharply to the left. A passenger slides across the seat and ends up pressed against the right-hand door. While she is pressed there, what horizontal force acts on her, as seen by someone standing at the roadside? (Ignore friction from the seat.)',
    answers: tier(
      ['An outward force pushing her to the right, into the door.', CF],
      ['Only the door, pushing her to the left, into the turn.', OK],
      ['None — the door just stops her from falling out.', PS],
      ['The door pushing left, balanced by an outward force.', CF],
    ),
    reasons: tier(
      ['The door pushes back on her only to balance the outward force.', CF],
      ["A door can't push on anyone; it only gets in the way.", PS],
      ['She slid to the right, so a force must have pushed her right.', FV],
      ['She keeps going straight until the door pushes her inward.', OK],
    ),
    explanation:
      "Seen from the roadside, the passenger is simply carrying on in a straight line (inertia) while the car turns left underneath her. The door catches her and pushes her *left*, toward the centre of the turn — an unbalanced inward push, which is exactly what makes her turn with the car. No object pushes her outward; feeling 'thrown outward' is her inertia, felt from inside a turning car. (Physicists who describe motion from inside a turning car add an imaginary 'centrifugal' term for bookkeeping, but no object exerts it.)",
  },
];

/** Reserved for post-repair transfer checks — fresh contexts, never shown in the initial probe. */
const transferItems: Item[] = [
  {
    id: 'phys.t.air-hockey',
    conceptId: 'phys.inertia',
    alsoTests: ['phys.friction'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'On an air-hockey table, air blowing up through tiny holes lets a puck glide with almost no friction. A puck is flicked and slides freely. Halfway across, the air is switched **off**. How does the puck move?',
    answers: tier(
      ['Steady speed while the air is on, then it slows quickly.', OK],
      ['Slowing gradually while the air is on, then stopping sooner.', IMP],
      ['Speeding up while the air is on, then stopping at once.'],
    ),
    reasons: tier(
      ['Its flick always wears off; friction just makes that happen faster.', IMP],
      ['The moving air pushes the puck along the table.'],
      ['With air on, no sideways force acts; with it off, friction does.', OK],
    ),
    explanation:
      'With the air on, almost no horizontal force acts on the puck, so its velocity stays nearly constant. When the air goes off, the puck rests on the table and friction pushes backward on it, slowing it quickly. Slowing down always has a cause — a force — rather than a push wearing off.',
  },
  {
    id: 'phys.t.plane-drop',
    conceptId: 'phys.projectile',
    alsoTests: ['phys.inertia'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'A plane flies level at a steady 200 km/h and drops a supply crate. Ignoring air resistance, where is the crate, compared with the plane, when it hits the ground?',
    answers: tier(
      ['Far behind the plane, right below the spot where it was let go.'],
      ['Somewhat behind the plane, as its forward motion dies away.', IMP],
      ['Ahead of the plane, because it keeps speeding forward.'],
      ['Directly below the plane, keeping pace with it.', OK],
    ),
    reasons: tier(
      ['Once released, nothing pushes the crate forward, so it loses its forward speed.', IMP],
      ["It keeps the plane's forward velocity, since no horizontal force acts on it.", OK],
      ['Anything that is dropped falls straight down.'],
    ),
    explanation:
      "When released, the crate is already moving forward at 200 km/h, and with no air resistance no horizontal force acts on it, so it keeps that forward velocity while gravity pulls it down. It stays directly beneath the plane all the way down. The common belief that dropped things fall 'straight down' probably comes from watching from the moving carrier, where they really do seem to drop straight (McCloskey, Washburn & Felch 1983). In real air, drag makes the crate land somewhat behind.",
  },
  {
    id: 'phys.t.winch-sled',
    conceptId: 'phys.second-law',
    alsoTests: ['phys.net-force'],
    representation: 'real-world',
    transferOnly: true,
    stem: "On perfectly frictionless ice, a motorised winch pulls a sled with a rope, keeping the pull at a **constant** 50 N. What happens to the sled's speed while it is being pulled?",
    answers: tier(
      ['It is steady from the very start.', FV],
      ['It rises to one speed and then stays there.', FV],
      ['It rises, then falls as the pull gets used up.', IMP],
      ['It keeps increasing at a steady rate.', OK],
    ),
    reasons: tier(
      ['The speed rises until it matches the strength of the pull.', FV],
      ['An unbalanced force keeps changing the speed steadily.', OK],
      ['A steady pull gives a steady speed.', FV],
      ['The sled stores the pull and spends it as it goes.', IMP],
    ),
    explanation:
      "With no friction, the 50 N pull is the net force, so the sled accelerates at a constant rate (a = F/m) and its speed keeps increasing for as long as the pull continues. A steady speed would need balanced forces. The pull doesn't fix a speed; it fixes the rate at which the speed changes.",
  },
  {
    id: 'phys.t.highway',
    conceptId: 'phys.acceleration',
    alsoTests: ['phys.velocity'],
    representation: 'numeric',
    transferOnly: true,
    stem: 'On a straight highway, Car A is cruising at a steady 100 km/h. Car B is going 50 km/h but speeding up. Right now, which car has the greater acceleration?',
    answers: tier(
      ['Car A, because it is going faster.', ZV],
      ['Neither car is accelerating.'],
      ['Car B, because its speed is changing.', OK],
      ['They are equal, since both are moving.'],
    ),
    reasons: tier(
      ['The faster something goes, the more it is accelerating.', ZV],
      ["Car A must have the bigger net force pushing it, since it's faster.", FV],
      ["Acceleration is how fast velocity changes, and A's isn't changing.", OK],
      ['Acceleration only happens when something starts from rest.'],
    ),
    explanation:
      "Acceleration measures how quickly velocity *changes*, not how big it is. Car A's velocity isn't changing, so its acceleration is zero; Car B's is increasing, so it is accelerating. Being fast and accelerating are different things — just as being stopped and not accelerating are different things.",
  },
  {
    id: 'phys.t.release',
    conceptId: 'phys.free-fall',
    alsoTests: ['phys.acceleration'],
    representation: 'verbal',
    transferOnly: true,
    stem: 'A stone is held still and then let go. In the very first instant after release — while its speed is still zero — what is its acceleration? (Ignore air resistance.)',
    answers: tier(
      ['Zero, because it is not moving yet.', ZV],
      ['9.8 m/s² downward.', OK],
      ['Small at first, then growing as it speeds up.'],
      ['It depends on how heavy the stone is.', HF],
    ),
    reasons: tier(
      ['Something with zero velocity cannot be accelerating.', ZV],
      ['Gravity needs time to build up as the stone starts to fall.'],
      ['Gravity acts fully on it from the instant it is let go.', OK],
      ['Heavier stones are pulled harder, so they accelerate faster.', HF],
    ),
    explanation:
      "Gravity doesn't wait for the stone to start moving: from the instant of release its weight is the only force, so its acceleration is g ≈ 9.8 m/s² downward right away — whatever its mass. Zero velocity with a large acceleration is exactly what 'about to speed up' looks like.",
  },
  {
    id: 'phys.t.hammer-feather',
    conceptId: 'phys.free-fall',
    alsoTests: ['phys.mass-weight'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'In 1971, Apollo 15 astronaut David Scott stood on the Moon, which has no air, and dropped a heavy hammer and a light falcon feather at the same moment. What happened?',
    answers: tier(
      ['The hammer landed well before the feather.', HF],
      ['They hit the ground at the same time.', OK],
      ['The feather floated, as the Moon has no gravity.'],
    ),
    reasons: tier(
      ['Without air, gravity gives every object the same acceleration.', OK],
      ['The heavier hammer is pulled down harder, so it has to fall faster.', HF],
      ['Without air, there is nothing to pull things downward.'],
      ["The Moon's gravity is too weak to tell heavy and light apart."],
    ),
    explanation:
      "They hit the ground together — the video is famous. On Earth a feather falls slowly only because air pushes back on it; on the airless Moon, gravity alone acts and gives every object the same acceleration (about 1.6 m/s² there). It isn't that the Moon's gravity is 'too weak to tell them apart': the same thing happens on Earth inside a vacuum chamber.",
  },
  {
    id: 'phys.t.adult-child',
    conceptId: 'phys.third-law',
    alsoTests: ['phys.second-law'],
    representation: 'numeric',
    transferOnly: true,
    stem: 'A 90 kg adult and a 30 kg child stand on skates, palms together, and push off each other. Which statement is true?',
    answers: tier(
      ['The adult pushes harder, and the child moves away faster.', BP],
      ['The forces are equal, and they move away at the same speed.', FV],
      ['The forces are equal, and the child moves away faster.', OK],
      ['The child pushes harder, since the child ends up faster.', BP],
    ),
    reasons: tier(
      ['Equal forces always produce equal speeds.', FV],
      ['The person with more mass pushes with more force.', BP],
      ['Paired forces are equal, but they speed up a smaller mass more.', OK],
      ['Whoever ends up moving faster must have received the bigger force.', BP],
    ),
    explanation:
      "The pushes are a third-law pair, so they are equal in size. But a = F/m: the same force gives the 30 kg child three times the acceleration of the 90 kg adult, so the child glides away three times as fast. Unequal motion doesn't mean unequal forces.",
  },
  {
    id: 'phys.t.bug-windshield',
    conceptId: 'phys.third-law',
    representation: 'real-world',
    transferOnly: true,
    stem: 'A bug splats on the windshield of a fast-moving bus. During the impact, how does the force of the bus on the bug compare with the force of the bug on the bus?',
    answers: tier(
      ['The bus pushes on the bug far harder.', BP],
      ['The bug exerts no force; it just gets hit.', BP],
      ['The two forces are exactly equal in size.', OK],
    ),
    reasons: tier(
      ['The bus carries more force with it because it is moving fast.', IMP],
      ['The bug is crushed and the bus is not, so the bug felt more force.', BP],
      ['They are the two ends of one interaction, so they must be equal.', OK],
      ['The bus is far heavier, so it does all of the hitting.', BP],
    ),
    explanation:
      "The bug and the windshield push on each other with equal and opposite forces — the third law has no exceptions for size or speed. The outcomes are wildly different because the same force gives the bug's tiny mass an enormous acceleration (and a fragile body), while it barely affects the massive bus.",
  },
  {
    id: 'phys.t.hammer-throw',
    conceptId: 'phys.circular',
    alsoTests: ['phys.inertia'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'A hammer thrower spins round, swinging a heavy ball on a wire in a circle, then lets go. Seen from above, how does the ball move just after release?',
    answers: tier(
      ['It flies straight on in the direction it was moving.', OK],
      ['It keeps circling for a moment, then straightens out.', CM],
      ['It flies straight outward, away from the thrower.', CF],
    ),
    reasons: tier(
      ['After all that spinning, the ball has built up a circular motion.', CM],
      ['Once the wire stops pulling inward, nothing changes its direction.', OK],
      ['The outward force that had been pulling on the ball now takes over.', CF],
    ),
    explanation:
      "During the spin, the wire pulls the ball inward, constantly bending its path into a circle. At release that inward pull vanishes, so the ball keeps the velocity it had at that instant and flies off along the tangent — which is why throwers time their release so carefully. No outward force acts on it, and no 'circular motion' is stored in it.",
  },
  {
    id: 'phys.t.spin-dryer',
    conceptId: 'phys.circular',
    alsoTests: ['phys.net-force'],
    representation: 'real-world',
    transferOnly: true,
    stem: "In a washing machine's spin cycle, the drum whirls the wet clothes around very fast, and water escapes through small holes in the drum wall. Why does the water leave the clothes?",
    answers: tier(
      ['An outward force pulls the water out through the holes in the drum.', CF],
      ['Nothing pushes the water inward at a hole, so it goes straight.', OK],
      ['The heat from all that spinning dries the water off the clothes.'],
    ),
    reasons: tier(
      ['Spinning things are always pushed outward, away from the centre.', CF],
      ['Fast spinning warms the clothes up until the water evaporates.'],
      ['Circling needs an inward push, and water over a hole gets none.', OK],
    ),
    explanation:
      "To travel in a circle, anything needs a push toward the centre. The drum wall pushes the clothes round, and the clothes drag their water round with them only by clinging to it. Where the water sits over a hole, nothing pushes it inward, so it simply carries on in a straight line — out through the hole. The water isn't flung outward by a force; it just stops being pushed round.",
  },
  {
    id: 'phys.t.roundabout',
    conceptId: 'phys.velocity',
    alsoTests: ['phys.circular'],
    representation: 'real-world',
    transferOnly: true,
    stem: "A car drives around a roundabout at a steady 30 km/h. Is the car's velocity changing?",
    answers: tier(
      ['No — the speedometer stays at 30 km/h.'],
      ['No — the forces on it are balanced.', CF],
      ['Yes — it speeds up as it turns.'],
      ['Yes — its direction keeps changing.', OK],
    ),
    reasons: tier(
      ['An outward force balances the inward one, so nothing changes.', CF],
      ['Velocity includes direction, and the direction keeps changing.', OK],
      ['Speed and velocity are two words for the same thing.'],
      ['The engine pushes with a steady force, so the velocity stays steady.', FV],
    ),
    explanation:
      'Velocity is speed *and* direction. Around a roundabout the direction keeps changing, so the velocity is changing — the car is accelerating toward the centre even at constant speed. That takes an unbalanced inward force (friction on the tires); no outward force cancels it.',
  },
  {
    id: 'phys.t.two-boxes',
    conceptId: 'phys.normal-force',
    alsoTests: ['phys.net-force'],
    representation: 'real-world',
    transferOnly: true,
    stem: "A heavy box and a light box sit side by side on the same sturdy table. How do the table's upward forces on the two boxes compare?",
    answers: tier(
      ['The table pushes up equally on both boxes.'],
      ['The table pushes up harder on the heavy box.', OK],
      ["The table doesn't push on either; it just holds them.", PS],
      ['The table pushes up harder on the light box.'],
    ),
    reasons: tier(
      ['A solid table cannot change how hard it pushes.', PS],
      ['The heavier box squashes the table more, so it pushes back harder.', OK],
      ['Things at rest have no forces acting on them.'],
      ['Tables only get in the way; the boxes stay up just by sitting on top.', PS],
    ),
    explanation:
      "Each box is at rest, so the table's upward (normal) force on it must equal its weight — larger for the heavy box. The table manages this the way a spring does: the heavier box compresses the surface a tiny bit more, and a more compressed surface pushes back harder.",
  },
  {
    id: 'phys.t.walking',
    conceptId: 'phys.friction',
    alsoTests: ['phys.third-law', 'phys.force'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'You start walking forward from standing still. What **outside** object pushes you forward?',
    answers: tier(
      ['Nothing outside — your muscles push you forward.', PS],
      ['The floor, pushing forward on your shoes.', OK],
      ['The air behind you, pushing you along.'],
    ),
    reasons: tier(
      ['Your foot pushes the floor backward, so the floor pushes you forward.', OK],
      ['Only living things can push; a floor just lies there.', PS],
      ["A floor can hold you up, but it can't push sideways.", PS],
      ['Your foot pushes back harder than the floor pushes forward, so you move.', BP],
    ),
    explanation:
      "Your muscles can only push on parts of you or on things you touch. To start walking, your foot pushes backward on the floor, and friction from the floor pushes forward on you with an equal force — the only outside horizontal force that can speed you up. On slippery ice the floor can't provide that push, which is why it's so hard to get going.",
  },
];

/* --------------------------------------------------------------- domain -- */

export const physics: Domain = {
  id: 'physics',
  name: 'Forces & Motion',
  subject: 'Physics',
  tagline: "Why does a moving puck keep moving? Aristotle's answer still feels right to most of us.",
  whyItMatters:
    "Forces & Motion is the classic case of right answers hiding wrong ideas: students who can solve F = ma problems often still reason like Aristotle — 'motion needs a push' — and these common-sense beliefs barely shift under conventional teaching (Halloun & Hestenes 1985). In Hake's survey of 62 courses (6,542 students), traditional lecture courses achieved only about 23% of the possible gain on conceptual mechanics tests such as the Force Concept Inventory, versus about 48% for interactive-engagement courses (Hake 1998). Taproot probes the eight classic roots behind these errors — each one sensible in everyday life — and repairs them with prediction labs and bridging analogies.",
  gradeBand: 'Grades 8–12 · intro college',
  color: '#2f6fdb',
  emoji: '🚀',
  concepts: [
    {
      id: 'phys.position',
      name: 'Position & displacement',
      summary:
        'Position is where something is relative to a chosen reference point, and displacement is the straight-line change in position (with a direction), which can differ from the distance travelled.',
      prerequisites: [],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.velocity',
      name: 'Velocity',
      summary:
        'Velocity is how fast position changes *and in which direction*, so a car circling a roundabout at a steady 30 km/h has a changing velocity.',
      prerequisites: ['phys.position'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.acceleration',
      name: 'Acceleration',
      summary:
        'Acceleration is how quickly velocity changes — speeding up, slowing down or turning — so something can be momentarily stopped and still be accelerating.',
      prerequisites: ['phys.velocity'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'phys.force',
      name: 'Force as an interaction',
      summary:
        'A force is a push or pull *between two objects* that lasts only while they interact — objects never carry a force around inside them.',
      prerequisites: [],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.net-force',
      name: 'Net force',
      summary:
        'The net force is all the forces on an object added up with their directions, and only the net force decides how the object’s motion changes.',
      prerequisites: ['phys.force'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.normal-force',
      name: 'Contact (normal) forces',
      summary:
        'Floors, tables and walls push back on whatever presses on them, squashing very slightly like a stiff spring and pushing exactly as hard as needed.',
      prerequisites: ['phys.force'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'phys.friction',
      name: 'Friction',
      summary:
        'Friction is the force a surface exerts against sliding along it; it is the reason a pushed object on Earth slows once you let go.',
      prerequisites: ['phys.force'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.inertia',
      name: "Inertia (Newton's 1st law)",
      summary:
        'An object keeps its velocity — staying at rest, or moving at a constant speed in a straight line — unless a net force acts on it; no force is needed to keep something moving.',
      prerequisites: ['phys.net-force', 'phys.velocity'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'phys.second-law',
      name: "Newton's 2nd law (F = ma)",
      summary:
        'A net force makes an object accelerate in the direction of that force (a = F/m), so a constant net force gives a constant acceleration, not a constant speed.',
      prerequisites: ['phys.net-force', 'phys.acceleration', 'phys.inertia'],
      gradeBand: 'Grades 9–12',
    },
    {
      id: 'phys.third-law',
      name: "Newton's 3rd law (interaction pairs)",
      summary:
        "When A pushes on B, B pushes on A with a force of equal size in the opposite direction, whatever their masses, speeds or who 'started it'.",
      prerequisites: ['phys.force'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'phys.mass-weight',
      name: 'Mass vs. weight',
      summary:
        'Mass is how much matter (and inertia) an object has and is the same everywhere, while weight is the pull of gravity on it (W = mg) and depends on where you are.',
      prerequisites: ['phys.force'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'phys.free-fall',
      name: 'Gravity & free fall',
      summary:
        'Without air resistance, every object near Earth falls with the same downward acceleration, g ≈ 9.8 m/s², whatever its mass and whether it is moving up, down or momentarily at rest.',
      prerequisites: ['phys.second-law', 'phys.mass-weight'],
      gradeBand: 'Grades 9–12',
    },
    {
      id: 'phys.projectile',
      name: 'Projectile motion',
      summary:
        'A projectile keeps its horizontal velocity, because no horizontal force acts on it, while gravity changes only its vertical velocity — so it follows a parabola.',
      prerequisites: ['phys.free-fall', 'phys.inertia'],
      gradeBand: 'Grades 10–12',
    },
    {
      id: 'phys.circular',
      name: 'Circular motion',
      summary:
        'Moving in a circle needs a net force toward the centre, and if that force disappears the object flies off in a straight line along the tangent — no outward force flings it.',
      prerequisites: ['phys.second-law', 'phys.inertia'],
      gradeBand: 'Grades 10–12',
    },
  ],
  misconceptions: [
    {
      id: IMP,
      name: 'Motion needs a force (impetus)',
      studentVoice: 'If nothing keeps pushing it, it slows down and stops.',
      explanation:
        "This idea is built from a lifetime of real experience: a shoved book, a rolling ball and a coasting bike all slow down and stop, and medieval scholars even had a name — 'impetus' — for the push they thought objects carried inside them. What it misses is an invisible force that is almost always acting: friction and air resistance pushing against the motion. Take them away, as on an air-hockey table or in deep space, and a moving object keeps going at the same speed in a straight line. A force is needed to change motion, not to keep it going.",
      conceptIds: ['phys.inertia', 'phys.second-law'],
      prevalence: 0.6,
      sources: [HALLOUN_HESTENES, MCCLOSKEY_83, CLEMENT_82, FCI],
      labId: 'lab.phys.ice-puck',
      bridge:
        'Start with something you already trust: a puck on an air-hockey table glides almost forever, and the smoother a surface is, the farther a shoved object slides. Now imagine making the surface smoother and smoother, all the way to perfectly frictionless — where would the puck stop? Nowhere: nothing would be taking its speed away. Slowing down on an ordinary floor is caused by friction, a force, not by a push running out.',
      keyIdeas: [
        {
          id: 'imp-keeps',
          statement: 'A moving object keeps moving at the same speed in a straight line unless a net force acts on it.',
          patterns: [
            'keeps? (on )?(moving|going|sliding|gliding|rolling|travell?ing|coasting)',
            '(constant|same|steady) (speed|velocity)',
            '(moves?|go(es)?|slides?|rolls?|travels?|glides?|coasts?|keeps? going) (on )?forever',
            "(won'?t|wouldn'?t|will not|would not|never) (ever )?(stop|slow)",
            '(nothing|no force|no net force)( is)?( there)? to (slow|stop)',
          ],
        },
        {
          id: 'imp-friction',
          statement: 'Real objects slow down because friction and air resistance push against their motion.',
          patterns: ['fri[ct]+i?on', 'air (resistance|resistence|drag)', '\\bdrag\\b', '\\brub(s|bing)?\\b'],
        },
        {
          id: 'imp-change',
          statement: "A force is needed to change an object's motion — to speed it up, slow it down or turn it.",
          patterns: [
            "forces?\\b[^.]{0,30}\\b(chang\\w*|speeds? (it )?up|speeding up|slows? (it )?down|slowing|stops? it|turns? it|accelerat\\w*)",
            "chang\\w* (its |the |an object'?s |their )?(motion|speed|velocity|direction)",
          ],
        },
      ],
      flagPatterns: flags(
        "(?<!\\b(rather than|instead of|not|than|no) (a |the |your |its |his |her )?)\\b(force|push|shove|kick|throw|flick|hit|impetus|power|launch)( (from|of) (the |your |my |his |her )?(?!gravity|friction|air|drag)\\w+)? (runs?|ran|running|has run|had run|wears?|wore|wearing|has worn|dies?|died|dying) (out|off|away|down)\\b|(?<!\\b(rather than|instead of|not|than|no) (a |the |your |its )?)\\b(force|push|shove|kick|throw|flick|impetus|launch)( (from|of) (the |your |my |his |her )?(?!gravity|friction|air|drag)\\w+)? (fades?|fading|weakens?|weakening|gets? weaker|getting weaker)\\b|\\b(force|push|shove|kick|throw|flick|impetus|pull)( (from|of) (the |your |my )?\\w+)? (is|was|gets?|got|being|has been|have been|had been|is all|gets all) (used|worn|spent) ?(up|out)?\\b|\\b(runs?|ran|running) out of (force|push|power|impetus)|(?<!\\b(rather than|instead of|not|than|no) (a |the |your |its )?)\\b(force|push|shove|kick|throw|impetus) (that )?(you|u|i|we|they|he|she|someone) (gave|give|gives|put|puts) (it|the \\w+|into it|into the \\w+) (runs?|ran|wears?|wore|dies?|died|fades?|faded|is used|gets used) ?(out|off|away|up)?\\b",
        "(needs?|needed|requires?|required|has to have|must have)( to have)? (a |an |some )?(constant |continuous |steady )?(force|push)( on it)? (to|so it can|in order to) (keep|stay|continue|carry on)",
        "\\b(nothing|no one|nobody)( is)? (keeps?|keeping)? ?(pushing|pushes|pulling|pulls|driving)( on)? (it|the \\w+)( (forward|along|ahead))?(?![^.]{0,25}(n'?t\\b|\\bnot\\b|\\bnever\\b|\\bkeeps? (going|moving)|forever|\\bbut\\b|sideways))[^.]{0,25}\\b(slows?|stops?|stopping|slowing|loses?|losing|comes? to (a )?(rest|stop|halt)|come to (a )?(rest|stop|halt))\\b(?! (turning|curving|bending|changing|accelerating|speeding|spinning))|\\b(stops?|slows?( down)?|comes? to (a stop|rest))\\b[^.]{0,25}\\b(once|when|if|because|since|as soon as|cause)\\b[^.]{0,10}\\b(nothing|no one|nobody)( is)? (keeps?|keeping)? ?(pushing|pushes|pulling|pulls|driving)|\\b(without|with no|once there'?s no) (a |an |the |any )?(\\w+ ){0,2}(push|pushing|pushes|force|engine|motor|thrust)( it| on it)? (along|forward|forwards|ahead)\\b(?![^.]{0,30}(n'?t\\b|\\bnot\\b|\\bnever\\b|\\bkeeps?\\b|forever))[^.]{0,30}\\b(lose|loses|losing|slows?|slowing|stops?|stopping)\\b|\\b(slower|less|slows?|slowing|loses? speed|stops?)\\b([^.]|\\.\\d){0,30}\\b(because|since|as|cause) (the )?\\w+ (is |was |are )?(no longer|isn'?t|is not|stops?|stopped|wasn'?t|was not) (pushes|pushing|pulls|pulling|driving)( it)?\\b(?! (sideways|inward|in|round|around))|\\b(without|with no) (a |any |some )?(push|pushing|force|engine)( on it)?,? (it )?(will |would |'ll |is going to )?(always |just |eventually |gradually |soon )?(slows?|stops?|comes? to (a )?(stop|rest|halt))\\b(?! (turning|curving|bending|spinning|accelerating|speeding|changing))(?![^.]*\\b(friction|air|drag|rub\\w*|resist\\w*|carpet|grass|rough)\\b)",
        "\\b(force|push|impetus) (of|from) (the |your |my )?(hand|throw|kick|hit|shove|bat|club|launch|cannon|gun|flick|push)\\b(?![^.]{0,40}\\b(only|while|until|stops|ends|is gone|disappears))[^.]{0,30}\\b(still|keeps?|carries|carrying|stays?|stored|inside|in it|with it|is in|pushing it (forward|along|up|onward|on)|pushes it (forward|along|up|on)|holds? it up|cancel\\w*|balanc\\w*)\\b|\\b(throw|kick|hit|shove|launch|hand|club|bat|cannon|gun)'?s (upward |forward )?(force|push)\\b(?![^.]{0,40}\\b(only|while|until|stops|ends|is gone|disappears))[^.]{0,30}\\b(still|keeps?|carries|carrying|stays?|stored|inside|in it|with it|is in|pushing it (forward|along|up|onward|on)|pushes it (forward|along|up|on)|holds? it up|cancel\\w*|balanc\\w*)\\b",
        "(?<!\\b(no|any|never) )\\b(stored|stores?|storing|built[- ]up|carries|carrying|holds?|holding) (up )?(the |a |its |some |that |all the |more |extra )?(force|push|pull|impetus)\\b|\\b(uses?|using|used) up (the |its |all (of )?the |some of the )?(\\w+'?s? )?(force|push|impetus|pull)\\b|\\b(stored|built) up and (slowly |gradually )?(used|run|worn) (up|out|off)|(?<!\\b(no|any|not a|without a|without any) )\\b(force|push|impetus|power) inside (it|the \\w+)\\b|(?<!\\b(no|any|not a|without a|without any) )\\b(force|push|impetus)( (from|of) the \\w+)? (is |was |stays |remains )?(still )?in (it|the (ball|puck|box|cart|rock|stone|crate|car|probe|sled|bullet|crate))\\b|\\b(has|have|had|still has|still have) (a |some |the |its |their )?(force|push|impetus) (stored )?in (it|them)\\b",
        "\\bnaturally (comes?|come|coming) to (a )?(rest|stop)(?![^.]{0,40}(friction|air|drag|resist))|\\bnaturally (stops?|slows?)\\b(?![^.]{0,40}(friction|air|drag|resist))|\\bnatural (state|thing)\\b[^.]{0,25}\\b(rest|stop|still)\\b|\\b(push|force|kick|throw|shove)( from the \\w+)? (is|was) (over|finished|done)\\b[^.]{0,25}\\b(stops?|slows?|comes? to rest)\\b|(?<!\\b(than|of) (a |the |your |its |his |her )?)\\b(push|force|kick|throw|flick|impetus|shove)( (from|of) (the |your |my |his |her )?(hand|kick|throw|launch|flick|push|bat|club|player))?,? (always |eventually |gradually |slowly |just |kind of )?(fades?|fading|wears? (off|out|away)|wearing (off|out|away)|wore (off|out)|dies? (out|away|off|down)|dying (out|away|off|down))\\b|(?<!\\b(no|any) )\\b(push|force|impetus|kick|throw)\\b (stays?|remains?|lingers?|is stored|gets stored|lives on) (in|with|inside) (it|the \\w+)\\b|\\b(keeps?|keeping) (pushing|driving|carrying|propelling) (it|the \\w+)( \\w+)? (until|till) (it|the (force|push|impetus)) (runs?|wears?|dies|fades|is used|gets used)( out| off| up| away)?\\b|\\bruns? out of (the |its |all (of )?(the |its ))?(force|push|power|impetus)\\b",
      ),
      sproutQuestions: [
        'When I roll my toy car, it always stops by itself. Isn’t that because the push inside it runs out?',
        'If nothing is pushing the puck any more, what’s keeping it going?',
        'So where does the push go when a ball slows down? Does friction eat it up?',
        'Would a ball out in deep space really keep rolling forever? Wouldn’t it get tired eventually?',
        'If force isn’t what keeps it going, what does a force actually change?',
      ],
    },
    {
      id: FV,
      name: 'Constant force means constant speed',
      studentVoice: 'Push with the same force and it goes at the same speed.',
      explanation:
        "In everyday life this is exactly what seems to happen: push a shopping cart or pedal a bike with steady effort and you cruise at a steady speed, and pushing harder means cruising faster. But those cases hide extra forces — friction and air drag push back just as hard as you push forward, so the net force is zero. With friction out of the way, a steady unbalanced force makes an object keep speeding up, gaining the same speed every second. Force sets the acceleration, not the speed.",
      conceptIds: ['phys.second-law'],
      prevalence: 0.45,
      sources: [CLEMENT_82, FMCE, VIENNOT, HALLOUN_HESTENES],
      labId: 'lab.phys.thrust-cart',
      bridge:
        "Picture a spacecraft in deep space firing its engine steadily: with no air or road pushing back, every second of thrust adds a little more speed, so it goes faster and faster. A skateboarder towed by a constant tug on perfectly smooth ground would do the same — keep gaining speed, never settling. The steady cruising you feel in a car only happens because air and road friction grow until they cancel the engine's push. Unbalanced force means changing speed; balanced forces mean steady speed.",
      keyIdeas: [
        {
          id: 'fv-accel',
          statement: 'An unbalanced force that stays the same makes an object speed up steadily: its speed keeps increasing.',
          patterns: [
            '(keeps?|keep on|will keep|continues?( to)?|carries on) (speeding up|getting faster|going faster|accelerating|gaining speed|picking up speed|increasing)',
            'faster and faster',
            '(constant|steady|same|uniform|even) (rate of )?accelerat\\w*',
            '(speeds?|speeding) up (steadily|constantly|the whole time|more and more|at a steady rate)',
            '(speed|velocity) (keeps|will keep|continues to) (going up|increasing|growing|rising)',
            'accelerates? (steadily|constantly|the whole time|uniformly)',
          ],
        },
        {
          id: 'fv-balanced',
          statement: 'A steady speed means the forces are balanced, so the net force is zero.',
          patterns: [
            '\\bbalanc\\w*',
            '\\bcancel(s|led|ing)?\\b',
            'net force (is |of )?(zero|0|nothing)|no net force|zero net force',
            'equal and opposite',
            'forces? (are )?equal',
          ],
        },
        {
          id: 'fv-fma',
          statement: 'The net force sets the acceleration (a = F/m), not the speed.',
          patterns: [
            'f ?= ?m ?[x*×·]? ?a\\b|\\ba ?= ?f ?/ ?m',
            'force\\b[^.]{0,30}\\b(sets?|decides?|determines?|causes?|gives?|controls?|means|makes?|equals?|produces?) (the |an |its |some )?accelerat\\w*',
            '(bigger|more|larger|stronger|greater|double|twice the) (net )?(force|push|pull)\\b[^.]{0,30}\\b(more|bigger|faster|greater|larger|double|twice the) (acceleration|accelerat\\w*)',
          ],
        },
      ],
      flagPatterns: flags(
        "(constant|steady|same|equal|unchanging|even) (net |unbalanced )?(force|push|pull|thrust)(es|s)?(?![^.]{0,40}accelerat)[^.]{0,40}\\b(constant|steady|same|equal|fixed|even) (speed|velocity|pace)|\\b(constant|steady|same) (force|push|pull|thrust)\\w*\\b(?![^.]{0,40}accelerat)[^.]{0,30}\\b(speed|velocity) (stays?|remains?|will stay|will be|keeps?) (steady|constant|the same)|(?<!\\b(air|drag|friction|terminal|resist\\w*|balance\\w*)\\b[^.]*)\\b(speeds? up|accelerates?|picks up speed|rises|gains speed)( \\w+){0,3},? (and )?then (cruises|levels off|stays|settles|holds|stops speeding up)\\b(?![^.]*\\b(air|drag|friction|terminal|resist\\w*|balance\\w*)\\b)",
        "(harder|more|stronger|bigger|greater) (you )?(push|pull|force|thrust)\\w*,? (the )?(faster|quicker)( (it|the \\w+))? (goes|moves|travels|will go|will move|cruises|it goes)\\b|\\b(more|bigger|stronger|greater) (force|push|pull|thrust) (makes?|means|gives) (it )?(go |move |travel )?(a )?(faster|higher speed|more speed|bigger speed)(?! (speed|speeding|accelerat))|\\bthe faster (it|something|you|an object|the \\w+) (goes|moves|rises|travels|is going|is moving)\\b[^.]{0,15}\\b(the )?(more|bigger|greater|stronger) (the )?(force|push|pull)",
        "(speed|velocity) (depends on|is set by|comes from|is decided by|is determined by|is proportional to) (the |how (hard|much) )?(force|push|pull|thrust|you push)|\\b(speed|velocity)\\b[^.]{0,30}\\b(matches|match|equals|reaches) (the )?(\\w+'?s? )?(force|push|pull|strength of the (push|pull|force))|\\bforce (decides|determines|sets|controls) (how fast (it|the \\w+) (goes|moves|travels)|the speed|its speed|the velocity)\\b(?! (changes|is changing))",
        "\\b(at |a )(constant|steady|same|fixed) (speed|velocity)[^.]{0,30}\\b(because|since|cause|as|due to|from) (of )?(the |a |its )?(constant|steady|same|continuous|engine'?s?|fan'?s?) (force|push|pull|thrust)|\\b(has to|must|needs? to)( be)? (win|bigger|greater|stronger|more)\\b[^.]{0,25}\\b(or|otherwise|else|to keep|so it keeps)\\b|\\bif (your|the|my) (push|force|pull)\\w* (weren'?t|wasn'?t|were not|was not) (bigger|greater|stronger)",
        "(?<!(speeds? up|speeding up|accelerates?|accelerating|change) )\\b(faster|moving fast|higher speed)\\b[^.]{0,20}\\b(means|needs|requires|has|must have) (a |an )?(bigger|more|greater|larger|stronger|extra) (net )?(force|push)|\\b(bigger|more|greater|larger) (net )?force\\b[^.]{0,30}\\b(since|because|as|cause) (it'?s|it is|its) (faster|going faster|moving faster)",
        "\\b(must|has to|always|should) (be |point |act )?(in )?the (same )?direction (of (the )?motion|it'?s (moving|going)|(that )?it moves|of travel)|\\b(always|must|has to) (moves?|go(es)?|travels?) in the direction of the (net )?force|\\b(moving|moves|it'?s moving|it was moving|going|goes|slid|slides|rising|rises) (left|right|up|down|forward|forwards|north|south|upward|to the (left|right))\\b(?![^.]{0,30}\\b(slow\\w*|decelerat\\w*|speed\\w* up|turn\\w*|but)\\b)[^.]{0,25}\\b(so|means|therefore|then)\\b[^.]{0,25}\\b(force|push)\\w* (must|has to|should|points|pushing|pushed)|\\b(moving|moves|going)\\b[^.]{0,25}\\b(so|means|therefore)\\b (there )?(must|has to|should) be (a |an |some )?(\\w+ )?(force|push)|\\b(still )?(moving|going|rolling|sliding|rising|moves|goes) (forward|forwards|along|ahead|up|upward|left|right|to the (left|right))\\b(?![^.]{0,30}\\b(slow\\w*|speed\\w* up|accelerat\\w*|decelerat\\w*|back|backward|backwards|against|opposite)\\b)[^.]{0,25}\\b(so|means|therefore)\\b[^.]{0,15}\\b(something|a force|some force|there)( must| has to)( still)? (be )?(a force )?(push|pull|act|drive)\\w*",
      ),
      sproutQuestions: [
        'When I push my scooter with the same effort, I go the same speed. Doesn’t that mean force sets the speed?',
        'If a fan pushes a cart with a steady force, wouldn’t the cart settle at a nice steady speed?',
        'If I push harder, I go faster, right? So isn’t speed just how hard you push?',
        'If force doesn’t decide the speed, then what does a force actually do?',
        'When my scooter cruises at a steady speed, are the pushes on it equal, or is one winning?',
      ],
    },
    {
      id: HF,
      name: 'Heavier objects fall faster',
      studentVoice: 'The heavy ball obviously hits the ground first.',
      explanation:
        'It feels obvious, and part of it is true: Earth really does pull harder on heavier things, and in daily life a rock does beat a leaf to the ground. But a heavier object also has more mass to get moving, and twice the pull on twice the mass gives exactly the same acceleration. With air resistance negligible, a bowling ball and a tennis ball dropped together land together. The leaf is slow because air pushes back on its large surface, not because it is light.',
      conceptIds: ['phys.free-fall', 'phys.mass-weight'],
      prevalence: 0.5,
      sources: [CHAMPAGNE, HALLOUN_HESTENES, FCI],
      labId: 'lab.phys.drop-tower',
      bridge:
        "Drop two identical bricks side by side: they obviously fall together. Now tie them together with a thread — have you made a 'heavier object' that should suddenly fall faster? Nothing about either brick has changed, so they still fall together. Gravity pulls the double brick twice as hard, but there is twice as much mass to speed up, and the two effects cancel exactly.",
      keyIdeas: [
        {
          id: 'hf-same',
          statement: 'Without air resistance, heavy and light objects fall with the same acceleration and land together.',
          patterns: [
            "(?<!\\b(don'?t|doesn'?t|do not|does not|didn'?t|not|never|won'?t|wouldn'?t)\\b[^.]{0,20})same (time|rate|acceleration|speed|pace|moment|instant)",
            '(land|hit|fall|reach|drop)\\w*\\b[^.]{0,25}\\b(together|at once|simultaneous\\w*)',
            '\\b9[.,]8\\b',
            '(fall|drop|accelerate)\\w* (equally|identically|just as fast)',
          ],
        },
        {
          id: 'hf-mass',
          statement: 'A heavier object is pulled harder, but it also has more mass to speed up, so the two effects cancel.',
          patterns: [
            '(more|bigger|larger|extra|greater|twice the|double the|10 times the|ten times the) (mass|inertia)',
            'harder to (speed up|accelerate|get moving|move|start)',
            '\\bcancel\\w*',
            '(force|pull|weight) (divided by|over|÷) (the )?mass|\\ba ?= ?f ?/ ?m',
          ],
        },
        {
          id: 'hf-air',
          statement: 'Air resistance, not weight, is what makes light, spread-out things like feathers or flat paper fall slowly.',
          patterns: ['\\bair\\b', '\\bdrag\\b', '\\bvacuum\\b', '(on )?the moon\\b'],
        },
      ],
      flagPatterns: flags(
        "(?![^.!?]*\\?)(?:\\bheav(y|ier|iest)( one| ball| object| thing| rock| stone| hammer| box| stuff)?s?\\b[^.]{0,45}\\b(falls?|fall|falling|drops?|dropping|lands?|landing|hits?|reach\\w*|gets? (to )?(the )?(ground|floor|bottom)|goes down|comes down)\\b[^.]{0,25}\\b(faster|first|quicker|sooner|earlier|before|more quickly)\\b|\\bheav\\w*\\b[^.]{0,30}\\btakes? (about |a bit |a little |much )?(less time|half (as long|the time)|shorter)|\\b(falls?|lands?|hits?|drops?|reach\\w*)( the (ground|floor))?\\b[^.]{0,20}\\b(first|faster|quicker|sooner)\\b[^.]{0,30}\\b(because|cause|cuz|since|as)\\b[^.]{0,20}\\b(heav\\w*|weighs more|more (mass|weight)|more massive))",
        "\\blight(er|est)?( one| ball| object| thing| rock| stone|weight)?s?\\b[^.]{0,20}\\b(falls?|drops?|lands?|takes?|goes down)\\b[^.]{0,20}\\b(slower|more slowly|longer|later|second|last)\\b(?![^.]{0,40}\\b(air|drag|wind|resist))",
        "\\b(more|bigger|greater|extra) (weight|mass|heaviness)\\b[^.]{0,30}\\b(falls?|fall|drops?|go(es)?|lands?)\\b[^.]{0,15}\\b(faster|quicker|sooner|first)\\b|\\b(bigger|stronger|more|greater) (pull|gravity|weight|gravitational force)\\b[^.]{0,20}\\b(makes?|means|so) (it |things |them |the \\w+ )?(fall|drop|go)\\w* (down )?faster|\\bpulls? (it|them|the \\w+( \\w+)?) down faster",
        "\\b(heav\\w*|more mass|more weight)\\b[^.]{0,45}\\baccelerat\\w* (more|faster|quicker)\\b(?! slowly)|\\b(\\d+ ?kg|heavy|heavier|bigger|massive)( \\w+)? (rock|stone|ball|hammer|one|object|box)s? (lands?|hits?|falls?|reaches?)( the (ground|floor|surface))? (first|faster|sooner|before)\\b(?![^.]{0,40}\\b(air|drag|wind|resist))|\\bheav\\w*( \\w+)? (would |will )?(curves?|drops?|bends?|falls?) (down )?(more (sharply|steeply|quickly)|faster|sooner)\\b",
        "(twice|double|2 times|two times|10 times|ten times) (as )?(heavy|the mass|the weight|massive|as much mass)\\b[^.]{0,40}\\b(twice|double|2 times|two times|half|10 times|ten times) (as )?(fast|the speed|the time|as long|quick|as quickly)|\\bfalls? (\\d+|two|ten|twice|double)( times)? (faster|as fast|quicker)",
        "\\bweight (makes|helps|pulls|drags) (it|things|objects|them)( \\w+)? (fall|go|drop|down)\\w*( down)? (faster|quicker|first)|\\b(land|hit|fall)\\w* (together|at the same time)\\b[^.]{0,20}\\b(because|since|as|cause) (they )?(weigh the same|have the same (mass|weight)|are the same weight)|\\b(how fast|speed|acceleration|the time|fall\\w*)\\b[^.]{0,20}\\bdepends on (how heavy|the weight|its weight|the mass|its mass|how much it weighs)",
      ),
      sproutQuestions: [
        'But Earth pulls harder on a bowling ball than on a marble. Doesn’t a bigger pull mean a faster fall?',
        'Feathers float down and rocks plummet. Isn’t that just because rocks are heavier?',
        'If I tied two bricks together, wouldn’t the double brick fall twice as fast?',
        'So what is a feather fighting against, if it isn’t its own lightness?',
      ],
    },
    {
      id: ZV,
      name: 'Stopped means no acceleration',
      studentVoice: "At the very top it isn't moving, so its acceleration is zero.",
      explanation:
        "This mixes up two ideas that sound alike: velocity (how fast and which way something moves) and acceleration (how quickly that velocity is changing). It's an easy mix-up — in everyday speech 'accelerating' means 'speeding up', so something that isn't moving seems to have nothing to accelerate, and a tossed ball really does seem to hang still at the top. But at the top the ball's velocity is changing from upward to downward, and gravity never switches off, so its acceleration is 9.8 m/s² downward the whole time. If its acceleration were really zero there, the ball would stay floating at the top.",
      conceptIds: ['phys.acceleration', 'phys.free-fall'],
      prevalence: 0.5,
      sources: [TROWBRIDGE_81, TROWBRIDGE_80, FCI],
      labId: 'lab.phys.toss',
      bridge:
        "Think of a ball rolled up a smooth ramp: it slows, stops for an instant at its highest point and rolls straight back down — it never parks there. Or a swing at the top of its arc: you're still for a split second, yet you can feel yourself already heading back. Anything whose velocity changes from 'up' to 'down' must pass through zero, but the change itself never pauses. A tossed ball is the same: zero velocity at the top, still accelerating downward at 9.8 m/s².",
      keyIdeas: [
        {
          id: 'zv-diff',
          statement: 'Velocity and acceleration are different: acceleration is how quickly the velocity is changing.',
          patterns: [
            'accelerat\\w* (is|means|=|measures|tells( you)?)( how( fast| quickly| much)?)?( the)? (velocity|speed|motion)( is)? chang',
            'chang\\w* (in|of) (velocity|speed)',
            'rate (of|at which) (the )?(velocity|speed)',
            '(velocity|speed) (is )?(still )?chang\\w*',
            "(velocity|speed) (and|vs\\.?|versus|isn'?t|is not|are not|aren'?t|is different from) (the same as )?accelerat",
          ],
        },
        {
          id: 'zv-gravity',
          statement: 'Gravity keeps pulling the whole time, so the acceleration at the top is still 9.8 m/s² downward.',
          patterns: [
            '(gravity|earth|weight)\\b[^.]{0,30}\\b(still|always|whole time|never stops|keeps?|constantly|all the time|the entire time|continu\\w*|even at the top)',
            '9[.,]8|\\b10 ?m/s',
            '(still|always) (accelerat\\w*|has (an )?acceleration|pull\\w*)',
            'accelerat\\w* (is|stays|remains) (the same|constant|downward|down)',
          ],
        },
        {
          id: 'zv-instant',
          statement: 'At the top the velocity is changing from upward to downward, so it is zero for only an instant.',
          patterns: [
            '\\b(up|upward|upwards|rising|going up)\\b[^.]{0,30}\\b(to|then|into|becomes?) (down|downward|downwards|falling|going down|coming down)\\b',
            '\\b(instant|split second|brief|briefly|only zero|just zero|tiny fraction)\\b',
            '(chang|switch|revers|flip)\\w* direction',
          ],
        },
      ],
      flagPatterns: flags(
        "(isn'?t moving|is not moving|not moving|stopped|at rest|stands still|is still|zero (velocity|speed)|(velocity|speed) is (zero|0))\\b[^.]{0,40}\\b(acceleration|accelerating) (also |still |really |actually |just )?(is|would be|must be|has to be|becomes|goes to|=|will be) ?(also |still |really |actually |just )?(zero|0|nothing|none)\\b|\\b(no|zero) acceleration\\b[^.]{0,30}\\b(because|since|cause|as|when)\\b[^.]{0,15}(not moving|stopped|still|at rest|isn'?t moving|zero (speed|velocity)|(speed|velocity) is zero)",
        "\\b(can'?t|cannot|can not|isn'?t|is not|couldn'?t) (be )?accelerat\\w*\\b[^.]{0,30}\\b(not moving|stopped|still|at rest|zero (speed|velocity)|isn'?t moving)|\\b(not moving|stopped|stops|has stopped|is still|comes to a stop|at rest|isn'?t moving|zero (speed|velocity))\\b[^.]{0,20}\\b(so|means|therefore)\\b[^.]{0,25}(can'?t|cannot|isn'?t|is not|not) (be )?accelerat\\w*|\\b(stopped|stops|not moving|at rest|isn'?t moving|zero (speed|velocity)|(speed|velocity) is zero)\\b[^.]{0,25}\\b(so|means|therefore)\\b[^.]{0,15}\\b(no|zero) acceleration|\\b(zero (speed|velocity)|not moving|stopped|at rest)\\b[^.]{0,15}\\b(can'?t|cannot|can not|isn'?t|is not|couldn'?t) (be )?accelerat|^\\W*(zero|0|none|nothing)\\b[^.]{0,5}\\b(because|since|cause|as)\\b[^.]{0,10}\\b(it|she|he|the \\w+)(('s| is| was)? (not moving|still|stopped|at rest|stationary)|( isn'?t| is not| wasn'?t| was not) moving)( yet)?\\b",
        "\\bgravity (stops|stopped|turns off|switches off|disappears|is gone|isn'?t (acting|pulling|working)|is not (acting|pulling|working)|doesn'?t (act|pull|work)|does not (act|pull|work)|takes a (break|rest|pause))|\\bno gravity (at|when it'?s at) (the )?(very )?top|\\b(at the (very )?top|at its highest point)\\b[^.]{0,10}\\b(nothing|no force|no forces|no gravity)( is)? (pulling|acting|acts|pulls)|\\bnothing( is)? (pulling|acting)( on)? (it|her|him|the \\w+)\\b[^.]{0,20}\\b(at the (very )?top|so (it|she|he) (rests|stays|stops|hangs|floats|pauses))",
        "(?<!\\b(would|could|might|will|wouldn'?t)( (stay|be|just|keep))? )\\b(hovers?|hovering|hangs?|hanging|floats?|floating)( there| in the air| in midair| up there| at the top)|\\b(pauses?|stays?|rests?|sits?|stops?|stopped|waits?|hangs?)( \\w+)? (there |up there |at the top )?for a (short |little |brief )?(second|bit|while|little|few|pause)\\b|\\bweightless\\b[^.]{0,20}\\b(at the top|for a (moment|second|bit|instant))|\\b(at the top|top)\\b[^.]{0,20}\\bweightless|\\b(sits?|stays?|pauses?|hangs?|rests?|waits?) (there |up there |at the top )?for (\\d+|two|three|several|a few|some) (flashes|frames|seconds|moments|instants)\\b",
        "\\baccelerat\\w* (means|is) (going|moving) fast|\\bthe faster (it|something|you|an object|the \\w+) (goes|moves|is going|is moving|travels)\\b[^.]{0,15}\\b(the )?(more|bigger|greater) (it is |it'?s |its |it |the )?accelerat",
      ),
      sproutQuestions: [
        'At the top of a toss the ball is stopped. If it’s not moving, how can it be accelerating?',
        'Doesn’t “accelerating” just mean going really fast?',
        'If gravity is still pulling at the top, why does the ball look like it hangs there?',
        'So something could have zero speed and still be accelerating? How would that even work?',
        'How long is the ball really stopped at the top: a second, or just an instant?',
      ],
    },
    {
      id: BP,
      name: 'The bigger object pushes harder',
      studentVoice: 'In a crash, the truck hits the car harder than the car hits the truck.',
      explanation:
        "It seems obvious because the outcomes are so lopsided: the car crumples and is thrown backward while the truck barely slows. But the two forces are the two ends of a single interaction, so they are always equal in size — what differs is their effect. The same force gives the much lighter car a much larger acceleration (a = F/m), which is why it fares so much worse. Mass, speed and who 'did the hitting' change the damage, never the size of the paired forces.",
      conceptIds: ['phys.third-law'],
      prevalence: 0.65,
      sources: [FCI, MALONEY, BROWN],
      labId: 'lab.phys.collision',
      bridge:
        "Put a spring between your hand and a wall and push: the spring squashes and pushes equally hard on both ends — it can't push harder on one end than the other. In a collision, the crumpling bumpers act like that spring squeezed between the two vehicles, so the push on each is the same. The car still comes off worse, because the same push changes a light object's speed much more than a heavy one's. Equal forces, unequal effects.",
      keyIdeas: [
        {
          id: 'bp-equal',
          statement: 'The forces two objects exert on each other are always equal in size and opposite in direction.',
          patterns: [
            'equal (and opposite|in (size|strength|magnitude)|forces?|amount|push)',
            '(same|equal) (size|amount|strength|magnitude)',
            '(both|each)\\b[^.]{0,25}\\b(the )?same (force|push|amount)',
            '(push|pull|hit)\\w* (on |against )?(each other )?(equally|just as hard|as hard as)',
            '\\b(third|3rd) law',
            '(push|pull|hit)\\w*( \\w+){0,3} (back )?(equally|just as hard|as hard|with the same force)\\b',
            '\\b(forces?|pushes|pulls)\\b[^.]{0,30}\\b(are|is) (exactly |always |totally )?(equal|the same( size| strength)?)\\b',
          ],
        },
        {
          id: 'bp-pair',
          statement: "Both forces belong to one interaction, no matter which object is bigger, faster or 'started it'.",
          patterns: [
            "\\b(no matter|regardless of|doesn'?t matter|does not matter)\\b[^.]{0,30}\\b(mass|heav\\w*|size|big\\w*|speed|fast\\w*|who|which|strong\\w*|weight)",
            '(one|single|same) interaction',
            '\\bpairs?\\b',
          ],
        },
        {
          id: 'bp-effect',
          statement: 'The same force gives the lighter object a bigger acceleration (a = F/m), which is why it is affected more.',
          patterns: [
            '(lighter|smaller|less massive|less mass|car|bug|child|kid)\\b[^.]{0,40}\\b(accelerat\\w*|speeds? change|changes? speed|jolt\\w*|thrown|pushed back|moves? more|flies)\\b[^.]{0,20}\\b(more|bigger|larger|faster|further|farther)\\b',
            '(more|bigger|larger|greater) (acceleration|change in (speed|velocity|motion))',
            '\\ba ?= ?f ?/ ?m|\\bf ?= ?m ?[x*×]? ?a\\b',
            'same force\\b[^.]{0,40}\\b(different|bigger|smaller|more|less) (effect|acceleration|damage)',
            '(lighter|smaller|less massive|less mass|car|bug|child|kid)\\b[^.]{0,40}\\b(chang\\w* (its |their )?(speed|velocity|motion)|accelerat\\w*)\\b[^.]{0,25}\\b(more|bigger|larger|faster|a lot)\\b',
            '\\bsame force\\b[^.]{0,40}\\b(chang\\w*|affects?|moves?|jolts?|speeds?)\\b[^.]{0,30}\\b(more|less|differently|a lot)\\b',
          ],
        },
      ],
      flagPatterns: flags(
        "\\b(truck|bus|adult|man|grown-up|bigger|heavier|larger|big|heavy|massive|stronger|faster)( one| object| car| vehicle| thing| person| player| ball| team| guy| skater| kid)?s?\\b(?![^.]{0,40}\\b(gravity|gravitational|weight)\\b)[^.]{0,30}\\b(push|pushes|hit|hits|exerts?|gives?|delivers?|pull|pulls)\\b(?![^.]{0,50}\\b(ground|floor|table|scale|surface|spring)\\b)[^.]{0,25}\\b(harder|more force|a bigger force|a greater force|a stronger force|a larger force|more of a (push|force)|the bigger force|the greater force|more strongly)\\b|\\b(push|pushes|pushed|hits?|exerts?)\\w*( \\w+)? (harder|more force)\\b(?![^.]{0,30}\\b(ground|floor|table|scale|surface|spring)\\b)[^.]{0,20}\\b(since|because|as|cause)\\b[^.]{0,20}\\b(faster|heavier|bigger|moving|more mass|stronger)\\b|\\b(push|pushes|pushed|hits?|exerts?)( on| into)? (the |a )?\\w+ more\\b(?![^.]{0,30}\\b(ground|floor|table|scale|surface|spring)\\b)[^.]{0,20}\\b(because|since|as|cause)\\b[^.]{0,20}\\b(bigger|heavier|faster|stronger|more mass|more massive)\\b|\\bonly the (truck|bus|bigger|heavier|moving|faster) (\\w+ )?(exerts?|pushes|hits|does)\\b|\\b(just|only) gets? hit\\b",
        "\\b(smaller|lighter|little|less massive|car|bug|kid|child|wall|floor|ground|table)( one| object| car| thing| person)?s?\\b[^.]{0,30}\\b(push|pushes|hit|hits|exerts?|pull|pulls) (back )?(with )?(less|weaker|softer|a smaller|a weaker|a tiny|almost no|hardly any)\\b|\\bpush(es)? (back )?harder than (the )?(floor|wall|ground|table|other|it pushes)|\\b(almost |nearly )?(0|zero|hardly any|much less|a tiny|a smaller|a weaker)( N| newtons?| force| pull| push)\\b[^.]{0,25}\\b(because|since|as|cause) (you|it|she|he|the \\w+)( (is|are|'re|'s))? (tiny|small|so small|smaller|lighter|less massive|so light)\\b",
        "\\b(more|bigger|greater|larger) (mass|weight|size)\\b[^.]{0,20}\\b(means|gives|makes|so|equals|=|leads to|pushes with|pulls with|hits with|exerts)\\b (a |an )?(more|bigger|greater|larger|stronger) (force|push|hit|impact)(?![^.]{0,20}(gravity|weight|pull|on the (ground|table|floor)))",
        "\\b(damaged|dented|crushed|hurt|squashed|smashed|wrecked|moves?|thrown|flies|bounces?)( \\w+)? more\\b[^.]{0,30}\\b(so|because|means|since|which means)\\b[^.]{0,25}\\b(more|bigger|greater|stronger|larger) (force|push|hit)|\\b(more|bigger|greater) (force|push) on the (car|bug|smaller|lighter|child|kid)\\b[^.]{0,30}\\b(because|since|so|that'?s why)\\b|(?<=\\b(crushed|damaged|dented|smashed|hurt|squashed|wrecked)\\b(?:[^.]){0,40})\\b(so|because|which means|means|that means)\\b[^.]{0,20}\\b(felt|got|received|took|feels|gets|must have (felt|got|taken)) (more|a bigger|a greater|the bigger|the greater|a stronger) (force|push|hit)|\\b(moving faster|moves faster|ends up faster|faster|thrown farther|moves more)\\b[^.]{0,25}\\b(must|has to)( have)? (received|got|felt|gotten|taken) (the |a )?(bigger|more|greater|stronger) (force|push)",
        "\\b(doing the|does the|started the|starts the|begins the|initiates the) (pushing|hitting|pulling|push|hit)\\b[^.]{0,40}\\b(harder|more force|bigger|greater|stronger)\\b|\\b(pushes|pushed|hits|hit) first\\b[^.]{0,25}\\b(more force|harder|bigger force)|\\b(starts?|started) the push\\b[^.]{0,40}\\b(putting|puts?) (the |all the )?force|\\b(heavier|bigger)\\b[^.]{0,20}\\b(does|doing) (all )?(of )?the (hitting|pushing)",
        "\\b(equal|just as hard|equally hard|the same force|equal forces?|same size)\\b[^.]{0,20}\\b(only )?(because|since|cause|as)\\b[^.]{0,40}\\b(heavier|bigger|stronger|(the )?same (mass|weight|size)|equal (mass|masses|weight))",
      ),
      sproutQuestions: [
        'But the car gets totally smashed and the truck is fine. Doesn’t that prove the truck hit harder?',
        'How can a tiny bug push on a giant bus just as hard as the bus pushes on it?',
        'If the pushes match, why does the little car get thrown so much further than the truck?',
        'When I push a wall, I’m the one doing the pushing. Why would the wall push back just as hard?',
        'Does it matter which one is bigger, or who started the crash?',
      ],
    },
    {
      id: CM,
      name: "Objects 'remember' curved paths",
      studentVoice: 'A ball shot out of a curved tube keeps curving for a while.',
      explanation:
        "It's a natural picture: if an object can store a push, why not a curve? And in sports, spinning balls really do bend through the air (an effect of the air, not of memory). Even many university students draw a ball leaving a curved tube as still curving (McCloskey, Caramazza & Green 1980). But once the ball leaves the tube, nothing pushes it sideways, so its direction stops changing and it travels in a straight line — objects keep their velocity, not the shape of their old path.",
      conceptIds: ['phys.inertia', 'phys.circular'],
      prevalence: 0.35,
      sources: [MCCLOSKEY_80, MCCLOSKEY_83, KAISER, FCI],
      labId: 'lab.phys.curved-exit',
      bridge:
        'Picture sparks flying off a spinning grinding wheel: every spark leaves along a tangent to the wheel — none of them keep following its curve. Or a car on an icy bend whose tires lose grip: it slides straight ahead instead of following the road. The wheel, the road or the tube was pushing sideways the whole time; take that push away and nothing is left to bend the path. Objects carry their velocity with them, but not their curve.',
      keyIdeas: [
        {
          id: 'cm-straight',
          statement: 'Once it leaves the curve, the object moves in a straight line.',
          patterns: [
            "(?<!\\b(don'?t|doesn'?t|do not|does not|didn'?t|not|never|won'?t|wouldn'?t)\\b[^.]{0,20})straight (line|path|ahead|on|off|away|forward)",
            '(goes?|going|moves?|moving|travels?|flies|fly|shoots?|rolls?|slides?|continues?|heads?) (off )?straight',
            '\\btangent\\w*',
          ],
        },
        {
          id: 'cm-noforce',
          statement: 'After it leaves, nothing pushes it sideways, so its direction stops changing.',
          patterns: [
            '\\b(no|nothing|not any|without (a |any )?)( \\w+){0,2} (force|push|pull|wall|tube|track|string|wire|road|friction)\\w*\\b[^.]{0,40}\\b(sideways|turn\\w*|curv\\w*|bend\\w*|chang\\w* (its |the )?direction)',
            '(tube|wall|track|string|wire|road|rail|groove)\\b[^.]{0,30}\\b(push\\w*|pull\\w*|force\\w*|turn\\w*|bend\\w*)',
            'sideways (force|push)|(inward|centripetal) (force|push|pull)',
          ],
        },
        {
          id: 'cm-velocity',
          statement: 'It keeps the same velocity it had at the instant it left — same speed, same direction.',
          patterns: [
            "(same|its|that|the) (direction|velocity)( it had| as| at the (exit|end|moment|point|instant|release)| it was (going|moving|heading|travell?ing))",
            '(keeps?|keeping|continues?|carries on|stays?) (going |moving |heading |travell?ing )?(in )?(the |that |its )?(same|that|its|original|last) (direction|velocity|way)',
            "(don'?t|doesn'?t|do not|does not|can'?t|cannot|won'?t) (remember|keep|store|hold)( \\w+)? (the )?(curve|circle|spiral|turn|path|curving)",
            "(direction|way) (it was|it'?s) (already )?(moving|going|heading|headed|travell?ing)",
          ],
        },
      ],
      flagPatterns: flags(
        "(?<!\\b(what|which|force|wall|road|friction|track) )\\b(keeps?|keep|keeping|continues?|continue|continuing|still|carries on|carry on|goes on|go on)( on)? (to )?(curv\\w*|turning|spiral\\w*|circl\\w*|bend\\w*|going (in |around )?(a |the )?(curve|circle|spiral|round|around|loop)|following the (curve|circle|path|bend|road|track|tube))\\b(?! (it|them|her|him)\\b)(?![^.]{0,40}\\b(because|as long as|while|since|if|when|until)\\b[^.]{0,30}\\b(push|pull|force|wall|tube|string|friction|road|track))",
        "\\b(remembers?|remembering|memory of|used to|gets? used to|got used to|trained)( \\w+)?( the)? (curve|curving|circle|circular|spiral|turn|turning|path|loop|bend)\\b|\\b(circular|curv\\w*|spiral|turning) (momentum|impetus|inertia)\\b|\\bbuilt[- ]up (a )?(curve|curving|circular|turning|spin)|\\b(keeps?|keeping|retains?|has|still has) (some of |a bit of |part of )?(its |the |that )?(circular|curv\\w*|turning|spinning|spin) (motion|movement)|\\b(turning|circular|curving|spinning) (motion|movement) (carries on|continues|keeps going|stays|lasts)|\\b(keeps?|keeping|retains?|holds? on to) (some of |a bit of |part of )?(its|the|that) (curve|curving|spin|turn)\\b(?! (while|as long as|until|when|only|inside)\\b)",
        "\\b(gradually|slowly|eventually|after a (while|bit|moment|second)|bit by bit|little by little|over time) (straightens?|straightening|goes straight|becomes? straight|stops? curving|uncurls?|unwinds?)|\\b(straightens?|straightening) (out )?(gradually|slowly|eventually|after a (while|bit))|\\bcurv\\w* (at first|for a (bit|while|moment))\\b[^.]{0,20}\\b(then )?(straighten\\w*|goes? straight)|\\b(curve|curving|turning|turns|bends?) less and less",
        "\\b(curves?|curving|bends?|bending|spirals?|spiraling|spiralling|turns?|turning|circles?|circling) (a little|a bit|for a (while|bit|moment|second|short (time|while|distance))|slightly|some more|a little more)\\b[^.]{0,20}\\b(after|once|when|as) (it )?(leaves|exits|comes out|gets out|is released|is let go|flies off)",
      ),
      sproutQuestions: [
        'The ball spent all that time going round the tube. Wouldn’t it come out still curving a little, instead of in a straight line?',
        'Footballers can make a ball bend through the air. Isn’t that the same thing?',
        'If nothing pushes it straight, why wouldn’t it just keep curving?',
        'So what was the tube actually doing to the ball while it was inside?',
        'Right as it leaves, which way is the ball heading, and does it keep heading that way?',
      ],
    },
    {
      id: CF,
      name: 'An outward force flings things in circles',
      studentVoice: 'When you swing something round, a force pulls it outward.',
      explanation:
        "You really do feel flung outward on a merry-go-round or in a car taking a sharp turn, so an outward force seems undeniable. That feeling is your own inertia: your body keeps trying to go straight while the seat, door or rope pushes or pulls you inward to make you turn. Seen from the ground, the only horizontal force on something moving in a circle points toward the centre, and if it stops, the object flies off along the tangent rather than straight outward. ('Centrifugal force' is a bookkeeping tool for spinning reference frames, not a push or pull from any object.)",
      conceptIds: ['phys.circular'],
      prevalence: 0.45,
      sources: [GARDNER, FCI],
      labId: 'lab.phys.curved-exit',
      bridge:
        "Think about sitting in a car that swerves left: you feel 'thrown' to the right, against the door. Now watch the same moment from the roadside: your body simply kept going straight, and the car turned under you until the door pushed you inward to come along. A stone in a sling is the same — the strap pulls it inward, and the moment it's released the stone flies straight on along the tangent, not outward. The 'outward fling' is inertia, felt from inside the turn.",
      keyIdeas: [
        {
          id: 'cf-inward',
          statement: 'Moving in a circle needs a net force pointing toward the centre (a centripetal force).',
          patterns: [
            '(toward|towards|into|to|at) the (centre|center|middle|inside)',
            '\\b(inward|inwards|centripetal)\\b',
            '\\b(pull|push)\\w* (it |them |her |him |you )?in\\b',
          ],
        },
        {
          id: 'cf-tangent',
          statement: 'If the inward force stops, the object flies off in a straight line along the tangent, in the direction it was already moving.',
          patterns: [
            '\\btangent\\w*',
            "(?<!\\b(don'?t|doesn'?t|do not|does not|didn'?t|not|never|won'?t|wouldn'?t)\\b[^.]{0,20})straight (line|ahead|path|on)",
            "(direction|way) (it was|it'?s) (already )?(moving|going|headed|heading|travell?ing)",
          ],
        },
        {
          id: 'cf-inertia',
          statement: 'Feeling flung to the outside is inertia: your body keeps trying to go straight while something pushes you inward.',
          patterns: [
            '\\binertia\\b',
            '(keep|keeps|wants? to|trying to|tries to|would|tend\\w* to) (go(ing)?|move|moving|travel\\w*|continu\\w*)( on)?( in a)? straight',
            '(body|you|she|he|passenger|water|stone)\\b[^.]{0,20}\\b(wants?|tries|trying|tends?) to (keep|go|continue)',
          ],
        },
      ],
      flagPatterns: flags(
        "(?<!\\b(no|not an?|isn'?t an?|is not an?|never an?|without an?|without any|zero|any|thing as|so-called) )\\b(outward|outwards|centrifugal|outer) (force|pull|push)(?!s?,? (is|isn'?t|is not|does ?n'?t|does not|aren'?t|are not|was|are)\\b)",
        "(?<!\\b(no|any|not an?|isn'?t an?|without an?) )\\b(force|something|it|that|which|inertia|spinning|spin)( is)? (pulls?|pulling|pushes?|pushing|throws?|throwing|flings?|flinging|drags?) (it |them |you |things |her |him |me |us |the \\w+ )?(outward|outwards|away from the (centre|center|middle)|to the outside|out\\b)(?![^.]{0,30}tangent)",
        "(?<!\\bfeel(ing|s)?( like)?( you'?re| you are| being| it'?s)? ['\\\"]?)\\b(thrown|flung|flies|fly|flew|shoots?|pushed|pulled|swings?|swinging|swung) (off )?(straight |directly |right )?(outward|outwards|away from the (centre|center|middle))(?![^.]{0,30}tangent)|(?<!\\bnot )\\b(straight|directly) (outward|outwards|out from the (centre|center|middle))(?![^.]{0,30}tangent)|\\b(slides?|sliding|goes|moves?) (directly|straight) (outward|outwards|out|away from)\\b(?![^.]{0,30}tangent)",
        "(?<!\\b(no|any|not an?|isn'?t an?) )\\b(outward|outwards|centrifugal) (force|pull|push)?\\b[^.]{0,30}\\b(balances?|balanced|cancels?|cancell?ed|equals?|matches?)\\b|\\b(inward|centripetal) (and|&) (outward|centrifugal)( forces?)? (balance|cancel|are equal|equal)",
        "\\b(feel|feels|felt|feeling) (a |an |the )?(force|push|pull) (pushing |pulling |throwing )?(me |you |her |him |us |them )?(outward|outwards|out\\b|to the (side|outside)|against the (door|wall|side))",
      ),
      sproutQuestions: [
        'When the car turns, I get thrown against the door. What’s pushing me outward, if it isn’t a force?',
        'If the string breaks, won’t the stone fly straight out, away from the middle?',
        'If the pull points toward the centre, why doesn’t the stone just fall into the middle?',
        'Isn’t it centrifugal force that squeezes the water out in the spin cycle?',
      ],
    },
    {
      id: PS,
      name: "Tables can't push",
      studentVoice: "A table just holds the book up — it doesn't push on it.",
      explanation:
        "It fits how we talk and what we see: a table isn't alive, isn't straining and doesn't visibly move, so it seems to be just 'in the way'. But if gravity were the only force on a book, the book would speed up downward right through the table. The tabletop actually squashes a tiny amount — like a very stiff spring or a trampoline — and pushes up on the book with a force equal to its weight. Load it more and it squashes a little more and pushes harder, until eventually it breaks.",
      conceptIds: ['phys.normal-force', 'phys.net-force'],
      prevalence: 0.4,
      sources: [MINSTRELL, CLEMENT_93, CAMP_CLEMENT, FCI],
      bridge:
        'Start with something everyone agrees on: press down on a spring with your hand and the spring pushes back up — you can feel it. Now picture a book resting on a soft foam pad, then on a thin board that sags a little under it: the bent board is acting like a spring, so it must be pushing up too. A wooden table is just a much stiffer board — it bends far too little to see, but it pushes up the same way. That upward push, the normal force, exactly balances the book’s weight.',
      keyIdeas: [
        {
          id: 'ps-push',
          statement: 'The table pushes up on the book with an upward normal force.',
          patterns: [
            '\\b(table|surface|floor|ground|desk|shelf|wall|it|door|chair|scale|board)s? (is )?(pushes|push|pushing|exerts?|exerting|gives?|giving|applies|applying|puts?|putting|provides?|providing|supplies)( \\w+){0,3} (up|upward|upwards|back|force|a force|push)\\b',
            '\\b(normal|support|reaction|contact) force',
            '\\b(upward|upwards) (push|force)',
            '\\bpush(es|ing)? (it |the \\w+ )?(back )?up\\b',
          ],
        },
        {
          id: 'ps-balance',
          statement: 'The upward push balances the downward pull of gravity, so the net force is zero and the book stays at rest.',
          patterns: [
            '\\bbalanc\\w*',
            '\\bcancel\\w*',
            'net force (is |of )?(zero|0|nothing)|no net force|zero net force',
            "equal and opposite|(equal|same) (to|as) (the |its )?(weight|gravity|pull)|(as hard as|just as hard as|equal to) (gravity|its weight|the weight)",
          ],
        },
        {
          id: 'ps-spring',
          statement: 'The surface squashes very slightly, like a stiff spring, and pushes back harder the more it is squashed.',
          patterns: ['\\bspring\\w*', '\\b(squash|squish|compress|bend|deform|dent|flex|sag|bow)\\w*', '\\b(trampoline|mattress|foam|rubber|cushion)'],
        },
      ],
      flagPatterns: flags(
        "\\b(tables?|surfaces?|floors?|the ground|walls?|desks?|shelf|shelves|doors?|chairs?|carpets?|rugs?|mats?|roads?|the ice)( can| could| does| will| is able to)? (just |only |simply |merely )(holds?|hold|holding|supports?|support|supporting|blocks?|block|blocking|is in the way|gets? in the way|are in the way|sits? there|stops? (it|her|him|you|them|the \\w+)|catch(es)?)\\b(?![^.]{0,30}\\b(by push\\w*|pushes|pushing|with (an? )?(\\w+ )?(force|push)|(upward|normal|support|contact) force))",
        "\\b(tables?|surfaces?|floors?|the ground|walls?|desks?|shelf|shelves|doors?|chairs?|carpets?|rugs?|mats?|roads?|the ice)( \\w+)? (can'?t|cannot|can not|don'?t|doesn'?t|does not|do not|isn'?t able to|aren'?t able to|is not able to|couldn'?t|never) (really |actually )?(push|exert|apply|make|put|give|produce|create|change how (hard|much)|adjust)\\b|\\b(can|will) (only )?hold (you|it|them|things|the \\w+|a \\w+) up\\b[^.]{0,15}\\b(but|yet)\\b[^.]{0,10}(can'?t|cannot|doesn'?t|does not|won'?t) (push|exert)",
        "\\bonly (living things|people|animals|things that (move|are alive|have energy)|active things|alive things|muscles|motors|engines|machines|moving things|humans|things with (muscles|energy|motors))( \\w+)? (can )?(push|pull|exert|make|apply|give|create)|\\b(your|my|his|her|our|the) (own )?(muscles?|legs?) (push|pushes|move|moves|propel|propels|drive|drives) (you|me|him|her|us|the (body|person|walker))( \\w+)? forward\\b(?![^.]{0,40}\\b(ground|floor|road|friction|pavement)\\b)",
        "\\b(not|isn'?t|is not|aren'?t|are not)( \\w+)? (alive|living|moving|doing anything|trying|active|powered|a living thing)\\b[^.]{0,40}(can'?t|cannot|doesn'?t|does not|couldn'?t|won'?t|isn'?t able to) (push|exert|apply|pull|make|give|do)",
        "(?<!\\b(falls?|falling|fell|drops?|dropped|dropping|thrown|flying|in the air)\\b[^.]*)\\b(the )?only force (acting )?on (the |a )?(book|vase|cup|laptop|lamp|box|crate|plate|bowl|mug|person|stack)s?( (?!(falls?|falling|fell|drops?|dropped|dropping|thrown|flying)\\b)\\w+){0,3} (is|=) (gravity|its weight|weight|the weight|the pull of gravity)(?![^.]*\\b(falls?|falling|fell|drops?|dropped|dropping|thrown|flying|in the air|free.?fall\\w*)\\b)",
      ),
      sproutQuestions: [
        'But a table isn’t alive. How can it push anything?',
        'If the table is pushing up on my book, why doesn’t the book fly up into the air?',
        'I can’t see the table bend at all. How does it know how hard to push?',
        'So is the floor pushing up on me right now? Why can’t I feel it?',
        'If gravity pulls the book down and the table pushes it up, which one wins?',
      ],
    },
  ],
  items: [...probeItems, ...transferItems],
  references: [FCI, HALLOUN_HESTENES, HAKE, FMCE, MCCLOSKEY_83, CLEMENT_93],
};
