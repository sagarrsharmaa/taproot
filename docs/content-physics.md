# Physics content: Forces & Motion

Owner: content-physics, then reviewer-physics (adversarial review, see "Review log") · File: `src/content/physics.ts` (self-contained; does not import `stub.ts`)

## Status

| Check | Result |
|---|---|
| `npm run validate:content -- physics` | **0 errors, 0 warnings** (14 concepts · 8 misconceptions · 30 probe · 13 transfer) |
| `npx tsc -b --noEmit` | clean |
| `npm test` (all 20 files, 277 tests) | pass |
| Regex harness, both app matchers (scratch, see "Text matching") | 0 failures on 248 sentences; 0 false flags on 47 fresh correct sentences |
| Flag sweep over every correct text in the domain (254 texts) | 0 false flags; reason-distractor recall 87/87, 0 cross-fires |
| App (`#/diagnose/physics`, 12-item click-through at 390 px, figure items rendered) | no console errors |
| Engine recovery (single-misconception learners, 12-item cap, 2 seed batches) | 179/192 (93%) |

## Design notes

**Spine fidelity.** All 14 concept ids and prerequisites, all 8 misconception ids (with their spine prevalences), and every `labId` (6 labs across 7 misconceptions; curved-memory and centrifugal share `lab.phys.curved-exit`) are unchanged. `passive-surfaces` has no lab, as in the spine. The two spine items (`phys.q.spine-puck`, `phys.q.spine-truck`) were replaced by the full set. Nothing else in the codebase referenced them.

**Framing.** Each misconception is presented as a sensible everyday intuition: on Earth, things *do* stop when you stop pushing. Its `explanation` then states the fact that breaks it. Each `bridge` follows Clement's (1993) anchoring-and-bridging method. It starts from an anchor the learner already trusts (an air-hockey puck, a spring between hand and wall, sparks leaving a grinding wheel, a hand pressing a spring), moves through a bridging case, and arrives at the target. The heavier-falls-faster bridge uses Galileo's tied-bricks thought experiment. Each misconception has 3 key ideas, which is what Repair checks in a teach-back. It also has 4 `sproutQuestions` written in Sprout's voice while Sprout still believes the misconception.

**Items.** There are 30 probe items and 13 transfer-only items. Every item has 3–4 options per tier, exactly one correct, with ids `a`–`d`. The tiers do different jobs:
- *Answer tier.* Distractors are the classic FCI/FMCE responses, written the way students say them ("the force of the kick", "it sits at the top for a moment").
- *Reason tier.* This tier separates misconceptions. Where several misconceptions predict the same wrong answer, each one gets its own reason. On the toss strobe, impetus ("the throw's upward force fades") is separate from zero-velocity ("at the top it has stopped… it hangs there") and force-velocity ("a steady force, so a steady speed"). On the spiral tube, curved-memory ("it built up a curving motion that fades") is separate from centrifugal ("an outward force throws it from the centre") and impetus ("the launch force keeps pushing until it runs out"). On the truck–car item, bigger-pushes ("the heavier vehicle exerts the bigger force", "damaged more, so a bigger force") is separate from impetus ("the faster vehicle carries more force into the crash").
- *False-positive traps.* Here the misconception is tagged only on a reason, in an item whose correct answer the misconception also reaches. A right answer paired with that reason is strong evidence (ENGINE.md §FP).
  - Pure traps (the misconception is tagged only on the reason tier and its reason is consistent with the correct answer): `rolling-ball` (impetus: "friction slowly uses up the push the kick stored"), `swing-top` (zero-velocity: "zero" is right, "so she isn't accelerating" is not), `toss-strobe` and `spiral-tube` (impetus), `paper-ball`, `table-edge`, `bullets` (heavier-falls-faster), `walking` (bigger-pushes).
  - Mixed traps (a tagged distractor answer *and* a right-answer/wrong-reason path): `puck-strobe` ("the shove's force stays in the puck"), `lean-wall` ("the wall pushes back as hard *because it is heavier*"), `skaters` ("equal forces *because* they have the same mass"), `gravity-pull`.
  - Reason-only tags that predict a *wrong* answer (e.g. impetus on `truck-car`, force-velocity on `golf-top`/`car-door`) are deliberately not called traps: the engine reads them as weak, ambiguous evidence (ENGINE.md §FP).

