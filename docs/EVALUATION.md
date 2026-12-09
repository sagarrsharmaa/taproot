# Evaluating Taproot's diagnostic

> **In one paragraph.** We tested whether Taproot's Bayesian diagnostic can recover what a learner
> *really* thinks from at most 12 three-tier answers. We could not yet test it on real students, so
> we ran simulated learners with a known hidden state. Each learner has a set of mastered concepts
> and held misconceptions, and every learner meets four item-selection policies on *identical* answers.
> When the simulator matches the engine's assumptions, Taproot finds the misconceptions learners truly
> hold with high precision and recall, and its probabilities are well calibrated. Asking questions
> adaptively finds misconceptions faster than a content-ordered or random test. On the *same 12
> answers*, Taproot tracks how much a learner truly understands far better than the traditional score
> does. We then deliberately broke the engine's assumptions in nine ways to avoid a circular
> validation. Accuracy degrades, sometimes noticeably, but it never collapses, and averaged over the
> three domains the adaptive engine stays ahead of every baseline in every condition. None of this replaces real students, so §7 sets
> out a randomized classroom pilot with an interview-based validity study and pre-registered success
> criteria.

Reproduce everything with `npm run evaluate` (deterministic, seed 2026). The script is
`scripts/evaluate.ts`. A full run takes 550–650 CPU-seconds spread over every core: 91 s of wall-clock
time on an 8-core laptop (longer when other processes compete for the cores). `npm run evaluate -- --quick` is a smoke run that touches neither
the app data nor this document. The tables between `<!-- GEN:… -->` markers are rewritten by every full
run, and the Evidence page reads the same numbers from `src/data/evaluation-results.json`.

**Contents:** 1 Claims · 2 Method · 3 Results · 4 Robustness to model mismatch · 5 Interpretation ·
6 Threats to validity · 7 Classroom pilot plan · 8 Run configuration

---

## 1. What we claim, and what we do not

| # | Claim tested here | Evidence in this document |
|---|---|---|
| C1 | From ≤ 12 three-tier answers, the engine recovers which misconceptions a learner holds. | Precision, recall and F1 vs ground truth (§3.1–3.3) |
| C2 | Adaptive item selection (expected information gain) finds them with fewer questions than a fixed or random order. | Recovery curves, paired bootstrap CIs (§3.3–3.4) |
| C3 | The probabilities are honest: "80% likely" really means about 80%. | Brier score, reliability bins (§3.6) |
| C4 | On the same answers, Taproot tracks true understanding better than a right/wrong score, and it exposes false positives and hidden strugglers. | Correlations, false-positive and hidden-struggler analysis (§3.5) |
| C5 | These results do not depend on the simulator sharing the engine's exact assumptions. | Nine mismatch conditions (§4) |

**Not claimed:** that Taproot improves learning, or that its diagnoses agree with what real students
think. Those are empirical questions about real classrooms, and §7 is the plan to answer them.
Simulation can show that the inference is *correct given its model* and *robust to plausible
departures from it*. It cannot show that the model is right.

## 2. Method

### 2.1 Simulated learners with a known truth

For each domain (Fractions → Algebra, Forces & Motion, Evolution) we draw **300 learners** from the
engine's own generative model (`sampleStudentProfile`, docs/ENGINE.md §2 and §8):

1. Misconceptions are held with their literature-informed prevalence.
2. Concept mastery is a noisy-AND over the prerequisite graph.
3. A held misconception cuts the mastery probability of the concepts it blocks.

`createSimulatedStudent` then answers each three-tier item from the response model (§3 of
ENGINE.md): from a held misconception with probability λ = 0.8, otherwise from knowledge, with slips,
attraction-weighted guessing, a lapse floor and mode-specific confidence.

Every (learner, item) pair has its own random stream. **A learner therefore gives the same answer to an
item whichever policy asked it**, so policies are compared on identical behaviour (common random
numbers). That makes the paired differences in §3.4 far less noisy than independent samples would be.

### 2.2 Four item-selection policies (cap 12 items)

| Policy | What it is | Why it is here |
|---|---|---|
| **Adaptive** | The engine default, exactly as the Probe screen runs it: next item by expected information gain, early stop after ≥ 6 items when no item is worth asking or every misconception is decided. | The product. |
| **Fixed (content order)** | `adaptive: false`: the first 12 probe items in authoring order. | The engine's built-in fixed-form baseline. *It is weak by construction*: authoring order runs from root concepts to canopy, so 12 items cover only part of the domain. |
| **Random order** | A fresh seeded shuffle per learner, driven by the harness and scored with `diagnose(domain, responses)`. | A stronger baseline that spreads coverage. |
| **Balanced fixed form** | One fixed 12-item form per domain, assembled greedily to cover every misconception (weight 2) and as many concepts as possible (weight 1). The forms are listed in §8. | **The fair "traditional test".** This is what a careful teacher would build, so we use it as the honest comparison for adaptivity and for the grade-vs-understanding analysis. |

When the adaptive policy stops early, its recovery curve holds the final diagnosis for the remaining
item counts. That is what the learner would actually get. All four policies use the engine's default
inference budget (4 Gibbs chains × 200 burn-in + 500 kept sweeps).

### 2.3 Metrics

| Metric | Definition |
|---|---|
| Misconception precision / recall / F1 | A misconception is *flagged* when its posterior P(held) ≥ 0.5. TP/FP/FN are **pooled over all learners × misconceptions** (micro-average), so learners with no misconceptions are scored naturally. At k = 0 the posterior equals the prior, so "flag everything with prevalence ≥ 0.5" is the zero-question baseline. |
| Recovery curve | Misconception F1 after k = 0, 1, 2, 3, 4, 6, 8, 10, 12 items, per policy. |
| Top-1 root-cause accuracy | Among learners for whom Taproot reports any root cause, the share whose #1 root cause is real: a misconception they truly hold, or a concept they truly have not mastered. *Coverage* is the share of learners with any root cause. |
| Concept-mastery accuracy | (P(mastered) > 0.5) vs truth, over learners × concepts. |
| Brier score | Mean (P(held) − truth)² over learners × misconceptions. The reference is the Brier score of the prior prevalence alone. |
| Reliability bins | Ten bins of predicted P(held), each with its observed frequency of truly held, plus the expected calibration error (ECE). |
| Traditional vs truth *r* | Pearson *r* between the tier-1 score (fraction of answers correct) and the learner's true fraction of concepts mastered. |
| Taproot vs truth *r* | Pearson *r* between Taproot's mean P(mastered) and the same truth, computed from **the same 12 answers** (the balanced form). The comparison therefore isolates what three-tier responses and Bayesian inference add over counting right answers. |
| False-positive share | Correct tier-1 answers whose reason was wrong ("right answer, wrong reason"), as a share of all correct answers. |
| Hidden-struggler share | Among learners holding ≥ 1 misconception, the share who still scored ≥ 70% on the traditional form. |
| Hidden strugglers flagged | Among hidden strugglers, the share for whom a real adaptive Taproot session reports ≥ 1 misconception they truly hold. |

### 2.4 Two populations: why false positives and hidden strugglers use a taught class

The engine's prior is built from literature prevalences, which mostly describe learners **before or
early in instruction**. Learners drawn from it hold about 3.5 misconceptions each and score around
13–30% on a traditional form (see the population table in §3.5). Almost nobody in that population scores ≥ 70%, so
"hidden strugglers" barely exist there. That is a property of the population, not a success or a
failure of the engine.

