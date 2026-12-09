# Math content: Fractions → Algebra

Owner: content-math · File: `src/content/math.ts` (does not import `stub.ts`)

## Design notes

**Framing.** Most of the nine misconceptions in this domain come from the same source: *whole-number bias* (Ni & Zhou 2005). Students carry rules that are always true for whole numbers into fractions, decimals and algebra, where those rules stop working. Examples: "bigger number = bigger", "multiplying makes bigger", "more digits = more", and "= means write the answer". Each misconception's `explanation` is written in three parts:
1. It names where the idea comes from, respectfully.
2. A "But …" sentence states the fact that breaks it.
3. It ends with a concrete worked fact.

Offline Sprout's `breakSentences()` uses parts 2 and 3. Each `bridge` follows Clement's anchoring method: it starts from an intuition the learner already trusts (a pizza, a balance scale, a ruler, a "count the buses" test) and builds up to the target idea.

**Spine fidelity.** All 13 concept ids, their prerequisites and grade bands, the 9 misconception ids, their prevalences and the 6 `labId`s are unchanged from the spine. `variable-as-label` and `conjoin` have no lab.

**Items.** There are 30 probe items and 10 transfer items. Every item has 3–4 answers and 3–4 reasons, exactly one correct per tier, and option ids `a`–`d`. The answer and reason tiers do different jobs:
- *Answer tier:* distractors use the words students actually produce, taken from the cited studies (NAEP's 12/13 + 7/8 estimate, Clement's students-and-professors task, Knuth's same-solution task, Hart's Mr Short / Mr Tall).
- *Reason tier:* this tier tells misconceptions apart. On decimal items, each wrong reason points to a single source, either longer-is-larger or shorter-is-larger, and never both. On algebra items, it separates variable-as-label from conjoin.
- *False-positive traps (FP):* the misconception is tagged only on a reason, in an item whose right answer that misconception also reaches. Examples: 3/4 on the number line, 48 ÷ 4, 0.45 vs 0.4 (longer-is-larger happens to work), 2a + 3b ("you can't add apples and bananas"), and the square photo. A learner who answers correctly but gives the misconception's reason counts as strong evidence (ENGINE.md). Two items, `two-thirds-two-fifths` and `three-quarters-two-thirds`, also carry the untagged rote rule "bigger bottom number = smaller fraction": it is right for 2/3 vs 2/5 and wrong for 3/4 vs 2/3, so the pair separates rule-followers from learners who reason about piece size.

**Balance checks.** Correct-answer positions are {a:12, b:11, c:11, d:6}. The correct answer is the uniquely longest option in 2 of 40 items (by one character), and the correct reason is the uniquely longest in 0 of 40. The UI shuffles options anyway.

**Representations (probe).** Numeric 11, real-world 7, visual 6, verbal 6.

**Figures.** There are six inline SVGs, each ≤2 KB. They use the palette colors `#2f5d3a`, `#d9822b` and `#c84b31`, plus neutrals. Each one has `role="img"` and an `aria-label` that fully describes it. Text uses the app font, and every figure was checked at desktop width and at 360 px.

| Item | Figure |
|---|---|
| `number-line-three-quarters` | Number line from 0 to 2, points at 0.75 and 1.5 |
| `two-pizzas` | Half of a small pizza vs a third of a large one |
| `shade-twelfths` | 12-part bar |
| `number-line-times-two-thirds` | Number line from 0 to 10 with candidate products |
| `grids-point-3-vs-point-25` | Two 10×10 grids: 0.3 vs 0.25 |
| `mr-short-mr-tall` | Buttons and paper clips height chart |