**Balance.** Correct-answer positions are {a:11, b:12, c:11, d:9}; correct-reason positions are {a:11, b:10, c:12, d:10}. The correct option is never the uniquely longest in either tier (the validator only checks answers; reasons were held to the same bar). The UI shuffles options anyway.

**Representations (probe).** Real-world 14, visual 7, numeric 5, verbal 4. Transfer items are mostly real-world or numeric, so a repaired idea is checked in a new context.

**Figures.** There are 8 inline SVGs, each ≤ 2.2 KB. Geometry was checked analytically (tube-arc centre and exit tangent, string-snap tangent for clockwise motion, parabolic table-edge path, uniform-deceleration strobe gaps) and by rendering. They use palette and neutral colours only, with no ids, `<marker>` or `<defs>`, so they are safe to repeat on one page. Each has `role="img"` and an `aria-label` that carries the same information as the picture. All were rendered and checked in isolation and inside the probe UI.

| Item | Figure |
|---|---|
| `toss-strobe` | Three vertical strobe strips of a tossed ball: gaps 10:8:6:4:2 (top just after the last flash, so the top dots never overlap and cannot be misread as a pause) / even gaps / the same rise plus 3 flashes at the top |
| `puck-strobe` | Three horizontal strobe strips of a puck on ice (even / shrinking / growing) |
| `ramp-graph` | v–t graph crossing zero at t = 2 s |
| `golf-top` | Golf-ball trajectory with velocity arrow at the highest point |
| `cart-forces` | Cart moving left with 12 N right and 4 N left |
| `spiral-tube` | Top view of a C-shaped tube and four exit paths (the McCloskey task) |
| `table-edge` | Ball leaving a table: four candidate paths (path 2 is an exact parabola) |
| `string-snap` | Top view of a whirled stone at point P: tangent / radial / curving paths |

## Misconception → items

The FCI codes are an approximate mapping to the taxonomy in Hestenes, Wells & Swackhamer (1992), Table II (codes checked against the paper: K2 velocity–acceleration undiscriminated, I5 circular impetus, AF2/AF4/AF6/AF7, R2, AR1/AR2, G3, CF, Ob). They are a guide, not a one-to-one equivalence.

| Misconception | FCI taxonomy (approx.) | Lab | Probe items | Transfer items |
|---|---|---|---|---|
| `impetus` | I1, I3, AF7 | `lab.phys.ice-puck` | 15: toss-strobe, puck-strobe, swing-top, track-exit, toss-top-accel, ramp-graph, golf-top, box-letgo, rolling-ball, space-probe, spiral-tube, fan-cart, truck-car, table-edge, bullets | 4: air-hockey, plane-drop, winch-sled, bug-windshield |
| `force-velocity` | AF2, AF4, AF6, R2 | `lab.phys.thrust-cart` | 9: toss-strobe, golf-top, box-letgo, elevator, cart-forces, push-crate, fan-cart, double-force, car-door | 4: winch-sled, highway, adult-child, roundabout |
| `heavier-falls-faster` | G3 | `lab.phys.drop-tower` | 6: gravity-pull, moon-drop, two-balls, paper-ball, table-edge, bullets | 2: release, hammer-feather |
| `zero-velocity-zero-accel` | K2 | `lab.phys.toss` | 5: toss-strobe, swing-top, toss-top-accel, ramp-graph, golf-top | 2: highway, release |
| `bigger-pushes-harder` | AR1, AR2 | `lab.phys.collision` | 4: lean-wall, truck-car, skaters, earth-pull | 3: adult-child, bug-windshield, walking |
| `curved-memory` | I5 (circular impetus) | `lab.phys.curved-exit` | 4: track-exit, spiral-tube, string-snap, icy-curve | 1: hammer-throw |
| `centrifugal` | CF (FCI lists it but has no item designed for it; Gardner 1984 is the primary source) | `lab.phys.curved-exit` | 5: track-exit, spiral-tube, string-snap, icy-curve, car-door | 3: hammer-throw, spin-dryer, roundabout |
| `passive-surfaces` | Ob, AF1 | — | 6: box-letgo, book-table, lean-wall, rolling-ball, push-crate, car-door | 2: two-boxes, walking |