Taproot is meant to be used **after** instruction, when grades look fine. For the two class-level
statistics (false-positive share and hidden-struggler share) we therefore also simulate a **taught
class**. It uses the same generator as the teacher dashboard (`simulateClass`):

- a per-learner ability factor (mean +0.8 SD) that raises mastery and lowers misconception odds;
- classes of 28 that share a misconception "climate" and peer groups;
- per-learner slip, misconception grip λ and over- or under-confidence.

These statistics need only answers, not inference, so they use 2,000 learners per domain. Every
hidden struggler found is then put through a real adaptive session. The typed summary fields
`falsePositiveShare` and `hiddenStrugglerShare` come from the taught class. Pre-instruction values are
reported beside them. All other summary metrics come from the main (engine-prior) population.

### 2.5 Statistics

- 95% confidence intervals are percentile bootstraps over learners (1,000 resamples). Differences
  between policies use a **paired** bootstrap: each resample keeps a learner's results under every policy together.
- The whole run is deterministic: every random draw comes from `mulberry32` streams seeded by
  (2026, domain, learner, purpose). The same code and content always produce the same numbers.
- The harness spreads learners over worker threads, and results are aggregated in a fixed order.

### 2.6 Robustness conditions (model mismatch)

In each condition the simulated learners **behave or are distributed differently from what the engine
assumes**, while the engine keeps diagnosing with its defaults. Conditions that keep the engine's
population reuse the same 100 learners per domain as the matched reference row, so the differences are paired.

| Condition | What changes in the simulated learners |
|---|---|
| Weaker misconception grip | λ = 0.6: a holder answers from the misconception only 60% of the time (engine assumes 80%). |
| Stronger grip | λ = 0.95. |
| Careless knowers | slip = 0.2 per tier (engine assumes 0.1). |
| Flatter confidence | Every confidence distribution is pulled 60% toward uniform, so confidence says much less than the engine expects. |
| 10% noise responders | One learner in ten clicks every tier uniformly at random. Their true misconceptions still count as misses. |
| Heterogeneous items | Each item gets its own slip (0.02–0.20) and λ (0.60–0.97). The means are preserved, but the engine assumes all items behave alike. |
| Shifted population | True prevalences are shifted (logit + N(0, 0.8²) per misconception), and mastery structure differs: pRoot 0.6, pBase 0.65, leak 0.25, misconception penalty κ 0.5 instead of 0.3. |
| Realistic taught class | The correlated, heterogeneous classroom generator from §2.4. |
| Everything at once | Shifted population + λ 0.65 + slip 0.18 + lapse 0.05 + flatter confidence + 10% noise responders. This is a deliberately hostile stress test. |

## 3. Results

### 3.1 Headline

<!-- GEN:headline:start -->
| Headline (mean of the three domains) | Taproot | Comparison |
|---|---:|---:|
| Misconception F1 after 8 items | 0.88 | 0.70 content order · 0.80 random · 0.84 balanced form |
| Final misconception precision · recall (adaptive) | 0.94 · 0.93 | after 10.70 items on average (cap 12) |
| Top-1 root cause is truly present | 94% | 57% for "always name the most prevalent misconception"; a root cause is reported for 100% of learners |
| Correlation with true fraction of concepts mastered (same 12 answers) | r = 0.68 | r = 0.48 for the traditional score |
| Brier score of misconception posteriors (lower is better) | 0.047 | 0.239 using the prior prevalence alone; expected calibration error 0.012 |
| Concept-mastery accuracy (P > 0.5 vs truth) | 87% |  |
| Correct tier-1 answers that were false positives (taught class) | 38% | right answer, wrong reason on the 12-item form; 60% in the pre-instruction population |
| Hidden strugglers (taught class: ≥ 70% traditional score yet ≥ 1 misconception) | 5% | of misconception holders; Taproot flags a true misconception in 89% of them |
<!-- GEN:headline:end -->

### 3.2 Per domain

<!-- GEN:per-domain:start -->
| Metric | Fractions → Algebra | Forces & Motion | Evolution by Natural Selection |
|---|---:|---:|---:|
| Learners simulated | 300 | 300 | 300 |
| Concepts · misconceptions · probe items | 13 · 9 · 30 | 14 · 8 · 30 | 11 · 7 · 29 |
| Mean true misconceptions per learner | 3.40 | 3.92 | 3.45 |
| Misconception F1 after 8 items: adaptive / content order / random / balanced | 0.82 / 0.47 / 0.72 / 0.78 | 0.90 / 0.81 / 0.81 / 0.88 | 0.93 / 0.82 / 0.87 / 0.88 |
| Final misconception precision · recall · F1 (adaptive) | 0.92 · 0.88 · **0.90** [0.88, 0.91] | 0.95 · 0.95 · **0.95** [0.94, 0.96] | 0.96 · 0.96 · **0.96** [0.95, 0.97] |
| Mean items asked (adaptive, cap 12) | 11.71 | 11.04 | 9.35 |
| Top-1 root cause truly present (no-answer baseline) | 90% (49%) | 93% (66%) | 98% (56%) |
| Concept-mastery accuracy | 90% | 84% | 88% |
| Brier (engine vs prior alone) | 0.067 vs 0.230 | 0.043 vs 0.240 | 0.031 vs 0.248 |
| Expected calibration error | 0.014 | 0.012 | 0.010 |
| r with truth: traditional score | 0.65 [0.59, 0.71] | 0.40 [0.29, 0.49] | 0.38 [0.23, 0.49] |
| r with truth: Taproot, same answers | **0.83** [0.79, 0.87] | **0.59** [0.52, 0.66] | **0.62** [0.50, 0.71] |
| False-positive share of correct answers (taught class · pre-instruction) | 31% · 48% | 39% · 63% | 45% · 69% |
| Hidden strugglers, taught class (share of holders) · flagged by Taproot | 11% · 91% | 3% · 85% | 2% · 89% |
<!-- GEN:per-domain:end -->

### 3.3 Recovery curves: how fast the true misconceptions are found

<!-- GEN:curve:start -->
| Misconception F1 after k items | k=0 | k=1 | k=2 | k=3 | k=4 | k=6 | k=8 | k=10 | k=12 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Fractions → Algebra · Adaptive (EIG) | 0.14 | 0.28 | 0.41 | 0.56 | 0.63 | 0.75 | 0.82 | 0.86 | 0.90 |
| Fractions → Algebra · Fixed (content order) | 0.14 | 0.21 | 0.32 | 0.41 | 0.43 | 0.43 | 0.47 | 0.56 | 0.58 |
| Fractions → Algebra · Random order | 0.14 | 0.28 | 0.39 | 0.48 | 0.53 | 0.64 | 0.72 | 0.76 | 0.82 |
| Fractions → Algebra · Balanced fixed form | 0.14 | 0.31 | 0.40 | 0.58 | 0.63 | 0.75 | 0.78 | 0.81 | 0.84 |
| Forces & Motion · Adaptive (EIG) | 0.51 | 0.61 | 0.69 | 0.73 | 0.79 | 0.86 | 0.90 | 0.93 | 0.95 |
| Forces & Motion · Fixed (content order) | 0.51 | 0.59 | 0.63 | 0.64 | 0.74 | 0.75 | 0.81 | 0.81 | 0.85 |
| Forces & Motion · Random order | 0.51 | 0.57 | 0.63 | 0.67 | 0.70 | 0.76 | 0.81 | 0.85 | 0.87 |
| Forces & Motion · Balanced fixed form | 0.51 | 0.59 | 0.71 | 0.74 | 0.79 | 0.82 | 0.88 | 0.90 | 0.92 |
| Evolution by Natural Selection · Adaptive (EIG) | 0.54 | 0.59 | 0.69 | 0.75 | 0.82 | 0.89 | 0.93 | 0.95 | 0.96 |
| Evolution by Natural Selection · Fixed (content order) | 0.54 | 0.60 | 0.66 | 0.67 | 0.67 | 0.78 | 0.82 | 0.88 | 0.88 |
| Evolution by Natural Selection · Random order | 0.54 | 0.60 | 0.68 | 0.72 | 0.75 | 0.83 | 0.87 | 0.91 | 0.92 |
| Evolution by Natural Selection · Balanced fixed form | 0.54 | 0.65 | 0.70 | 0.75 | 0.82 | 0.85 | 0.88 | 0.90 | 0.93 |
<!-- GEN:curve:end -->

