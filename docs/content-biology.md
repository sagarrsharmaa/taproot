# Biology content: Evolution by Natural Selection

Source file: `src/content/biology.ts` (`export const biology: Domain`). It is hand-authored and imports only types from `./schema`. All spine ids are kept unchanged: 11 concept ids with their prerequisites, 7 misconception ids, and every `labId`. `bio.mc.fittest-strongest` has no lab, as in the spine.

| | Count |
|---|---|
| Concepts | 11 |
| Misconceptions | 7 |
| Probe items | 29 |
| Transfer-only items | 8 |
| Inline SVG figures | 8 (822–1,973 characters each) |
| Domain references | 6 |

## Design notes

### What an item measures

- **One misconception per wrong option.** Each wrong option shows a single, recognisable misconception or is an untagged plausible error. The engine pulls guessers 1.5× toward tagged options, so a tier almost never has two options tagged with the same misconception. One answer tier (`deer-fitness`) still has such a duplicate (see Known limitations).
- **False-positive traps.** In many items the correct *answer* can be reached with a misconception *reason*. A typical case is "The beetle population has become more resistant" (correct) paired with "The spray made the beetles mutate so they could survive it" (`mutation-on-demand`). When a misconception is tagged only on the reason tier, the engine treats it as strong evidence of a false positive. Items built this way are marked `*` in the map below. Every misconception has at least one such item.
- **Distractors come from research.** Wrong options paraphrase the explanations reported by the research below: Bishop & Anderson, Brumby, the CINS, Nehm & Reilly and Shtulman. Untagged distractors cover other plausible errors, such as "Sam's body has become resistant", "the insecticide lost its strength" and "fitness depends only on how long each one lives". This means that rejecting every tagged option does not reveal the key.
- **Classic evidence as items.** Key experiments become items:
  - Weismann's tail-cutting (1889)
  - Lederberg replica plating (1952)
  - the Luria–Delbrück fluctuation test (1943)
  - Darwin's elephant calculation
  - the Grants' Daphne Major finches
  - peppered moths
  - Anolis lizards after the 2017 hurricanes
  - rock pocket mice
  - the Ram Mountain bighorn sheep
- **Transfer items** (`transferOnly`) use new organisms in new contexts:
  - Kauai silent crickets
  - polluted-harbour killifish
  - cavefish
  - herbicide-resistant weeds
  - freshwater sticklebacks
  - trophy-hunted bighorns
  - a moth fitness calculation
  - whales and hippos

  This lets the post-check test transfer, not recall.

### Option balance

The UI shuffles options with `seededShuffle`. The source order is balanced anyway, because prompts and exports may list answers in source order.

| | Answer tier | Reason tier |
|---|---|---|
| Correct option at position 1 / 2 / 3 / 4 | 9 / 9 / 9 / 10 | 10 / 10 / 9 / 8 |
| Correct option uniquely longest | 7 of 37 | 7 of 37 |
| Correct option uniquely shortest | 8 of 37 | 7 of 37 |
| Options with absolute words (*always, only, all, never, just…*): correct vs wrong | 16% vs 8% | 11% vs 13% |

Two rounds of rebalancing were done. The author first removed a length bias (the correct reason had been the longest option in 24 of 37 items). Review then found the opposite cue: the correct option was *never* the longest (0 of 37 in both tiers), so "never pick the longest" was a reliable trick. Absolute words were also a cue, in 27–35% of wrong options but only 8–14% of correct ones. Review rewrote about 60 option texts to remove both cues. It also cut "hedge" words from correct options where precision allowed, but kept *tended to* where the science is probabilistic.

### Representations and figures

Probe items mix four representations:

| Representation | Probe items |
|---|---|
| Real-world | 13 |
| Visual | 7 |
| Verbal | 5 |
| Numeric | 4 |

There are 8 SVG figures:

| Figure | Item |
|---|---|
| Finch beak-depth bar graph, before the drought | `finch-beaks` |
| Replica-plating diagram | `replica-plating` |
| Fluctuation-test bar chart (10 cultures) | `fluctuation-test` |
| Deer lifetime table | `deer-fitness` |
| Dark-mice-over-generations stacked bar graph | `mice-generations` |
| Compounding 1% → near-100% model curve | `compounding-edge` |
| Hominid tree | `human-chimp-tree` |
| Vertebrate tree whose tip order invites a read-across error | `tree-reading` |

All figures:

- use only the shared palette colours, with no scripts, external references or `<foreignObject>`;
- use `viewBox` with `role="img"` and a descriptive `aria-label`;
- use 12–14 px text;
- stay legible at 328 px wide and under the 260 px max-height set by `.figure`;
- carry the full data in the `aria-label`, so a screen-reader user never depends on the image alone.

### Misconception text

- **Explanations** first say why the idea is reasonable ("This is a sensible guess…") before correcting it.
- **Bridges** follow Clement's anchoring idea. Each starts from an intuition students already trust and maps it onto the target idea:

  | Misconception | Bridge anchor |
  |---|---|
  | `need-driven` | a sieve that sorts pebbles but never shapes them |
  | `individuals-evolve` | a jar of jelly beans whose mix changes while no bean changes colour |
  | `acquired-inherited` | a recipe card vs a cake you took a bite out of |
  | `mutation-on-demand` | a box of pre-cut keys and a new lock |
  | `all-random` | a slightly loaded die |
  | `fittest-strongest` | a grandchildren contest |
  | `progress-ladder` | cousins on a family tree |

- **Sprout questions** (3–5 per misconception) are written in the voice of a novice who holds the misconception and pushes back honestly.

### Regex design

Key ideas use 2–4 patterns each. Flags use 4–6 patterns each. Matching goes through `src/ai/text.ts`, which ignores negated text and text attributed to someone else. Review rewrote every misconception's `flagPatterns` and tightened two key-idea patterns. The first version had been tuned to its author's own sentences. A fresh adversarial corpus (below) showed **33 false alarms on correct explanations and 14 missed misconceptions**. Examples of false alarms:

| Correct sentence | Wrongly flagged as |
|---|---|
| "Mutations happen because of copying errors when DNA is copied." | `mutation-on-demand` |
| "A single bacterium mutated by chance before the drug was ever used…" | `individuals-evolve` |
| "Stretching doesn't make necks longer; giraffes born with longer necks just survived better." | `acquired-inherited` |
| "Fish with inherited tolerance survived and passed it on to their young." (the key of `t-killifish`) | `acquired-inherited` |
| "Genes for muscle size can be passed on, but muscles you build in the gym can't." | `acquired-inherited` |
| "Mutations happen by chance but which moths survive depends on their colour." | `all-random` |
| "Survival is partly luck, but helpful traits tilt the odds." | `all-random` |
| "The strongest deer won the most fights but left few fawns." | `fittest-strongest` |
| "Biological fitness has nothing to do with exercise." | `fittest-strongest` |
| "There is no goal of evolution; lineages just branch." | `progress-ladder` |
| "The dark moths survived because birds had to search harder to see them." | `need-driven` |

The rules the patterns follow now:

- **The pattern itself must not cross a negation.** The engine only checks a negation inside a match when the pattern source contains no negation word of its own (`SRC_NEGATION` in `text.ts`). So any pattern that contains *not/never/no* (in a lookbehind, say) must make its gaps refuse those words. Gaps are written as `( (?!(not|never)\b)\w+){0,3}`. Long-range gaps use a tempered token, `(?:(?!\b(not|never|don't|…|but|yet|still)\b)[^.;!?]){0,80}?`, which stops at sentence ends, negations and contrast words.
- **Agents and causes are named.** `mutation-on-demand` fires only when the cause is the drug, spray, virus, attack or "need". Mutations "because of copying errors" pass. Mutagens are allowed (UV and pollution *can* cause mutations) unless the text claims they cause *the exact, needed or resistance* mutations.
- **Acquired-change words are specific.** `acquired-inherited` fires on *stretched necks, built-up muscles, scars, cut tails, built-up tolerance, hard work*. It does not fire on *muscle size, strength* or *tolerance genes*, and it skips anything preceded by "genes for".
- **Predators may need things.** "Because the birds needed food…" is not teleology about the evolving population.
- **Mutation is not individual evolution.** "One beetle mutated" is correct biology, so mutation verbs were removed from the `individuals-evolve` flags.
- **Nuance is allowed.** "Partly luck", "the strongest deer won fights" and "there is no goal of evolution" are not flagged.
- **Typo and slang tolerance is kept.** Patterns still accept forms such as `becuase`/`bc`/`cuz`, `streched`, `babys`, `wasnt`/`isnt`, and spelled-out or contracted forms such as "do not"/"don't".
- **Key ideas need a mechanism.** "Over many generations" alone no longer earns `individuals-evolve.k2`, and "became more common" alone no longer earns `need-driven.k3`. The learner has to say *what* changed (the population's mix) or *why* (survival and reproduction).

## Misconception → items map

`*` marks a false-positive trap: the misconception is tagged on the reason tier only, so the correct answer plus that reason is a false positive.

| Misconception (prevalence, lab) | Probe items | Transfer items |
|---|---|---|
| `bio.mc.need-driven` (0.6, `lab.bio.beetles`) | 20 | 8 |
| `bio.mc.individuals-evolve` (0.5, `lab.bio.beetles`) | 14 | 4 |
| `bio.mc.acquired-inherited` (0.45, `lab.bio.giraffes`) | 9 | 4 |
| `bio.mc.mutation-on-demand` (0.55, `lab.bio.antibiotic`) | 9 | 3 |
| `bio.mc.all-random` (0.4, `lab.bio.chance-vs-selection`) | 14 | 3 |
| `bio.mc.fittest-strongest` (0.5, no lab) | 5 | 2 |
| `bio.mc.progress-ladder` (0.5, `lab.bio.tree-of-life`) | 5 | 1 |

Item ids drop the `bio.q.` prefix.

**`bio.mc.need-driven`**

- Probe: snail-shells, finch-beaks, weismann-mice, weightlifter\*, frog-eggs\*, darwin-elephants, elephant-seals\*, giraffe-necks, peppered-moths, hurricane-lizards, beetle-math\*, pocket-mice\*, mice-generations, insecticide\*, compounding-edge, eye-steps, canyon-squirrels, island-lizards, human-chimp-tree, most-evolved\*
- Transfer: all 8

**`bio.mc.individuals-evolve`**

- Probe: snail-shells, replica-plating, fluctuation-test, giraffe-necks, peppered-moths, hurricane-lizards, beetle-math\*, pocket-mice, mice-generations, insecticide, compounding-edge, island-lizards\*, antibiotic-return\*, resistance-counts
- Transfer: t-silent-crickets, t-killifish, t-cavefish, t-weedkiller

**`bio.mc.acquired-inherited`**

- Probe: finch-beaks, weismann-mice, weightlifter, elephant-seals\*, giraffe-necks, peppered-moths, pocket-mice, insecticide\*, canyon-squirrels
- Transfer: t-silent-crickets\*, t-cavefish, t-sticklebacks, t-bighorn\*

**`bio.mc.mutation-on-demand`**

- Probe: mutation-origin, replica-plating, uv-mutagen, fluctuation-test, pocket-mice, mice-generations, insecticide\*, antibiotic-return\*, resistance-counts
- Transfer: t-silent-crickets, t-killifish, t-weedkiller

**`bio.mc.all-random`**

- Probe: mutation-origin\*, replica-plating, uv-mutagen, fluctuation-test, darwin-elephants, deer-fitness\*, peppered-moths\*, hurricane-lizards, beetle-math, mice-generations\*, compounding-edge, eye-steps, most-evolved\*, resistance-counts
- Transfer: t-killifish\*, t-weedkiller\*, t-sticklebacks

**`bio.mc.fittest-strongest`**

- Probe: frog-eggs\*, darwin-elephants, deer-fitness, elephant-seals\*, mule-fitness
- Transfer: t-bighorn, t-moth-fitness

**`bio.mc.progress-ladder`**

- Probe: canyon-squirrels, island-lizards, human-chimp-tree, tree-reading\*, most-evolved
- Transfer: t-whale-hippo

`need-driven` appears most often by design. It is the most common explanation in every study listed here (prevalence 0.6), and it competes with almost every other idea.

### Concept coverage (primary `conceptId` of probe items)

| Concept | Items |
|---|---|
| `bio.traits` | snail-shells, finch-beaks |
| `bio.inheritance` | weismann-mice, weightlifter |
| `bio.mutation` | mutation-origin, replica-plating, uv-mutagen, fluctuation-test |
| `bio.overproduction` | frog-eggs, darwin-elephants |
| `bio.fitness` | deer-fitness, elephant-seals, mule-fitness |
| `bio.selection` | giraffe-necks, peppered-moths, hurricane-lizards, beetle-math |
| `bio.population-change` | pocket-mice, mice-generations, insecticide |
| `bio.deep-time` | compounding-edge, eye-steps |
| `bio.speciation` | canyon-squirrels, island-lizards |
| `bio.common-ancestry` | human-chimp-tree, tree-reading, most-evolved |
| `bio.resistance` | antibiotic-return, resistance-counts |

Transfer items have these primary concepts:

| Concept | Transfer items |
|---|---|
| selection | silent-crickets, sticklebacks |
| population-change | killifish |
| inheritance | cavefish |
| resistance | weedkiller |
| fitness | bighorn, moth-fitness |
| common-ancestry | whale-hippo |

## Verification (2026-12-09, after review)

- `npm run validate:content -- biology` reports 0 errors and 0 warnings.
- `npx tsc -b --noEmit` reports 0 errors.
- `npx vitest run`: 276 of 277 tests pass. The one failure is a timing budget in `src/engine/perf.test.ts`: the physics fixture took 61 ms against a 60 ms limit while other agents were loading the machine. It is not caused by this content.
- **Adversarial regex harness.** This is the review's own corpus (`/private/tmp/claude-501/s/026902765717/scratchpad/rb-bio/adv-regex.ts`), and it runs through the engine's `analyzeTeachBack`. It checks:
  - 112 correct or neutral sentences, including 21 negated ones. None may be flagged by any misconception.
  - 72 misconception sentences. Each must be flagged by the misconception it voices.

  Results:
  - 0 failures.
  - No correct answer or reason option is flagged.
  - Each `studentVoice` is flagged.
  - No key-idea statement is flagged by any misconception.
  - The offline reason classifier (`classifyReasonOffline`) recovers 93 of 93 tagged reason options and never tags a correct reason.
- **The author's harness** (68 misconception sentences, 66 correct sentences, 114 key-idea sentences) still passes with the new patterns. The one exception is a deliberate change: "over time dark moths became more common" no longer earns the reproduction key idea.
- **Key-idea credit.** 16 full teach-back cases pass. A complete correct explanation earns every key idea, and a misconception statement earns none (or only an idea from a part that does not overlap the flag).
- **Regex cost.** All 110 patterns together take about 23 ms on a 4 KB adversarial text, and the worst single pattern takes about 1 ms.
- **Diagnostic recovery.** 60 simulated students per misconception, 12 adaptive items each. Results are unchanged from before review, within noise:

  | Measure | Before review | After review |
  |---|---|---|
  | Recall of the true misconception | 405 of 420 | 402 of 420 |
  | Mean P(true misconception) | 0.89–1.00 | 0.89–1.00 |
  | False alarms (any other misconception at P ≥ 0.5) | 134 | 142 |

- **Figures.** All 8 were screenshotted at 600 px and 328 px. The mouse-generations axis was relabelled, a leader line now joins the common-ancestor label to its node, and the compounding curve was redrawn with 21 points instead of 11 (the values were recomputed: 50% at about 462 generations and 99% at about 924).

## Review log (reviewer-biology)

**Science and accuracy fixes**

- **`peppered-moths`.** Peppered moths rest on branches as well as trunks (Cook et al. 2012 found about a third on trunks), so the stem now says "the trees where the moths rest by day". The explanation now dates the *carbonaria* mutation (a transposable-element insertion in *cortex*, about 1819; van't Hof et al. 2016) and says soot did not cause it. It no longer claims the mutation was "present before the soot".
- **`need-driven` explanation and key idea k1.** These now say the dark form *arose by chance and was rare*, and that variation is present "before selection favoured it", instead of "before the environment changed".
- **`acquired-inherited` explanation.** Lamarck did not originate the idea, which was common before him (Kampourakis & Zogza 2007). He "built it into his 1809 theory". Darwin is now described as thinking acquired traits might *sometimes* be passed on. In `weismann-mice`, "Lamarck's reasoning" was removed for the same reason.
- **`hurricane-lizards`.** The islands are now named (Turks and Caicos). The follow-up claim is stated as published (Donihue et al. 2020): lizards hatched after the storms matched the survivors' toe pads, which is "a sign" the shift was inherited, not proof.
- **`fluctuation-test`.**
  - The key now says the mutations arose *before the virus*.
  - The reason now says plate counts "would be similar", not that "all plates would match", because induced mutation predicts Poisson scatter, not identical counts.
  - The stem says each culture started from "a small number of cells".
- **`compounding-edge`.** The key said "common in about 900 generations", but the variant is already common (50%) by about 460. It now says "almost all within 1,000 generations". The explanation no longer says the carriers' "odds grow by 1%".
- **`most-evolved`.** "E. coli, because it has gone through the most generations" was removed, because an expert could defend it. The new distractors are "bacteria were the first kind of life" (the explanation now answers it) and "near-perfect hunter".
- **`snail-shells`.** The key claimed the biologist would *see* young snails resembling their parents by lining up shells. It now describes only what she can see.
- **`whyItMatters`.** A Bishop & Anderson (1990) claim about the number of prior courses could not be verified from available abstracts. It was replaced with their verified finding: need-driven change, gradual change in all members of a population.

**Assessment-design fixes**

- **Duplicate tags.** These were removed from `weismann-mice` (a new untagged "a mix of short and normal tails" option) and `t-whale-hippo` (the second ladder option became a need-driven option). Only `deer-fitness` still has two options with the same tag.
- **Misplaced tag.** In `hurricane-lizards`, reason b claimed inheritance in a stem about the survivors' own toe pads. It is now an individual-change reason, and its tag changed from `acquired-inherited` to `individuals-evolve`.
- **`pocket-mice` option d.** "Nothing yet: only a mutation caused by the dark rock…" contradicted the stem. It now matches the parallel options: "Their DNA: the dark rock caused new dark-fur mutations in each mouse."
- **Reading level.** "Gene flow" became "interbreeding".
- **The `all-random` bridge.** This now uses a slightly loaded die instead of a casino. That is more school-appropriate and matches the "🎲 New dice" control in `lab.bio.chance-vs-selection`.

## Sources

The DOIs below resolve to the cited article. Works without a DOI are listed by full citation.

1. Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the Conceptual Inventory of Natural Selection. *Journal of Research in Science Teaching, 39*(10), 952–978. https://doi.org/10.1002/tea.10053
2. Baum, D. A., Smith, S. D., & Donovan, S. S. (2005). The tree-thinking challenge. *Science, 310*(5750), 979–980. https://doi.org/10.1126/science.1117727
3. Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. *Journal of Research in Science Teaching, 27*(5), 415–427. https://doi.org/10.1002/tea.3660270503
4. Brumby, M. N. (1984). Misconceptions about the concept of natural selection by medical biology students. *Science Education, 68*(4), 493–503.
5. Catley, K. M., & Novick, L. R. (2008). Seeing the wood for the trees: An analysis of evolutionary diagrams in biology textbooks. *BioScience, 58*(10), 976–987. https://doi.org/10.1641/B581011
6. Garvin-Doxas, K., & Klymkowsky, M. W. (2008). Understanding randomness and its impact on student learning: Lessons learned from building the Biology Concept Inventory (BCI). *CBE—Life Sciences Education, 7*(2), 227–233. https://doi.org/10.1187/cbe.07-08-0063
7. Gregory, T. R. (2008). Understanding evolutionary trees. *Evolution: Education and Outreach, 1*, 121–137. https://doi.org/10.1007/s12052-008-0035-x
8. Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. *Evolution: Education and Outreach, 2*(2), 156–175. https://doi.org/10.1007/s12052-009-0128-1
9. Kampourakis, K., & Zogza, V. (2007). Students' preconceptions about evolution: How accurate is the characterization as "Lamarckian"…? *Science & Education, 16*(3–5), 393–422.
10. Kampourakis, K., & Zogza, V. (2008). Students' intuitive explanations of the causes of homologies and adaptations. *Science & Education, 17*(1), 27–47.
11. Keeley, P., & Tugel, J. (2009). *Uncovering Student Ideas in Science, Vol. 4: 25 New Formative Assessment Probes* (probe "Is It 'Fitter'?"). NSTA Press.
12. Kelemen, D. (1999). Why are rocks pointy? Children's preference for teleological explanations of the natural world. *Developmental Psychology, 35*(6), 1440–1452.
13. Lederberg, J., & Lederberg, E. M. (1952). Replica plating and indirect selection of bacterial mutants. *Journal of Bacteriology, 63*(3), 399–406. https://doi.org/10.1128/jb.63.3.399-406.1952
14. Luria, S. E., & Delbrück, M. (1943). Mutations of bacteria from virus sensitivity to virus resistance. *Genetics, 28*(6), 491–511. https://doi.org/10.1093/genetics/28.6.491
15. Mead, L. S., & Scott, E. C. (2010). Problem concepts in evolution part II: Cause and chance. *Evolution: Education and Outreach, 3*(2), 261–264. https://doi.org/10.1007/s12052-010-0231-3
16. Nehm, R. H., & Reilly, L. (2007). Biology majors' knowledge and misconceptions of natural selection. *BioScience, 57*(3), 263–272. https://doi.org/10.1641/B570311
17. Shtulman, A. (2006). Qualitative differences between naïve and scientific theories of evolution. *Cognitive Psychology, 52*(2), 170–194. https://doi.org/10.1016/j.cogpsych.2005.10.001
18. Weismann, A. (1889). *Essays upon Heredity and Kindred Biological Problems*, "The supposed transmission of mutilations". Clarendon Press.

The item contexts draw on well-documented field studies: the Grants (Daphne Major finches), Cook et al. 2012 (peppered-moth predation, *Biology Letters* 8, 609–612), van't Hof et al. 2016 (the *carbonaria* mutation, *Nature* 534, 102–105), Donihue et al. 2018 and 2020 (hurricane Anolis lizards), Nachman et al. 2003 (rock pocket mice), Zuk et al. 2006 (Kauai crickets), Reid et al. 2016 (killifish), Coltman et al. 2003 (Ram Mountain bighorns) and Colosimo et al. 2005 (stickleback *Eda* gene). The stems simplify these studies for 12–16-year-olds. Numbers are rounded, and the studies are not cited as item-level sources.

## Known limitations

- **Illustrative figure data.** These figures are illustrative and not reproductions of any study:
  - the fluctuation-test bars show the pattern Luria and Delbrück reported, not their actual counts;
  - the deer lifetime table is invented;
  - the dark-mice-over-generations curve is invented;
  - the finch bar graph is schematic.
- **Precision in simulation is about 0.75.** Students who guess drift toward the common `need-driven` options, which raises false alarms for that misconception. Adaptive item selection and the transfer post-check reduce this, but do not remove it.
- **One duplicate tag.** In `deer-fitness`, "won the most fights" and "heaviest and most muscular" are both honest forms of `fittest-strongest`, so both answer options carry that tag. This slightly over-weights it for guessers.
- **The regex corpus is finite.** Free text is open-ended. Both harnesses together cover about 320 sentences, and unusual phrasings can still slip through. When a Claude key is configured, the classifier (`src/ai/`) handles those.
- **English only.** Typo tolerance covers common misspellings, but not other languages or heavy text-speak. Free text that matches no pattern falls back to lexical similarity in `classifyReasonOffline`.