**Concept coverage (primary concept of probe items).** Every concept is the primary concept of at least 2 probe items:
- position: toss-strobe, puck-strobe
- velocity: swing-top, track-exit
- acceleration: toss-top-accel, ramp-graph
- force: golf-top, box-letgo
- net-force: elevator, cart-forces
- normal-force: book-table, lean-wall
- friction: rolling-ball, push-crate
- inertia: space-probe, spiral-tube
- second-law: fan-cart, double-force
- third-law: truck-car, skaters, earth-pull
- mass-weight: gravity-pull, moon-drop
- free-fall: two-balls, paper-ball
- projectile: table-edge, bullets
- circular: string-snap, icy-curve, car-door

## Text matching (keyIdeas, flagPatterns)

Each misconception has 4–6 flag patterns and 3 key ideas, with 2–6 patterns per key idea. Flag patterns drive offline Sprout, offline reason classification (`src/ai/offline.ts`) **and** the Repair explain box (`src/components/repair/checks.ts`); key ideas drive teach-back scoring.

**`flags()` hardening (added in review).** The two app matchers treat negation differently: `matchPattern` cancels a match that contains a negator, but the Repair check only looks for a negator *before* the match. Before the review, correct repaired explanations such as "Heavy things do not fall faster", "The truck does not push harder" or "A constant force does not give a constant speed" were flagged as the misconception in the Repair explain box. Every flag list now passes through `flags()` in `physics.ts`, which (1) adds a question guard, so a sentence ending in "?" never flags, and (2) rewrites each bounded gap `[^.]{0,N}` outside a lookahead into a gap that cannot cross a negator. Negators that are fixed parts of a pattern ("tables can't push") still match. To opt a single gap out, write it as `(?:[^.]){0,N}` (used once, for "the bug is crushed and the bus is **not**, so the bug felt more force").

The patterns are built around how `matchPattern` (`src/ai/text.ts`) works:
- **Negation.** A negator in the 3 words before a match, in the same clause, cancels it. A negator *inside* the match also cancels it, but only when the pattern source contains no negation word (`SRC_NEGATION`). Lookbehinds such as `(?<!\b(no|not an?) )` count as negation words. Alternatives whose correctness depends on in-match negation are therefore kept in patterns with no negation word anywhere in the source. Example: "the force of the kick does **not** stay in the ball" must not flag.
- **Leftmost match.** Only the leftmost match is checked. If it is negated, the pattern does not fire, even when a later part of the sentence would have matched. For causal claims such as "the bug is crushed and the bus is not, **so** the bug felt more force", the match is anchored at the connective with a lookbehind.
- **Decimals.** `[^.]` spans would stop at "0.5 m/s", so spans that need to cross numbers use `([^.]|\.\d)`.
- **Correct physics nearby.** Flags exclude contexts that make the same words correct. Examples: "slows down *because of friction*", "the tube keeps turning it *while it's inside*", "speeds up then levels off *with air resistance*", "the *ground* pushes harder on the heavier box", and "would *stay floating* if acceleration were zero".
- **Question guard.** No flag fires inside a question (`(?![^.!?]*\?)`, now added to every pattern by `flags()`), so rhetorical questions ("Does the push run out? No…") and the Galileo bridge question are safe.

**Testing approach (scratch scripts; not in the repo).** Review round: 108 must-flag and 140 must-not-flag sentences (including 38 negated or question forms written to break gap patterns) run through *both* matchers; then a fresh, untuned set of 47 correct explanations (0 false flags) and 21 misconception phrasings (all flagged after five recall fixes); 25 key-idea credits and 5 negated key-idea sentences. Original authoring round:
1. A per-misconception harness:
   - 82 flag positives in students' own words: misspellings, "cuz", reversed clause order.
   - 71 flag negatives: correct explanations, negated misconceptions, and correct sentences reusing the same nouns.
   - Every positive and negative is also checked against all 8 misconceptions (cross-flag check).
   - 5+ positives and negatives for each of the 24 key ideas.
   - A dead-pattern report.
   - 17 `classifyReasonOffline` cases.
2. A sweep that runs every flag over every correct option, every explanation sentence, every concept summary, every key-idea statement and every bridge sentence (280 texts): 0 false flags. The same sweep reports recall on misconception-tagged distractors. Flags fire on 135 of 160; the misses are bare answer-tier texts such as "Zero at that instant" and "Path 1 — straight out, then straight down", which the classifier still matches through option similarity. Distractors are never flagged by the wrong misconception (0 cross-fires).
3. 25 extra adversarial correct statements, aimed at the newest alternatives: 0 false flags.

## Engine check on the real content