- **Zero questions.** At k = 0 every policy has only the prior, so F1 just reflects "flag every
  misconception with prevalence ≥ 0.5". That gives 0.14 in math, where only one misconception is that
  common, and 0.51–0.54 in physics and biology, where about half are. Everything above that line is
  learned from the learner's answers.
- **Adaptive pulls ahead early and stays ahead.** After 4 items adaptive reaches 0.63 / 0.79 / 0.82
  (math / physics / biology), against 0.53 / 0.70 / 0.75 for a random order. After 8 items it reaches
  0.82 / 0.90 / 0.93.
- **Content order is a weak baseline, especially in math.** Its first 12 items never touch decimals,
  the equal sign, variables or expressions, so F1 stalls at 0.43 between 4 and 6 items and ends at
  0.58. That is why we added the balanced form, and why we do not lean on the large gap over content order.
- **A coverage-balanced fixed form is a strong baseline.** It gets most of the way: 0.78 / 0.88 / 0.88
  after 8 items. Adaptivity's remaining edge over it is small (+0.02 to +0.06 F1) but statistically
  clear in every domain (§3.4), and adaptive gets there with fewer questions: 11.7 / 11.0 / 9.4 on average instead of 12.

### 3.4 Policy comparison (same learners, same answers)

Here "Items" is the mean number of questions asked. The last two columns give paired bootstrap 95% CIs for the
adaptive policy's advantage in misconception F1.

<!-- GEN:policies:start -->
| Policy | Items | Final F1 | Brier | Concept acc. | r (posterior) | Top-1 | Adaptive − this, F1@8 [95% CI] | Adaptive − this, final F1 [95% CI] |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fractions → Algebra · Adaptive (EIG) | 11.71 | 0.90 | 0.067 | 90% | 0.88 | 90% | — | — |
| Fractions → Algebra · Fixed (content order) | 12.00 | 0.58 | 0.145 | 83% | 0.77 | 94% | +0.35 [+0.32, +0.38] | +0.32 [+0.29, +0.34] |
| Fractions → Algebra · Random order | 12.00 | 0.82 | 0.096 | 86% | 0.77 | 90% | +0.09 [+0.07, +0.12] | +0.08 [+0.06, +0.10] |
| Fractions → Algebra · Balanced fixed form | 12.00 | 0.84 | 0.087 | 86% | 0.83 | 85% | +0.04 [+0.02, +0.06] | +0.06 [+0.04, +0.08] |
| Forces & Motion · Adaptive (EIG) | 11.04 | 0.95 | 0.043 | 84% | 0.77 | 93% | — | — |
| Forces & Motion · Fixed (content order) | 12.00 | 0.85 | 0.096 | 81% | 0.67 | 96% | +0.09 [+0.08, +0.11] | +0.10 [+0.09, +0.12] |
| Forces & Motion · Random order | 12.00 | 0.87 | 0.087 | 78% | 0.57 | 96% | +0.09 [+0.07, +0.11] | +0.08 [+0.07, +0.09] |
| Forces & Motion · Balanced fixed form | 12.00 | 0.92 | 0.062 | 80% | 0.59 | 94% | +0.02 [+0.01, +0.04] | +0.03 [+0.02, +0.05] |
| Evolution by Natural Selection · Adaptive (EIG) | 9.35 | 0.96 | 0.031 | 88% | 0.77 | 98% | — | — |
| Evolution by Natural Selection · Fixed (content order) | 12.00 | 0.88 | 0.062 | 87% | 0.69 | 100% | +0.11 [+0.09, +0.13] | +0.08 [+0.07, +0.09] |
| Evolution by Natural Selection · Random order | 12.00 | 0.92 | 0.056 | 86% | 0.66 | 97% | +0.06 [+0.04, +0.07] | +0.04 [+0.03, +0.05] |
| Evolution by Natural Selection · Balanced fixed form | 12.00 | 0.93 | 0.054 | 85% | 0.62 | 98% | +0.06 [+0.03, +0.08] | +0.04 [+0.02, +0.05] |
<!-- GEN:policies:end -->

Adaptive selection has the highest misconception F1 in every domain against every baseline, and every
paired 95% CI excludes zero. The smallest margin is +0.02 [+0.01, +0.04] over the balanced form in
physics after 8 items. Adaptive also has the lowest Brier score and the highest posterior-vs-truth
correlation everywhere. Two caveats:

- **Top-1 root-cause accuracy is not higher for adaptive.** Content order reaches 94–100%. It dwells
  on foundational concepts, where root causes have the most evidence and the widest downstream
  impact, while adaptive spreads its questions to decide *every* misconception. In this population
  learners hold about 3.5 misconceptions each, so top-1 is an easy target: a no-answer baseline that
  always names the most prevalent misconception already scores 57%. We therefore treat F1 and
  calibration as the primary diagnostic metrics.
- **Concept-mastery accuracy improves only modestly** (84–90% vs 78–87%). That follows from the design:
  information gain weights misconceptions 1.5× over concepts (ENGINE.md §5).

### 3.5 Grade vs. understanding

Correlation with each learner's true fraction of concepts mastered (main population):

<!-- GEN:traditional:start -->
| Domain | Tier-1 score, 12 items content order | Tier-1 score, 12-item balanced form | Tier-1 score, full bank (~30 items) | Two-tier score (answer + reason), balanced form | Taproot posterior, balanced form | Taproot posterior, adaptive session | Taproot − tier-1 (balanced) [95% CI] | False-positive share: balanced / full bank |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fractions → Algebra | 0.63 | 0.65 | 0.78 | 0.75 | **0.83** | 0.88 | [+0.13, +0.23] | 48% / 44% |
| Forces & Motion | 0.47 | 0.40 | 0.54 | 0.45 | **0.59** | 0.77 | [+0.12, +0.29] | 63% / 62% |
| Evolution by Natural Selection | 0.53 | 0.38 | 0.61 | 0.51 | **0.62** | 0.77 | [+0.16, +0.34] | 68% / 63% |
<!-- GEN:traditional:end -->

Population statistics: pre-instruction (engine prior) vs. taught class (§2.4):