**Regex conventions.**
- Patterns are written with `String.raw`.
- Negations inside a pattern are written as `n'?t` or `not`, so `SRC_NEGATION` in `src/ai/text.ts` treats them as part of the idea.
- Flag patterns use tempered tokens `(?:(?!\b(not|never|no|but)\b|n't\b).){0,30}` and negative lookaheads, so they don't fire on correct explanations. For example, "more digits" doesn't fire when followed by "precise", and "1.5 times" doesn't backtrack into a false match.
- **Backreference anchoring.** Where a true statement is only a misconception in one direction, the pattern checks the numbers. "1/8 is bigger because **8** is bigger" fires (the because-clause names that fraction's denominator, `\d+/(\d+) … because \1`), but "2/5 > 1/5 because 2 > 1" and "4/8 > 3/8 since 4 > 3" don't. "Went up by 2, so add **2**" fires (`\3` repeats), but "went up by 2, so up by 3" doesn't. "25 is more than 3" fires only when a decimal is in the text and the first number has more digits; "45 > 40" and "30 > 25" (correct hundredths talk) never fire.
- Variable-length lookbehinds (`(?<!\d[./]\d.*)`, `(?<!\b(if|when|not)\b.{0,10})`) keep the bigger-denominator flags off decimal talk and keep "if you add across you get 2/9" or "if you write 6S = P you get 6 × 60 = 10" from counting as the misconception.
- Key-idea statements never end in a quote character, because `inline()` strips it.

## Misconception → items map

Tag key: A = answer tagged, R = reason tagged, FP = reason-only trap, (T) = transfer-only item.

| Misconception | Probe items | Transfer |
|---|---|---|
| bigger-denominator | number-line-three-quarters [R FP], two-pizzas [R FP], two-thirds-two-fifths [AR], three-quarters-two-thirds [R FP], half-plus-third-vs-one [AR] | t-sugar [AR] |
| add-across | estimate-sum [AR], third-plus-sixth [AR], half-plus-third-vs-one [R FP], half-plus-third-of-x [AR] | t-walk [AR] |
| longer-decimal-larger | equal-to-point-five [AR], grids-point-3-vs-point-25 [AR], juice-bottles [R FP], order-decimals [AR] | t-parcels [AR], t-milk [R FP] |
| shorter-decimal-larger | equal-to-point-five [AR], grids-point-3-vs-point-25 [R FP], juice-bottles [AR], order-decimals [R FP] | t-milk [AR], t-parcels [R FP] |
| mult-makes-bigger | divide-48-by-4 [R FP], times-point-75 [AR], cheese-price [AR], number-line-times-two-thirds [AR] | t-times-or-divide [AR] |
| additive-proportion | times-as-many-stickers [AR], equal-to-two-thirds [AR], shade-twelfths [AR], mr-short-mr-tall [AR], square-photo [R FP] | t-pancakes [AR] |
| equals-do-something | equals-box [AR], run-on-equals [AR], missing-addend-meaning [AR], same-solution [AR] | t-box-left [AR] |
| variable-as-label | students-professors [AR], pens-notebooks [AR], simplify-2a-3b [R FP: "can't add apples and bananas"], combine-3x-4x [R FP] | t-cats-dogs [AR, plus a word-order reason that reaches the right answer], t-sheep-farmers [AR], t-4x-plus-3 [R] |
| conjoin | pens-notebooks [AR], simplify-2a-3b [AR], combine-3x-4x [R FP], solve-2x-plus-3 [AR] | t-4x-plus-3 [AR] |

Items `two-thirds-two-fifths` and `three-quarters-two-thirds` also have the untagged rote-rule reason described above.

Every concept is the primary `conceptId` of 2–3 probe items.

## Verification (2026-12-09)

**Command checks**

| Check | Result |
|---|---|
| `npm run validate:content -- math` | 0 errors, 0 warnings |
| `npx tsc -b --noEmit` | 0 errors |
| `npx vitest run` | 277 of 277 passed, including the real-content math engine test. |

**Throwaway scripts (scratchpad, not in the repo)**
- *Regex harness (author).* It ran about 6 positive and 5 negative sentences per key idea, and 10–15 positive and 8–12 negative sentences per flag set. It reported 0 failures, but the wider adversarial harness in the review below found 75, so the flag patterns were rewritten. After the review, `validate:content`, `tsc` and all 277 vitest tests (including the real-content math engine test) still pass.
- *Offline classifier.* It recovered 57 of 57 typed tagged-reason texts, plus 12 paraphrases.
- *Planted-misconception simulation.* It recovered 162 of 180 planted misconceptions (90%), using about 11–12 items each. It falsely flagged 0 of 20 full-mastery learners.
- *Offline Sprout teach-back.* All 9 misconceptions reach "understood", and the relapse case is detected.
- *Real-app check (Playwright).* The full probe-to-report flow found both planted roots (equals 95%, longer-decimal 99%) in 7 items, with zero console errors.

## Adversarial review (reviewer-math, 2026-12-09)

Every stem, key, explanation, figure, tag and citation was re-checked; the figures were rendered with Playwright at 640 px and 360 px.

| Area | Fixes |
|---|---|
| Correctness and precision | `whyItMatters`: "Most" → "Much"; the '=' idea is now attributed to Knuth et al. 2006, not Ni & Zhou; the Siegler et al. 2012 controls are stated exactly. Equivalent-fractions summary: "(non-zero)", and "adding the same number usually changes it" (2/2 → 5/5 doesn't). Scaling summary: holds for *positive* numbers. add-across: removed "the denominator isn't a count", which contradicted the bigger-denominator key idea. shorter-decimal: "extra places make it more precise" → "extra digits only add smaller pieces". |
| Ambiguity | `t-4x-plus-3` asked "Is 4x + 3 equal to 7x?", where an algebra teacher would answer "No" (they are not equivalent), but the key was "only when x = 1". It now asks "For which values of x…". `equal-to-point-five` "Neither: 0.50 is larger…" options are now parallel statements. `pens-notebooks`: split the mixed "5 items, which is 5pn" distractor and replaced a near-duplicate label distractor. `square-photo`: the correct reason now states the × 5/3 relation. `cheese-price`: 0.4 kg is not "a bit less than a kilogram". |
| Tags and traps | `simplify-2a-3b`: the variable-as-label reason ("a means apples… 5 pieces of fruit") led to a *wrong* answer, so it was not a trap. It is now the classic fruit-salad false positive ("you can't add apples and bananas"), which reaches the right answer for the wrong reason. `order-decimals`: the shorter-is-larger reason now states its inference. |
| Citations | `same-solution`: the 2m + 15 = 31 task is from Knuth et al. 2005 (*ZDM*), not 2006 (checked against the 2006 PDF, p. 309); 2005 was added as a source. Stacey & Steinle 1998 pages corrected to 49–70. `estimate-sum` now cites Carpenter et al. 1981 for the NAEP result. All other references were checked; no DOI was added unless it was certain. |
| Regexes | An adversarial harness of about 260 sentences found **75 failures** in the original flags. For example, "2/5 > 1/5 because 2 > 1", "Dividing 48 into 4 groups makes it smaller", "the first number after the decimal point is bigger in 0.5" and "4x + 3 = 7x only when x = 1" were all flagged as misconceptions, and 27 of 57 tagged reasons could not be detected in free text. All 9 flag sets were rewritten: **0 failures**, **57/57** tagged reasons detected, 0 false alarms on about 140 correct sentences (every correct option, every key-idea statement, 70+ student-style reasons), and 0 cross-misconception fires. |
| Polish | Pizzas now share a baseline with matching labels. "an easy call" was removed from a bridge. The longest-option cue was removed from one reason. |

## Sources

**Domain references**
- Siegler, R. S., et al. (2012). Early predictors of high school mathematics achievement. *Psychological Science*, 23(7), 691–697. https://doi.org/10.1177/0956797612440101
- Ni, Y., & Zhou, Y.-D. (2005). Teaching and learning fraction and rational numbers: The origins and implications of whole number bias. *Educational Psychologist*, 40(1), 27–52. https://doi.org/10.1207/s15326985ep4001_3
- National Mathematics Advisory Panel (2008). *Foundations for Success.* U.S. Department of Education.
- Hart, K. M. (Ed.) (1981). *Children's Understanding of Mathematics: 11–16* (CSMS). John Murray.
- Steinle, V., & Stacey, K. (1998). The incidence of misconceptions of decimal notation amongst students in grades 5 to 10. *MERGA 21 Proceedings.*
- Knuth, E. J., Stephens, A. C., McNeil, N. M., & Alibali, M. W. (2006). Does understanding the equal sign matter? *JRME*, 37(4), 297–312.

**Per-misconception sources**
- **bigger-denominator:** Ni & Zhou 2005; Behr, Wachsmuth, Post & Lesh 1984 (*JRME* 15(5)); Stafylidou & Vosniadou 2004 (*Learning and Instruction* 14(5)).
- **add-across:** Kerslake 1986 (NFER-Nelson); Siegler & Pyke 2013 (*Dev. Psych.* 49(10)); Lortie-Forgues, Tian & Siegler 2015 (*Dev. Review* 38); Carpenter et al. 1981 (second NAEP, NCTM).
- **longer-decimal-larger:** Resnick et al. 1989 (*JRME* 20(1)); Sackur-Grisvard & Léonard 1985 (*Cognition and Instruction* 2(2)); Steinle & Stacey 1998.
- **shorter-decimal-larger:** Resnick et al. 1989; Stacey & Steinle 1998 (*Hiroshima J. Math. Ed.* 6, 49–70); Sackur-Grisvard & Léonard 1985.
- **mult-makes-bigger:** Fischbein, Deri, Nello & Marino 1985 (*JRME* 16(1)); Bell, Fischbein & Greer 1984 (*ESM* 15(2)); Greer 1994 (in Harel & Confrey, SUNY).
- **additive-proportion:** Hart 1984 (NFER-Nelson); Karplus, Pulos & Stage 1983 (*ESM* 14(3)); Tourniaire & Pulos 1985 (*ESM* 16(2)).
- **equals-do-something:** Falkner, Levi & Carpenter 1999 (*TCM* 6(4)); Knuth et al. 2006; Knuth, Alibali, McNeil, Weinberg & Stephens 2005 (*ZDM* 37(1), source of the 2m + 15 = 31 equivalent-equations task, as Knuth et al. 2006, p. 309, states); Kieran 1981 (*ESM* 12(3)); McNeil & Alibali 2005 (*Child Dev.* 76(4)).
- **variable-as-label:** Clement 1982 (*JRME* 13(1)); Clement, Lochhead & Monk 1981 (*Amer. Math. Monthly* 88(4)); Küchemann 1981 (in Hart, CSMS); MacGregor & Stacey 1997 (*ESM* 33(1)).
- **conjoin:** Booth 1988 (NCTM Yearbook); Küchemann 1981; Tirosh, Even & Robinson 1998 (*ESM* 35(1)).

DOIs are given only where they are certain. The other sources are cited by journal, volume and issue.

## Known limitations

- Reason-tag positions are uneven (b and c come up most often). The UI shuffles options, so this has no effect on learners.
- The variable-length lookbehinds need Safari 16.4 or newer. On older engines, `safeRe` compiles those patterns to "match nothing", so they fail safely and the other flags still work.
- Free text is matched by surface form, not meaning. Unusual phrasings can still slip through either way (for example, "0.45 has more digits and it's also bigger, since 45 > 40" fires longer-is-larger). The only correct sentences that rely on the negation window are explicit rejections ("you can't add the bottoms"), which is the intended design.