Simulated learners holding exactly one misconception went through the adaptive session (12-item cap; 12 learners per misconception; scratch script). The held misconception reached P ≥ 0.5 in **92/96** runs. Every misconception was recovered in 12/12 runs except heavier-falls-faster (9/12) and bigger-pushes-harder (11/12). The engine fixture `forcesFixture()` gives 87/96 under the same protocol. Spurious misconceptions at P ≥ 0.5 averaged 0.44 per run, against 0.41 on the fixture.

After the review, the same protocol was re-run on two fresh seed batches: **91/96 and 88/96** (179/192 = 93%). Spurious misconceptions averaged 0.46–0.56 per run, and false-positive responses about 1.5 per run.

Heavier-falls-faster misses happen when the 12-item cap is reached before any of its strongest items (`two-balls`, `moon-drop`, `paper-ball`) is chosen. That is a property of selection under the cap, not of the items.

## Sources

Domain references:
- Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. *The Physics Teacher, 30*(3), 141–158. https://doi.org/10.1119/1.2343497
- Halloun, I. A., & Hestenes, D. (1985). Common sense concepts about motion. *American Journal of Physics, 53*(11), 1056–1065.
- Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. *American Journal of Physics, 66*(1), 64–74. https://doi.org/10.1119/1.18809
- Thornton, R. K., & Sokoloff, D. R. (1998). Assessing student learning of Newton's laws: The Force and Motion Conceptual Evaluation and the evaluation of active learning laboratory and lecture curricula. *American Journal of Physics, 66*(4), 338–352.
- McCloskey, M. (1983). Intuitive physics. *Scientific American, 248*(4), 122–130.
- Clement, J. (1993). Using bridging analogies and anchoring intuitions to deal with students' preconceptions in physics. *Journal of Research in Science Teaching, 30*(10), 1241–1257.

Misconception-specific sources:
- McCloskey, M., Caramazza, A., & Green, B. (1980). Curvilinear motion in the absence of external forces: Naïve beliefs about the motion of objects. *Science, 210*(4474), 1139–1141. https://doi.org/10.1126/science.210.4474.1139 (curved-memory)
- Kaiser, M. K., McCloskey, M., & Proffitt, D. R. (1986). Development of intuitive theories of motion: Curvilinear motion in the absence of external forces. *Developmental Psychology, 22*(1), 67–71. (curved-memory)
- Clement, J. (1982). Students' preconceptions in introductory mechanics. *American Journal of Physics, 50*(1), 66–71. (impetus, force-velocity)
- Viennot, L. (1979). Spontaneous reasoning in elementary dynamics. *European Journal of Science Education, 1*(2), 205–221. (force-velocity)
- Gardner, P. L. (1984). Circular motion: Some post-instructional alternative frameworks. *Research in Science Education, 14*, 136–145. (centrifugal)
- McCloskey, M., Washburn, A., & Felch, L. (1983). Intuitive physics: The straight-down belief and its origin. *Journal of Experimental Psychology: Learning, Memory, and Cognition, 9*(4), 636–649. (cited in the `plane-drop` explanation)
- Champagne, A. B., Klopfer, L. E., & Anderson, J. H. (1980). Factors influencing the learning of classical mechanics. *American Journal of Physics, 48*(12), 1074–1079. (heavier-falls-faster)
- Trowbridge, D. E., & McDermott, L. C. (1980). Investigation of student understanding of the concept of velocity in one dimension. *American Journal of Physics, 48*(12), 1020–1028. (zero-velocity)
- Trowbridge, D. E., & McDermott, L. C. (1981). Investigation of student understanding of the concept of acceleration in one dimension. *American Journal of Physics, 49*(3), 242–253. (zero-velocity)
- Maloney, D. P. (1984). Rule-governed approaches to physics: Newton's third law. *Physics Education, 19*(1), 37–42. (bigger-pushes)
- Brown, D. E. (1989). Students' concept of force: The importance of understanding Newton's third law. *Physics Education, 24*(6), 353–358. (bigger-pushes)
- Minstrell, J. (1982). Explaining the "at rest" condition of an object. *The Physics Teacher, 20*(1), 10–14. (passive-surfaces)
- Camp, C. W., & Clement, J. J. (1994). *Preconceptions in Mechanics: Lessons Dealing with Students' Conceptual Difficulties.* Kendall/Hunt. (passive-surfaces bridge)

URLs are given only where the DOI is known with certainty.

## Review log (reviewer-physics)