<!-- GEN:population:start -->
| Population | Learners | Concepts truly mastered | Misconceptions held (mean) | Hold ≥ 1 | Mean traditional score (12-item form) | False-positive share (12-item form) | False-positive share (full bank) | Hidden strugglers (12-item form) | Hidden strugglers (full bank) | Hidden strugglers Taproot flags (≥ 1 true misconception reported) | Precision of those reports | Recall of their misconceptions |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Fractions → Algebra · pre-instruction (engine prior) | 2000 | 32% | 3.36 | 99% | 30% | 48% | 44% | 1% | 1% | 95% (n = 19) | 88% | 72% |
| Fractions → Algebra · taught class | 2000 | 47% | 2.78 | 94% | 43% | 31% | 29% | 11% | 13% | 91% (n = 199) | 96% | 85% |
| Forces & Motion · pre-instruction (engine prior) | 2000 | 35% | 3.91 | 100% | 16% | 63% | 59% | 0% | 0% | 100% (n = 1) | 100% | 100% |
| Forces & Motion · taught class | 2000 | 49% | 3.21 | 96% | 27% | 39% | 38% | 3% | 4% | 85% (n = 55) | 95% | 85% |
| Evolution by Natural Selection · pre-instruction (engine prior) | 2000 | 27% | 3.50 | 99% | 13% | 69% | 64% | 0% | 0% | – | – | – |
| Evolution by Natural Selection · taught class | 2000 | 41% | 2.85 | 95% | 21% | 45% | 43% | 2% | 2% | 89% (n = 45) | 100% | 88% |
<!-- GEN:population:end -->

**Same learners, same 12 answers.** Taproot's posterior correlates with the true fraction of concepts
mastered at r = 0.83 / 0.59 / 0.62. The tier-1 score manages 0.65 / 0.40 / 0.38. The paired bootstrap CIs
on the difference are all well above zero. Each layer of Taproot adds signal:

1. counting right answers (tier 1): mean r ≈ 0.48;
2. also requiring the right reason (the model-free two-tier score): ≈ 0.57;
3. Taproot's Bayesian posterior, which also uses confidence and the prerequisite graph: ≈ 0.68;
4. letting Taproot choose the questions (an adaptive session): ≈ 0.81.

With 12 questions, Taproot tracks understanding at least as well as a right/wrong test on the *whole*
~30-item bank (r = 0.78 / 0.54 / 0.61).

**False positives.** In the taught class, 31–45% of correct answers (mean 38%) come with a wrong
reason. That is close to the roughly one-third Peşman (2005) found empirically on a three-tier
circuits test (17 of 48 percentage points). Pre-instruction the share is higher (48–69%), because most
correct answers are guesses there.

**Hidden strugglers depend strongly on how hard the item bank is.** In a taught class, 11% of
misconception holders in Fractions → Algebra score ≥ 70% on the traditional form, but only 2–3% in
physics and biology. Those items, like the FCI and CINS they are modelled on, are hard to pass while
holding a misconception. Where hidden strugglers do exist, a real Taproot session reports at least
one misconception they truly hold for **85–91%** of them, and 95–100% of the misconceptions it reports
are real. These are exactly the learners a gradebook calls fine.

### 3.6 Calibration of misconception probabilities (adaptive, all domains pooled)

<!-- GEN:calibration:start -->
| Predicted P(held) bin | Mean predicted | Observed frequency | n (learner × misconception) |
|---|---:|---:|---:|
| 0.0–0.1 | 0.03 | 0.03 | 3260 |
| 0.1–0.2 | 0.14 | 0.16 | 521 |
| 0.2–0.3 | 0.24 | 0.18 | 123 |
| 0.3–0.4 | 0.35 | 0.24 | 55 |
| 0.4–0.5 | 0.44 | 0.31 | 48 |
| 0.5–0.6 | 0.55 | 0.60 | 63 |
| 0.6–0.7 | 0.65 | 0.66 | 65 |
| 0.7–0.8 | 0.76 | 0.77 | 115 |
| 0.8–0.9 | 0.86 | 0.88 | 347 |
| 0.9–1.0 | 0.97 | 0.97 | 2603 |
<!-- GEN:calibration:end -->

**Under the model the probabilities are honest.** Across 7,200 learner × misconception pairs, the bins
below 0.2 and above 0.7 hold 95% of all predictions, and in each of them the observed frequency is
within 0.02 of the prediction. The expected calibration error is about 0.01. Of all posteriors, 81% end decisively (below 0.1 or above
0.9), which is what lets the engine stop early.

The one visible deviation is the sparse middle: 0.2–0.5, holding 226 pairs (3%). There the engine
overstates P(held) by 0.06–0.13 (the 0.5–0.7 bins are within 0.05). That direction is conservative, since these misconceptions are not
flagged, but a report should not present a "40%" misconception as a near miss. Under model mismatch,
calibration is the first property to degrade (§4).

### 3.7 Which misconceptions are hard to find

Results are for the adaptive policy. "Sessions that probed it" is the share of sessions that asked at least one item
with an option tagged with this misconception.

<!-- GEN:per-misconception:start -->
| Misconception | Prior | True rate | Probe items tagging it | Sessions that probed it | Recall | Precision | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| `math.mc.bigger-denominator` | 0.40 | 0.36 | 5 | 100% | 0.91 | 0.92 | 0.92 |
| `math.mc.add-across` | 0.35 | 0.35 | 4 | 100% | 0.92 | 0.94 | 0.93 |
| `math.mc.longer-decimal-larger` | 0.35 | 0.36 | 4 | 100% | 0.88 | 0.92 | 0.90 |
| `math.mc.shorter-decimal-larger` | 0.20 | 0.21 | 4 | 100% | 0.74 | 0.85 | 0.79 |
| `math.mc.mult-makes-bigger` | 0.50 | 0.49 | 4 | 100% | 0.94 | 0.91 | 0.92 |
| `math.mc.additive-proportion` | 0.40 | 0.39 | 5 | 100% | 0.84 | 0.89 | 0.87 |
| `math.mc.equals-do-something` | 0.45 | 0.43 | 4 | 100% | 0.92 | 0.88 | 0.90 |
| `math.mc.variable-as-label` | 0.40 | 0.44 | 4 | 100% | 0.92 | 0.94 | 0.93 |
| `math.mc.conjoin` | 0.35 | 0.38 | 4 | 100% | 0.74 | 0.97 | 0.84 |
| `phys.mc.impetus` | 0.60 | 0.65 | 15 | 100% | 1.00 | 0.98 | 0.99 |
| `phys.mc.force-velocity` | 0.45 | 0.47 | 9 | 100% | 0.94 | 0.99 | 0.96 |
| `phys.mc.heavier-falls-faster` | 0.50 | 0.46 | 6 | 100% | 0.91 | 0.93 | 0.92 |
| `phys.mc.zero-velocity-zero-accel` | 0.50 | 0.49 | 5 | 100% | 0.97 | 0.95 | 0.96 |
| `phys.mc.bigger-pushes-harder` | 0.65 | 0.66 | 4 | 100% | 0.97 | 0.93 | 0.95 |
| `phys.mc.curved-memory` | 0.35 | 0.34 | 4 | 100% | 0.84 | 0.89 | 0.86 |
| `phys.mc.centrifugal` | 0.45 | 0.45 | 5 | 100% | 0.91 | 0.92 | 0.92 |
| `phys.mc.passive-surfaces` | 0.40 | 0.41 | 6 | 100% | 0.98 | 0.97 | 0.98 |
| `bio.mc.need-driven` | 0.60 | 0.56 | 20 | 100% | 0.98 | 0.99 | 0.99 |
| `bio.mc.individuals-evolve` | 0.50 | 0.50 | 14 | 100% | 0.96 | 0.97 | 0.96 |
| `bio.mc.acquired-inherited` | 0.45 | 0.43 | 9 | 100% | 0.97 | 0.96 | 0.97 |
| `bio.mc.mutation-on-demand` | 0.55 | 0.53 | 9 | 100% | 0.97 | 0.96 | 0.97 |
| `bio.mc.all-random` | 0.40 | 0.40 | 14 | 100% | 0.96 | 0.97 | 0.97 |
| `bio.mc.fittest-strongest` | 0.50 | 0.49 | 5 | 100% | 0.95 | 0.95 | 0.95 |
| `bio.mc.progress-ladder` | 0.50 | 0.53 | 5 | 100% | 0.96 | 0.93 | 0.94 |
<!-- GEN:per-misconception:end -->

Every misconception was probed in every session, so the information-gain policy covers the whole
map. Recall is lowest where a misconception shares nearly all its items with a sibling:

- `shorter-decimal-larger` (recall 0.74) is tagged on the same four items as `longer-decimal-larger`;
- `conjoin` (0.74) overlaps heavily with `variable-as-label`.

When two ideas predict the same wrong options, only items that split them can tell them apart. Adding
one or two such items per pair is the cheapest improvement to the content. A low prior also costs
recall: `shorter-decimal-larger` has the lowest prevalence in the bank (0.20). Misconceptions tagged
on many items, such as `impetus` (15) and `need-driven` (20), are found almost perfectly.

## 4. Robustness to model mismatch

Means over the three domains. F1@8 is misconception F1 after 8 items, and Δ is the paired change from the
matched reference.

<!-- GEN:robustness:start -->
| Condition (100 learners × 3 domains) | F1@8 adaptive (Δ vs matched) | F1@8 content order | F1@8 random | F1@8 balanced | Final F1 adaptive | Precision · recall | Brier · ECE | Top-1 | Concept acc. | r: Taproot vs traditional | Items |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Matched model** | 0.88 | 0.70 | 0.79 | 0.84 | 0.94 | 0.94 · 0.93 | 0.045 · 0.020 | 93% | 87% | 0.65 vs 0.40 | 10.70 |
| Weaker misconception grip (λ 0.6) | 0.79 (−0.09) | 0.64 | 0.72 | 0.75 | 0.85 | 0.90 · 0.80 | 0.098 · 0.054 | 91% | 87% | 0.68 vs 0.40 | 11.33 |
| Stronger grip (λ 0.95) | 0.92 (+0.05) | 0.73 | 0.84 | 0.90 | 0.96 | 0.95 · 0.96 | 0.032 · 0.022 | 95% | 87% | 0.61 vs 0.41 | 10.20 |
| Careless knowers (slip 0.2) | 0.87 (−0.00) | 0.70 | 0.79 | 0.84 | 0.93 | 0.94 · 0.92 | 0.050 · 0.018 | 92% | 86% | 0.62 vs 0.36 | 10.80 |
| Flatter confidence | 0.85 (−0.02) | 0.68 | 0.76 | 0.81 | 0.90 | 0.91 · 0.89 | 0.066 · 0.023 | 89% | 86% | 0.61 vs 0.40 | 11.13 |
| 10% noise responders | 0.84 (−0.04) | 0.67 | 0.76 | 0.81 | 0.90 | 0.93 · 0.87 | 0.076 · 0.034 | 89% | 86% | 0.63 vs 0.39 | 10.80 |
| Heterogeneous items | 0.86 (−0.02) | 0.70 | 0.79 | 0.83 | 0.92 | 0.93 · 0.90 | 0.058 · 0.019 | 93% | 87% | 0.67 vs 0.44 | 10.94 |
| Shifted population | 0.86 (−0.01) | 0.67 | 0.79 | 0.85 | 0.90 | 0.90 · 0.90 | 0.065 · 0.032 | 96% | 81% | 0.67 vs 0.48 | 10.62 |
| Realistic taught class | 0.90 (+0.02) | 0.68 | 0.79 | 0.84 | 0.93 | 0.93 · 0.93 | 0.042 · 0.018 | 94% | 87% | 0.87 vs 0.80 | 10.40 |
| Everything at once | 0.74 (−0.13) | 0.57 | 0.65 | 0.69 | 0.77 | 0.83 · 0.73 | 0.148 · 0.097 | 83% | 77% | 0.56 vs 0.40 | 11.45 |
<!-- GEN:robustness:end -->

Per domain, F1 after 8 items (adaptive / random / balanced form):

<!-- GEN:robustness-domains:start -->
| F1@8: adaptive / random / balanced | Fractions → Algebra | Forces & Motion | Evolution by Natural Selection |
|---|---:|---:|---:|
| Matched model | 0.80 / 0.72 / 0.77 | 0.90 / 0.80 / 0.88 | 0.93 / 0.86 / 0.88 |
| Weaker misconception grip (λ 0.6) | 0.69 / 0.63 / 0.67 | 0.80 / 0.72 / 0.76 | 0.87 / 0.81 / 0.80 |
| Stronger grip (λ 0.95) | 0.87 / 0.78 / 0.84 | 0.94 / 0.84 / 0.93 | 0.96 / 0.90 / 0.92 |
| Careless knowers (slip 0.2) | 0.80 / 0.71 / 0.77 | 0.90 / 0.80 / 0.88 | 0.91 / 0.86 / 0.88 |
| Flatter confidence | 0.77 / 0.66 / 0.72 | 0.88 / 0.78 / 0.85 | 0.91 / 0.84 / 0.86 |
| 10% noise responders | 0.77 / 0.69 / 0.74 | 0.85 / 0.77 / 0.84 | 0.89 / 0.83 / 0.84 |
| Heterogeneous items | 0.78 / 0.72 / 0.73 | 0.88 / 0.78 / 0.89 | 0.91 / 0.86 / 0.86 |
| Shifted population | 0.80 / 0.68 / 0.78 | 0.88 / 0.81 / 0.87 | 0.91 / 0.89 / 0.89 |
| Realistic taught class | 0.87 / 0.72 / 0.79 | 0.89 / 0.78 / 0.87 | 0.94 / 0.86 / 0.87 |
| Everything at once | 0.66 / 0.53 / 0.61 | 0.76 / 0.67 / 0.70 | 0.82 / 0.75 / 0.75 |
<!-- GEN:robustness-domains:end -->

- **Degradation is graceful, not catastrophic.** No single mismatch costs more than 0.09 F1 after 8
  items. Averaged over domains, adaptive selection beats every baseline in every condition. Across
  the 30 condition × domain cells the one exception is heterogeneous items in physics, where the
  balanced form edges it out (0.89 vs 0.88).
- **What matters most is λ**, how consistently a held misconception drives answers. At λ = 0.6 recall
  drops from 0.93 to 0.80 while precision stays at 0.90. The engine *misses* some misconceptions rather
  than inventing them, and it asks more questions (11.3) before stopping. At λ = 0.95 every metric improves.
- **Careless slips barely matter (−0.00).** A misconception signature is a specific pattern of wrong
  answer, matching reason and high confidence, and random slips rarely reproduce it.
- **Flatter confidence costs little (−0.02).** Confidence helps, but the answer-plus-reason pattern
  carries most of the signal.
- **Noise responders cost −0.04**, mostly by construction: one learner in ten answers at random, so
  their roughly 3.5 misconceptions each are unrecoverable.