Physics and wording fixes:
- `box-letgo`: the correct reason said "forces act only while things touch", which is false (gravity acts at a distance). It now says "your push ended when you let go; only the floor still rubs on it".
- `car-door`: an expert could defend "an outward force" in the car's rotating frame. The stem now fixes the frame ("as seen by someone standing at the roadside") and says to ignore seat friction. The weak "gravity pulls her sideways" distractor became the most common student model, "the door pushes left, *balanced by* an outward force" (CF). The explanation notes that the centrifugal term is frame bookkeeping.
- `truck-car`: the option "the car pushes harder, since it was going faster" relied on a speed the stem never gave. The stem now says "heavy, slow-moving truck … small, fast-moving car", which also sets mass against speed.
- `toss-strobe`: strip 1's top dots overlapped and looked like the zero-velocity "pause" option. The figure was redrawn (see Figures) and the stem was reworded to match.
- `highway`: added "on a straight highway". Without it, the steady car could be turning, and so accelerating.
- `spin-dryer`: the curved-memory option ("the water keeps circling after it leaves") did not answer "why does the water leave?". It was replaced. The explanation now says how the clothes hold their water (by clinging).
- `plane-drop`: "directly below where it was dropped" mixed the ground and plane frames, and it is the straight-down belief (McCloskey, Washburn & Felch 1983), not impetus. It is now untagged and reworded. The impetus option is now "somewhat behind, as its forward motion dies away".
- `space-probe`: the Voyager claim now says only what is true (still coasting, no engine).
- `earth-pull`: the explanation no longer assumes you are standing on a floor.
- ZV explanation: everyday "accelerating" means "speeding up", not "going fast". Tagline reworded so it does not say most people "get it wrong" (tone rule). `imp-keeps` now says "net force".

Assessment-design fixes:
- `rolling-ball` is now a pure false-positive trap, as briefed. The answer tier has no impetus option, so "friction" combined with "friction uses up the stored push" is the 6–9× evidence case in ENGINE.md. A passive-surfaces answer and reason ("the carpet just holds it up") replace the duplicate impetus answers.
- `swing-top` is now a pure zero-velocity trap: "zero" is the right answer, and "so she isn't accelerating" is the root.
- Tags: `toss-strobe` strip 2 is now tagged force-velocity (its paired reason argues exactly that). `golf-top`'s ZV reason now states the vertical "stopped rising" logic.
- Option cues: `track-exit`'s correct option was the only one naming a direction; `plane-drop`'s correct option was a third the length of the others. 0 uniquely-longest correct options in either tier.

Citations: CF sources now lead with Gardner (1984), *Research in Science Education* 14, 136–145. FCI's own text says it has no item designed for CF, and McCloskey (1983) is about curvilinear impetus. Spot-checked against publisher and index records: Kaiser, McCloskey & Proffitt 1986; Maloney 1984; Brown 1989; Viennot 1979 (journal then called *European Journal of Science Education*); Champagne, Klopfer & Anderson 1980; Minstrell 1982; FCI Table II codes. No DOIs were added.

Regex fixes: the `flags()` hardening above, plus 14 harness failures and 5 fresh-set misses fixed. For example: impetus now catches "the force u gave it wears off", "without a push it will slow down" (but not when friction is named), "the force is still in it", and "the engine is no longer pushing it". Force-velocity no longer fires on "it's moving left but slowing, so the net force must point right". Passive-surfaces no longer fires on "the only force on the book *while it falls* is gravity" or "a table cannot *pull*". Bigger-pushes no longer fires on "its gravity pulls harder". Negated key-idea statements ("they don't land at the same time", "it doesn't go in a straight line") no longer earn teach-back credit.

## Known limitations

- Prevalences are the spine values. They are informed by the literature (for example, impetus and third-law errors are among the most frequent FCI errors before instruction) but are not fitted to data.
- The flag patterns cover common student phrasings in English. Unusual phrasings fall back to option similarity, or to the LLM when it is configured.
- Item difficulty and discrimination have not been piloted with real students.
- Statements that are true on Earth but impetus-flavoured in frictionless contexts ("there has to be a force pushing it or it would stop") are deliberately not flagged. The matchers have no item context, and the claim is correct for a crate on a rough floor.
- The Repair check (`checks.ts`, not owned here) still ignores in-match negation for any future pattern that bypasses `flags()`. Fixing it at the source would help the math and biology domains too.