- **Heterogeneous items (−0.02) and a shifted population (−0.01)** barely move misconception recovery.
  The structural mismatch shows up instead in concept-mastery accuracy, which falls from 87% to 81%
  under the shifted population.
- **A realistic taught class is *easier* (+0.02).** Learners hold fewer misconceptions, and knowers answer more consistently.
- **Everything at once** is the hostile case. F1 after 8 items falls to 0.74 (precision 0.83, recall
  0.73). That is still above the content-order baseline under the *matched* model (0.70) and above
  every baseline under the same conditions (0.57–0.69).
- **Calibration degrades first.** At λ = 0.6, Brier rises from 0.045 to 0.098 and ECE from 0.020 to 0.054.
  With everything wrong at once they reach 0.148 and 0.097. The error is one-sided. A side check at
  λ = 0.6 (150 learners, adaptive) found high posteriors still honest (predicted 0.97 → observed 0.95)
  but low ones too low: misconceptions given 3% were truly held 9% of the time, and those given 14%
  were held 24% of the time. When holders fail to show a signature, an engine that expects λ = 0.8
  reads the silence as stronger evidence of absence than it is. So a flag can still be trusted, but
  an all-clear should be read as "probably". That is the strongest argument for fitting λ on real data
  (§7.6) before showing learners probabilities as numbers. Until then, root causes should be presented
  qualitatively ("likely", "fixing this unlocks 4 concepts").

*Note:* the matched row uses the first 100 learners per domain so that every difference is paired.
That is why its values differ slightly from the 300-learner headline. ECE is also biased upward at
small n (0.020 here vs 0.012 with 300 learners).

## 5. Interpretation

**What the evidence supports**

1. **The diagnostic idea works as designed.** Suppose learners' wrong answers and wrong reasons
   really do come from identifiable misconceptions. Then 9–12 three-tier questions recover those
   misconceptions with precision 0.92–0.96 and recall 0.88–0.96 per domain, and the engine knows how
   sure it is (ECE ≈ 0.01, Brier 0.047 vs 0.239 for the prior alone).
2. **Adaptivity earns its keep, modestly.** Most of the gain over a right/wrong test comes from
   *asking for reasons and confidence and reasoning over the prerequisite graph*. Choosing questions
   adaptively then adds +0.02 to +0.06 F1 over a carefully balanced fixed form while asking fewer
   questions, and +0.04 to +0.09 over a random order. The large gap over content order (+0.35 in math)
   mostly reflects a weak baseline, and we do not lean on it.
3. **Grades and understanding diverge the way Taproot claims.** On the same 12 items, the count of
   right answers tracks real understanding far less well than Taproot's estimate (r 0.48 vs 0.68).
   About a third of correct answers in a taught class are right for the wrong reason. Taproot finds a
   real misconception in roughly 9 of 10 hidden strugglers.
4. **The engine fails gracefully.** Under every mismatch we tried, it misses more than it invents:
   precision is ≥ 0.83 even in the hostile condition, and it stays ahead of the baselines.

**What it does not support:** claims about real students, learning gains, or exact probabilities in
the wild. The weakest link is the assumption that misconceptions drive answers consistently, and
through the options we tagged (threats 1–2 below). The pilot's interview sub-study is designed to test
exactly that. Its success criteria are set well below the simulated values (precision ≥ 0.70 vs 0.94
simulated) to leave room for reality.

**What this means for the product**

- Present root causes with qualitative certainty plus a cheap confirmation (Conflict Lab, transfer
  check), not as verdicts. False alarms are rare in simulation but will be more common with real learners.
- Add discriminating items for sibling misconceptions, especially in decimals and early algebra.
  §3.7 shows where.
- Fit λ, slip and the confidence tables on pilot data before showing calibrated percentages to learners.

## 6. Threats to validity

We list these in rough order of how much they could change the conclusions.

1. **The simulated learners come from the engine's own model family (circularity).** The matched
   condition shows that inference is *correct when the model is right*. That is a necessary check but
   not a sufficient one. The nine mismatch conditions perturb parameters, the population, item
   behaviour and response noise, yet every one keeps the same *structure*:
   - binary "mastered / not" states;
   - misconceptions as stable, discrete traits;
   - answers that are independent given the hidden state;
   - and, above all, a learner who holds misconception *m* gravitates to the options tagged *m*.

   Real knowledge can be fragmented and context-dependent. Learners blend new information with old
   beliefs into "synthetic" models (Vosniadou & Brewer, 1992), and someone may reason from impetus on
   one item and not on another for reasons λ does not capture. **This is the single largest threat**,
   and only real data (§7) can address it.
2. **The item tags are authored by us.** The engine assumes a distractor tagged with *m* is what a
   holder of *m* picks. If real learners choose that option for other reasons (wording, a
   representation they do not read, test-taking strategy), precision will fall. Mitigations: cognitive
   interviews on every item before the pilot, item analysis in the teacher dashboard, and parameter
   fitting on pilot data (§7.6).
3. **The results depend on this item bank.** Coverage is uneven. In biology one misconception is
   tagged on 20 items, while every math misconception is tagged on only 4–5 (§3.7). The numbers
   describe *this* bank and *these* misconceptions, not three-tier diagnosis in general. Adding or
   editing items changes them, which is why the harness reruns in a couple of minutes.
4. **The parameters are defaults, not estimates.** λ, slip, the guessing weights and the confidence
   tables are plausible values from the literature (docs/ENGINE.md §10), not fitted ones. §4 shows the
   sensitivity: λ, how consistently a misconception drives answers, matters most.
5. **The population is assumed.** The engine's priors are literature prevalences, mostly from before
   instruction. False-positive and hidden-struggler rates depend strongly on the population (§2.4),
   so we report them for two simulated populations rather than as facts about real classrooms.
6. **What the simulator leaves out.** Simulated learners never misread an item, tire, learn during
   the probe, game the confidence scale, or write free-text reasons. Taproot's "my own reason" path,
   which uses flag patterns or Claude, is not evaluated here, and its accuracy will matter in class.
7. **Choices of metric.** "Flagged" uses a fixed P ≥ 0.5 threshold, chosen before any results.
   Brier, reliability and the correlation analysis do not depend on a threshold. Top-1 accuracy
   treats a reported gap as correct whenever the concept is truly unmastered, which is lenient. The
   misconception-only version is in the JSON output.
8. **Monte Carlo error is small but not zero.** Gibbs marginals agree with exact enumeration to
   within 0.03 (ENGINE.md §4), and the bootstrap CIs cover learner sampling but not this
   inference noise. Seeds are fixed, so the reported numbers are exactly reproducible.
9. **No real students yet.** Everything above is pre-registration-grade *design* evidence. It shows
   that the instrument and the inference can work, and how they fail. It is not evidence that they
   do work with real learners.

## 7. Classroom pilot plan

The simulation tells us what to test and what success should look like. The pilot tests it with real
students. We plan it for **spring 2027** with partner schools and pre-register it on OSF before any
data are collected.

### 7.1 Research questions

| RQ | Question | Primary measure |
|---|---|---|
| **RQ1: Diagnostic validity** | Do Taproot's diagnoses agree with what students actually think, as judged by blinded clinical interviews? | Misconception precision, recall and Cohen's κ vs interview coding; calibration of P(held) |
| **RQ2: Learning** | Does a Taproot review (probe → root report → Conflict Lab → teach-back) produce larger conceptual gains than business-as-usual review of equal length? | Concept-inventory post-test, adjusted for pre-test; Hake normalized gain |
| **RQ3: Durability and transfer** | Do gains persist after 6 weeks, and do they transfer to new contexts? | Delayed post-test; held-out transfer items |
| **RQ4: Metacognition and affect** | Does Taproot reduce *confidently wrong* answers without harming confidence, motivation or anxiety? | Confidence-calibration Brier score; affect and self-efficacy survey |
| **RQ5: Teacher value** | Does the dashboard let teachers find and group their class's root misconceptions faster and more accurately than their usual methods? | Teacher time logs; agreement of teacher groupings with interview truth; interviews |

### 7.2 Design

A **randomized controlled pilot in about 6 classrooms**: two per domain, for example grade 6–7 fractions,
grade 9 physics and grade 10 biology, about 150 students in total.

- **Randomization at the student level, within each classroom**, blocked by pre-test tercile. Students
  are randomized to Taproot or business-as-usual (BAU) review of the same topic in the same week.
- **BAU** is the teacher's normal review of identical length: two 40-minute sessions of practice
  problems or a worksheet with right/wrong feedback. Both arms do individual work on a device in the
  same room at the same time, so time on task and novelty of a device are matched.
- **Why not randomize whole classrooms?** With only 6 clusters and typical achievement intraclass
  correlations of 0.10–0.25 (Hedges & Hedberg, 2007), a cluster design could detect only very large
  effects (d ≈ 1.0, see §7.3). Within-class randomization buys power. Its cost is a risk of
  contamination (students talk), which we reduce by running both arms at once and keeping repair
  content inside Taproot. A cluster-randomized trial across 40+ classrooms is the right next phase if the pilot succeeds.
- **Diagnostic-validity sub-study (RQ1).** A stratified random subsample (≈ 15 students per classroom,
  n ≈ 90) gets a 15-minute think-aloud clinical interview within 48 hours of the probe. Interviewers
  use a fixed protocol and are **blind to Taproot's diagnosis**. Two raters code each interview for
  each misconception, and we report their agreement as κ.
- **Teachers** use the dashboard in the Taproot arm only after the post-test, so they cannot change
  BAU teaching. For RQ5 each teacher first lists their class's top misconceptions from their own
  records, then does the same with the dashboard, timing both.

### 7.3 Sample size and power

- **RQ2 (primary).** About 150 students, assume 15% attrition, leaves about 128 (64 per arm). We
  analyse with ANCOVA on the pre-test, assuming pre/post R² ≈ 0.5 as is typical for concept
  inventories. At α = .05 two-sided and 80% power, the minimum detectable effect is
  **d ≈ 2.8 · √(0.5 · 2/64) ≈ 0.35**. That matches the effects of refutation-based conceptual-change
  instruction (g ≈ 0.37–0.41; Schroeder & Kucera, 2022; Danielson et al., 2025), which is the honest
  target. We do not expect, and will not claim, tutoring-sized "2-sigma" effects. Per-domain
  analyses (≈ 40 students each) are exploratory.
- **The same 150 students with classroom randomization** (6 clusters, ICC 0.15, cluster-level R² 0.5)
  would give a minimum detectable effect of about d ≈ 1.0. That is why we randomize within classrooms.
- **RQ1.** Ninety interviewed students × 7–9 misconceptions gives about 700 student–misconception
  judgments, with roughly 250 truly held at the simulated prevalences. Precision and recall near 0.8
  are then estimated to within about ±0.05–0.07 (95% CI half-width).

### 7.4 Measures

| Construct | Instrument | When |
|---|---|---|
| Conceptual understanding (primary) | Concept-inventory items aligned to Taproot's misconceptions and **never shown in Taproot**: an FCI subset for physics (Hestenes, Wells & Swackhamer, 1992), a CINS subset for biology (Anderson, Fisher & Norman, 2002), and released NAEP-style fraction, decimal, equal-sign and algebra items for math (cf. Siegler et al., 2010). Each item is scored right/wrong, and in an added reason tier for misconception signatures. | Pre, post (week 3), delayed (week 9) |
| Learning gain | Hake normalized gain ⟨g⟩ = (post − pre) / (100 − pre), class and student level, for comparison with Hake (1998): 0.23 for traditional courses, 0.48 for interactive engagement | Post, delayed |
| Misconception prevalence | Share of held-out three-tier transfer items answered with a misconception signature | Pre, post, delayed |
| Transfer | Far-transfer items in new contexts plus one written explanation, rubric-coded by blinded raters | Post, delayed |
| Metacognitive calibration | Brier score of tier-3 confidence vs fully-correct answers; rate of confidently wrong answers | Pre, post |
| Affect and motivation | Short validated self-efficacy, interest and test-anxiety scales agreed with the district; items on whether the tool felt respectful or judgmental | Pre, post |
| Diagnostic validity | Blinded clinical interviews (sub-study) | Week 1 |
| Teacher time and accuracy | Time logs; agreement of teacher-listed misconceptions with interview-based class prevalence; semi-structured interview | Week 1–3 |
| Process and fidelity | Taproot logs kept on the device: items asked, repairs completed, lab predictions changed, teach-back key ideas covered. BAU fidelity checklist | Throughout |
| Usability | System Usability Scale; completion rate within the time allowed | Post |

### 7.5 Timeline (2027)

| When | What |
|---|---|
| January | OSF pre-registration; IRB and district research approval; recruit 6 teachers; cognitive interviews on every probe item (≈ 8 students per domain) to fix wording and tags; teacher onboarding (1 h) |
| February | Consent and assent; pre-test + affect survey (25 min); randomization |
| March, weeks 1–2 | Two 40-minute review sessions per arm; clinical-interview sub-study; teacher dashboard tasks |
| March, week 3 | Post-test + survey; teacher interviews |
| May (week 9) | Delayed post-test; BAU students receive Taproot (wait-list) |
| June | Analysis, report, release of de-identified data where consent allows; fitted engine parameters published |

### 7.6 Analysis plan

- **RQ2/RQ3:** a mixed model, post ~ arm + pre-test + domain + (1 | classroom), by intention to
  treat. We report Hedges' g with 95% CIs, and Hake gains for comparability. Secondary outcomes use a Holm correction.
- **RQ1:** precision, recall, F1 and κ of Taproot's misconception flags against the interview coding,
  with CIs bootstrapped over students; a reliability diagram of P(held) against interview truth.
- **Closing the loop with the model:** we fit the engine's parameters (λ, slip, confidence tables,
  prevalences) to the pilot responses by EM over Gibbs samples, using half the classrooms. We check
  fit on the other half with posterior-predictive checks: response-class frequencies and item-level
  fit. Then we rerun this exact harness with the fitted parameters. That replaces "assumed" with
  "estimated" in §4 and directly addresses threats 1, 4 and 5.

### 7.7 Ethics and data protection

- **Approval:** university IRB (or district research board) approval before any contact. Parents
  opt in, and students give age-appropriate assent and can withdraw at any time without penalty.
  **No study activity affects grades.** BAU students get Taproot after the delayed test.
- **FERPA:** study data are education records. We work under a written agreement using FERPA's
  school-official or studies exception, and use only the data the research needs.
- **COPPA:** the math classes may include children under 13. Taproot is built for this:
  - no accounts and no tracking, and it runs entirely in the browser, with no server;
  - responses stay in the device's local storage;
  - the optional Claude features are **switched off for the pilot**, so no network calls happen and
    no student text leaves the device.
- **Data handling:** teachers export sessions under study IDs, never names. The ID key stays with
  the school. Research files are kept encrypted on school-controlled storage and deleted on a fixed
  schedule. Interview audio needs separate consent and is destroyed after de-identified transcription.
- **Care in framing:** results are shown as "ideas to grow", never as labels. Teachers are briefed
  that a misconception flag is a hypothesis to confirm in the Conflict Lab, not a verdict.

### 7.8 Pre-registered success criteria

| Area | We call it a success if… | Simulation benchmark |
|---|---|---|
| Diagnostic validity (RQ1) | Misconception precision ≥ 0.70 **and** recall ≥ 0.60 vs blinded interviews; κ ≥ 0.5; top-1 root cause confirmed for ≥ 70% of students with an interview-confirmed misconception | Precision 0.94, recall 0.93, top-1 94% (matched model); 0.83 / 0.73 / 83% when everything is mis-specified |
| Learning (RQ2) | Taproot − BAU on the post-test d ≥ 0.25 with a 95% CI excluding 0 | n/a |
| Misconceptions (RQ2/3) | ≥ 30% relative reduction in held-out misconception signatures vs BAU at post-test, with at least half of the difference retained at the delay | n/a |
| Calibration (RQ4) | Confidently wrong answers fall more in the Taproot arm than in BAU | n/a |
| No harm (RQ4) | Affect and anxiety non-inferior to BAU (margin 0.2 SD) | n/a |
| Teachers (RQ5) | Teachers name their class's top misconceptions faster and more accurately with the dashboard; ≥ 4 of 6 want to keep using it | n/a |
| Usability | ≥ 90% complete a probe and one repair in the time allowed; SUS ≥ 68 | n/a |

**Stop rule:** if interview precision is below 0.6, we do not interpret the learning outcomes as
evidence for the diagnosis. We revise items and parameters and re-pilot first.

### 7.9 Risks and mitigations

| Risk | Mitigation |
|---|---|
| Real reasoning does not match the authored tags (threat 2) | Cognitive interviews before the pilot; item analysis; drop or retag items whose reasons misbehave |
| Contamination between arms in the same room | Simultaneous sessions; repair content stays inside Taproot; we ask about sharing in the survey and run sensitivity analyses |
| Novelty effects | Both arms use a device; the delayed post-test |
| Teacher differences | Within-class randomization (each teacher serves both arms); classroom random effect |
| Small sample and attrition | Within-class design; pre-test covariate; intention-to-treat with multiple imputation; pre-registered minimum detectable effect, so a null is informative |
| Reading load and English learners | Read-aloud allowed for stems; pictorial items; reading flagged as a moderator |
| A misdiagnosis feels like a label | Warm, non-judgmental copy; flags framed as hypotheses; repair is cheap and confirmatory; affect survey monitors harm |
| Device and time constraints | Runs in the browser on school Chromebooks (the static build can also be served from the school network); a session fits in 40 minutes |

## 8. Run configuration

<!-- GEN:config:start -->
- Generated 2026-12-09 by `npm run evaluate`: 91 s wall clock, 557 CPU-seconds on 8 worker threads (wall time scales with free cores). Seed 2026; deterministic.
- 300 simulated learners per domain for the main results; 100 per domain per robustness condition; 2000 per domain per population for the answer-only population statistics; 1000 bootstrap resamples for every 95% CI (percentile, resampling learners).
- Engine: default parameters and default Gibbs budget (4 chains × 200 burn-in + 500 kept sweeps), adaptive cap 12 items, minimum 6, early stopping on.
- Adaptive stop reasons — Fractions → Algebra: max-items 86%, decisive 14% · Forces & Motion: decisive 39%, max-items 61% · Evolution by Natural Selection: decisive 74%, max-items 26%.
- **Fractions → Algebra** balanced form: `math.q.half-plus-third-vs-one`, `math.q.grids-point-3-vs-point-25`, `math.q.pens-notebooks`, `math.q.divide-48-by-4`, `math.q.shade-twelfths`, `math.q.same-solution`, `math.q.times-as-many-stickers`, `math.q.order-decimals`, `math.q.simplify-2a-3b`, `math.q.number-line-three-quarters`, `math.q.third-plus-sixth`, `math.q.cheese-price`
- **Forces & Motion** balanced form: `phys.q.toss-strobe`, `phys.q.track-exit`, `phys.q.lean-wall`, `phys.q.gravity-pull`, `phys.q.golf-top`, `phys.q.cart-forces`, `phys.q.icy-curve`, `phys.q.box-letgo`, `phys.q.spiral-tube`, `phys.q.swing-top`, `phys.q.earth-pull`, `phys.q.bullets`
- **Evolution by Natural Selection** balanced form: `bio.q.peppered-moths`, `bio.q.replica-plating`, `bio.q.frog-eggs`, `bio.q.island-lizards`, `bio.q.snail-shells`, `bio.q.compounding-edge`, `bio.q.mice-generations`, `bio.q.elephant-seals`, `bio.q.canyon-squirrels`, `bio.q.finch-beaks`, `bio.q.fluctuation-test`, `bio.q.darwin-elephants`
<!-- GEN:config:end -->

## References

Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the conceptual inventory of natural selection. *Journal of Research in Science Teaching, 39*(10), 952–978. https://doi.org/10.1002/tea.10053

Brooke, J. (1996). SUS: A "quick and dirty" usability scale. In P. W. Jordan et al. (Eds.), *Usability evaluation in industry* (pp. 189–194). Taylor & Francis.

Danielson, R. W., et al. (2025). The effectiveness of refutation text in confronting scientific misconceptions: A meta-analysis. *Educational Psychologist, 60*(1), 23–47. https://doi.org/10.1080/00461520.2024.2365628

Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. *American Journal of Physics, 66*(1), 64–74. https://doi.org/10.1119/1.18809

Hedges, L. V., & Hedberg, E. C. (2007). Intraclass correlation values for planning group-randomized trials in education. *Educational Evaluation and Policy Analysis, 29*(1), 60–87. https://doi.org/10.3102/0162373707299706

Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. *The Physics Teacher, 30*(3), 141–158. https://doi.org/10.1119/1.2343497

Peşman, H. (2005). *Development of a three-tier test to assess ninth grade students' misconceptions about simple electric circuits* [Master's thesis, Middle East Technical University].

Schroeder, N. L., & Kucera, A. C. (2022). Refutation text facilitates learning: A meta-analysis of between-subjects experiments. *Educational Psychology Review, 34*(2), 957–987. https://doi.org/10.1007/s10648-021-09656-z

Siegler, R., Carpenter, T., Fennell, F., Geary, D., Lewis, J., Okamoto, Y., Thompson, L., & Wray, J. (2010). *Developing effective fractions instruction for kindergarten through 8th grade* (NCEE 2010-4039). Institute of Education Sciences, U.S. Department of Education.

Vosniadou, S., & Brewer, W. F. (1992). Mental models of the earth: A study of conceptual change in childhood. *Cognitive Psychology, 24*(4), 535–585. https://doi.org/10.1016/0010-0285(92)90018-W

Other sources (three-tier testing, conceptual change, the protégé effect) are documented with verification notes in `docs/RESEARCH.md`. The engine's mathematics is in `docs/ENGINE.md`.
