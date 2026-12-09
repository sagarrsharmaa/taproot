# The Taproot diagnostic engine

> **In one sentence:** Taproot treats each learner as a hidden state (which concepts they have
> mastered, which misconceptions they hold), writes down how such a learner answers a
> three-tier question, and inverts that model with Gibbs sampling. It picks each next question
> to be the one expected to teach it the most about that hidden state.

Code: `src/engine/` (≈2,000 lines of dependency-free TypeScript that runs in the browser).
Tests: `src/engine/*.test.ts` (76 tests). This document is the reference for the write-up and
the Evidence page.

| Headline (simulated learners, 14-concept / 8-misconception fixture shaped like Forces & Motion) | Value |
|---|---|
| Misconception F1 after **6** items: adaptive (EIG) / content order / random order | **0.78** / 0.57 / 0.71 |
| Misconception F1 after **12** items: adaptive / content order / random order | **0.91** / 0.70 / 0.81 |
| Same, under deliberate **model mismatch** (more slips and lapses, weaker misconceptions), 6 / 12 items | **0.71 / 0.81** vs 0.55 / 0.64 (content order) |
| Brier score of misconception posteriors (lower is better): engine vs prior alone | **0.072** vs 0.241 |
| Concept-mastery accuracy (P > 0.5 vs truth) after a session | 0.875 |
| Gibbs vs exact enumeration, max abs error of any marginal (6 validation cases) | < 0.03 (typically ≈ 0.015) |
| Planted misconception recovered (P > 0.7) / learner with full mastery gets no misconception flagged | ≥ 0.8 / ≥ 0.8 of sessions (tested) |
| `diagnose()` with 12 responses, 14 concepts, 8–9 misconceptions (Node, Apple M2) | **≈ 3 ms** median (budget 60 ms) |

These come from synthetic fixtures. Real content is authored separately, and the same tests switch
on automatically for each domain once it has enough items. `npm run evaluate` produces the per-domain numbers.

---

## 1. Variables

For a domain with concepts `c ∈ C` (a prerequisite DAG) and misconceptions `m ∈ 𝓜`:

| Symbol | Meaning |
|---|---|
| `M_c ∈ {0,1}` | learner has mastered concept `c` (latent) |
| `H_m ∈ {0,1}` | learner holds misconception `m` (latent) |
| `pa(c)` | prerequisites of `c` |
| `B(c) = { m : c ∈ m.conceptIds }` | misconceptions that *block* `c` |
| `R_i = (a, r, k)` | observed response to item `i`: answer option, reason option, confidence 1–4 |
| `C_i` | concepts item `i` draws on (`conceptId` ∪ `alsoTests`) |
| `T_i` | misconceptions tagged on any option of item `i` |

With 22 hidden variables in the largest subject (14 concepts and 8 misconceptions in physics; 13 and 9 in math) there are 2²² ≈ 4.2 million joint states, too many to
enumerate in the browser. That is why we sample.

## 2. Prior: a Bayesian network over the knowledge graph

**Misconceptions** are root nodes: `P(H_m = 1) = π_m` (the literature-informed `prevalence`).

**Concept mastery** is a *noisy-AND* over prerequisites, damped by held misconceptions:

```
              ⎧ p_root                          if pa(c) = ∅
base_c(M) =   ⎨ p_base                          if every prerequisite is mastered
              ⎩ p_leak                          otherwise

P(M_c = 1 | M_pa(c), H) = base_c(M) · (κ  if ∃ m ∈ B(c) with H_m = 1,  else 1)
```

| Parameter | Value | Meaning |
|---|---|---|
| `p_root` | 0.70 | mastery of a foundational concept |
| `p_base` | 0.75 | mastery when all prerequisites are mastered |
| `p_leak` | 0.15 | "leak": mastery despite a missing prerequisite |
| `κ` (`mcPenalty`) | 0.30 | a blocking misconception cuts the mastery probability to 30% |

The joint prior factorises as `P(M, H) = ∏_m P(H_m) · ∏_c P(M_c | M_pa(c), H_B(c))`.
Mastery naturally thins out towards the canopy of the tree, so a deep concept is unlikely to be
mastered when a root is not. The misconception coupling `κ` means **one wrong idea depresses
several concepts at once**. That makes a misconception the cheapest explanation for a cluster of
failures, which is how the engine tells a root cause apart from scattered gaps.

## 3. Likelihood: how a learner answers a three-tier item

Per item, the latent state matters only through two summaries:

```
K_i = ∏_{c ∈ C_i} M_c                       (knows everything the item needs)
A_i = { m ∈ T_i : H_m = 1 }                 (held misconceptions this item can reveal)
```

The learner answers **from a misconception** with probability `λ = 0.8` if `A_i ≠ ∅` and
otherwise **from knowledge**:

```
P(R_i | K_i, A_i) = λ·[A_i≠∅] · P_mc(a) P_mc(r) ψ_mc(k)  +  (1 − λ·[A_i≠∅]) · P_K(a) P_K(r) ψ_K(k)
```

Each tier (answers, reasons) gets its own option distribution:

| Mode | Option distribution within a tier |
|---|---|
| misconception | uniform over options tagged with some `m ∈ A_i`. **If the tier has none, fall back to the knowledge model.** |
| knowledge, `K = 1` | correct w.p. `1 − slip` (slip = 0.10), else a uniform wrong option |
| knowledge, `K = 0` | guess with attraction weights: correct 1, misconception-tagged 1.5, other 1 |
| all modes | lapse floor: `P ← (1 − 0.02)·P + 0.02/n` (keeps every outcome possible, adds robustness) |

Confidence likelihoods `ψ(k)` for k = 1…4:

| Mode | ψ(1) | ψ(2) | ψ(3) | ψ(4) |
|---|---|---|---|---|
| knows (`K = 1`) | .05 | .15 | .40 | .40 |
| does not know (`K = 0`) | .35 | .35 | .20 | .10 |
| misconception-driven | .05 | .15 | .35 | .45 |

**Free-text reasons.** If `reasonId = "other"` and a misconception was detected in the text
(`reasonMisconceptionId`, from flag patterns or Claude), the reason counts as an option tagged
with that misconception. If the item lists no such reason, a virtual tagged option is added.
If nothing was detected, the reason tier is **uninformative** (its factor is 1).

**Compilation.** Because `P(R_i | ·)` depends only on `(K_i, A_i)`, every observed response
compiles once to a log-likelihood table of size `2 · 2^{|T_i|}` (usually 4–16 entries), indexed
by `(mask(A_i) << 1) | K_i`. Gibbs updates, EIG and evidence attribution are then just table lookups.

### Worked likelihood ratios

These are for a 3-option item tagged with `m` on both tiers (one tagged distractor, one plain
distractor per tier). The numbers come straight from the engine:

| Observed response | P(·∣H=1,K=0) | P(·∣H=0,K=0) | P(·∣H=0,K=1) | Reading |
|---|---|---|---|---|
| misconception answer **and** reason, "certain" (4) | 0.354 | 0.018 | 0.0012 | ≈ 19× vs a guesser: **strong evidence** |
| same, "unsure" (2) | 0.130 | 0.064 | 0.0005 | ≈ 2×: weak evidence |
| same, "just guessing" (1) | 0.052 | 0.064 | 0.0002 | 0.8×: a *guess*, not a misconception |
| fully correct, certain | 0.002 | 0.008 | 0.316 | strong evidence of mastery |

The third row is a deliberate consequence of the three-tier literature: misconceptions are
*confidently* held, so an unconfident misconception answer is read as a gap. That is also how
`classifyResponse` labels it. Confidence therefore carries real diagnostic weight.

**The false-positive trap.** On an item where `m` is tagged **only in the reason tier**, a holder
of `m` answers correctly (the knowledge model, via the fallback) but gives the `m` reason. A
"right answer, wrong reason" response then has likelihood 0.121 under `H=1` vs 0.014 / 0.020
under `H=0`: about **6–9× evidence for the misconception**, even though a traditional test marks it
correct. Content authors build these items on purpose. On items where the misconception predicts a
specific *wrong* answer, a right answer with the misconception reason is weak, ambiguous
evidence, and the model treats it that way.

## 4. Inference: Gibbs sampling

We sample `(M, H) ~ P(M, H | R)` by **systematic-scan Gibbs**. Each sweep updates every concept
(in topological order), then every misconception, drawing each from its full conditional:

```
P(v = 1 | rest) = σ( Δ_v ),   Δ_v = log P(v = 1, rest, R) − log P(v = 0, rest, R)
```

Only the factors in `v`'s **Markov blanket** contribute:

```
Δ_{M_c} = log P(M_c=1 | pa, H) − log P(M_c=0 | pa, H)                          (own prior factor)
        + Σ_{d : c ∈ pa(d)}  [ log P(M_d | pa(d) with M_c=1) − log P(M_d | pa(d) with M_c=0) ]
        + Σ_{i : c ∈ C_i}    [ log L_i(K_i | M_c=1) − log L_i(K_i | M_c=0) ]

Δ_{H_m} = logit π_m
        + Σ_{c ∈ m.conceptIds} [ log P(M_c | pa, H_m=1) − log P(M_c | pa, H_m=0) ]
        + Σ_{i : m ∈ T_i}      [ log L_i(A_i ∪ {m}) − log L_i(A_i \ {m}) ]
```

Most terms are zero and are skipped. A child `d` only "feels" `M_c` when all of `d`'s *other*
prerequisites are mastered. A concept only feels `H_m` when no *other* held misconception already
blocks it. An item only feels `M_c` when its other concepts are mastered.

**Implementation details.**
* **Incremental sufficient statistics**: the number of unmastered parents per concept, the number
  of held blockers per concept, and per response the unmastered-concept count and the `A`-bitmask.
  These are updated in O(degree) on each flip, so an update costs a handful of array reads.
* **4 chains × (200 burn-in + 500 kept sweeps)**, each started from an independent ancestral
  sample of the prior (over-dispersed starts). Seeds come from `mixSeed(seed, #responses, chain)`
  through `mulberry32`, so **the same (seed, responses) always gives the same diagnosis**.
* **Rao–Blackwellised marginals**: report the average of the conditional probabilities `σ(Δ_v)`,
  not the average of the 0/1 draws. Same expectation, much lower Monte-Carlo variance.
* **Convergence check**: Gelman–Rubin R-hat across chains (max over variables) is exposed via
  `session.posterior().rhat`. It is ≈ 1.00 on all fixtures, and tests require < 1.1.
* **Validation**: `exact.ts` enumerates all `2^V` states for small models. On six cases (a tiny
  hand-built domain with every factor type, plus random domains with 14 latent variables) the
  sampler's marginals match exact inference to within 0.03.
* **Cost**: 2,000 kept samples × 22 variables in ≈ 2–3 ms. The joint samples are **kept** and
  reused for item selection and evidence attribution.

## 5. Adaptive item selection: expected information gain

For each unanswered probe item `i`, take the outcome space `O_i` = answer × reason ×
{low confidence (1–2), high confidence (3–4)}, which is up to 32 outcomes. The score is

```
EIG(i) = Σ_v w_v · I(V; O_i) = Σ_v w_v · [ H(P(v)) − Σ_{o ∈ O_i} P(o) · H(P(v | o)) ]

with  P(o) = (1/S) Σ_s P(o | x_s),      P(v=1 | o) = Σ_s x_s[v] P(o | x_s) / Σ_s P(o | x_s)
```

Here `x_1…x_S` are the current posterior samples, `H` is binary entropy in bits, and the weights
are `w = 1.5` for misconceptions and `1` for concepts. P(v | o) is estimated by **importance
re-weighting the existing samples** by the outcome likelihood, so no MCMC runs per candidate.
`P(o | x_s)` depends only on the sample's `(K_i, A_i)` bucket, so we first aggregate samples by
bucket (counts plus per-variable sums). Each candidate then costs O(S·V + |O|·|buckets|·V). With
~25 candidates this is ≈ 2 ms.

* **Ties** (within max(0.001, 1%) bits of the best) go to items whose primary concept has not been
  probed yet, then to content order.
* `adaptive: false` asks items in content order: the fixed-form baseline. `policy: 'random'` is
  a seeded random order, the second baseline.
* `session.lastSelection()` returns the chosen item's EIG, its top target variables ("this
  question mostly tells us about *impetus* and *inertia*"), and the full candidate ranking. This
  can drive a "Why this question?" affordance.

**Why sum marginal information rather than joint entropy?** It is cheap to estimate from samples,
it decomposes per variable (so we can explain each choice), and the weights let us say what we
care about: misconceptions, the root causes, count 1.5×.

## 6. Stopping rule and certainty

* Never more than `maxItems` (default 12) or the number of probe items.
* After `minItems` (default 6), stop early if **max EIG < 0.03 bits** (no question left is worth
  asking) or if **every measurable misconception is decided** (marginal < 0.12 or > 0.88).
  *Measurable* means at least one probe item tags it. A misconception no item can reveal never
  blocks stopping.
* Early stopping applies to the adaptive policy only. The baselines always ask `maxItems`.
* `progress().certainty = 1 − mean_m H(P(H_m = 1))` over measurable misconceptions, with binary
  entropy in bits, so it runs from 0 (knows nothing) to 1 (sure about every misconception).

On the fixture, a learner with full mastery is typically released after ~8–9 items. Learners
with mixed profiles use all 12.

## 7. From posterior to diagnosis

* **Marginals**: `concepts[c] = P(M_c = 1 | R)`, `misconceptions[m] = P(H_m = 1 | R)`, for every
  concept and misconception in the domain. A misconception that was never probed stays near its
  prior. The UI should make claims from `rootCauses`, not from raw marginals.
* **Root causes** (each must have `P ≥ 0.5`):
  * **Misconception** `m`: `P(H_m) ≥ 0.5` **and** at least one answered item tags `m`. We never
    diagnose a misconception from the prior alone.
  * **Frontier gap** `c`: `P(M_c) < 0.4`, every prerequisite has `P ≥ 0.6` (so this is the
    *deepest* missing piece, not a symptom further up the tree), there is direct evidence (an
    answered item draws on `c`) or downstream evidence (an answered item draws on something that
    depends on `c`), and no held misconception (`P ≥ 0.5`) blocks `c` (if one does, the
    misconception *is* the explanation). Its probability is `1 − P(M_c)`.
* **Impact**: `blocks` = target concepts ∪ everything downstream of them (for a gap: `c` ∪ downstream).
  **Score** = `P × (1 + |blocks|)`, sorted descending. This drives "fixing this unlocks N concepts":
  a likely misconception or gap near the roots outranks a slightly likelier one in the canopy.
* **Evidence**: for each response `j` touching variable `v`, the mean log-likelihood ratio over
  posterior samples is
  `LLR_j(v) = E[ log P(r_j | v=1, rest) − log P(r_j | v=0, rest) ]`.
  The top three supporting items are listed (positive LLR for a misconception, negative for a gap).
  For gaps, any free slots go to downstream items that were answered wrongly.
* **Three-tier statistics** (model-free, exactly as in `types.ts`): `classified`
  (mastery / fragile / false-positive / misconception / gap); `traditionalScore` (tier-1 accuracy);
  `understandingScore` (answer *and* reason right); `falsePositives`; per-confidence `calibration`
  bins; and `calibrationError`, the Brier score of stated confidence mapped as
  {1: .25, 2: .50, 3: .75, 4: .95} against "fully correct".

## 8. Simulated learners: the same generative model, run forwards

* `sampleStudentProfile(domain, rng, params?, given?)` draws ground truth by ancestral sampling
  (misconceptions, then concepts in topological order). Given misconceptions, mastery is drawn
  from `P(M | H)`. Given mastery, misconceptions are drawn **exactly** from `P(H | M)` by
  enumeration.
* `createSimulatedStudent(domain, {id, name, seed, misconceptions?, mastered?, params?})`:
  `respond(item)` samples `(mode, answer, reason, confidence)` from §3, plus a plausible `timeMs`.
  Each `(student, item)` pair has its own random stream, so a learner answers an item the same way
  whatever order it is asked in. Policies are therefore compared on identical learners (common
  random numbers).
* `runSimulatedSession(domain, student, opts)` returns `{ responses, diagnosis, trace, stopReason }`.
  `trace[t]` holds the posterior misconception and concept marginals, the certainty, and the EIG
  after `t` answers. Use it for recovery curves.
* `simulateClass(domain, n = 28, seed = 7)` builds a realistic class for the teacher dashboard,
  with **correlated** profiles:
  a per-student ability factor (raises mastery, lowers misconception odds); a class-wide
  misconception "climate"; peer groups that share misconceptions; and individual carefulness
  (slip), misconception grip (λ) and confidence style (over- or under-confident). Names are drawn
  from a pool of 80 first names from many cultures. **The engine diagnoses everyone with its
  default parameters and never sees the individual ones**, so the dashboard shows honest,
  imperfect inference (class-level root-cause precision ≈ 0.94, recall ≈ 0.89). Results are memoised.

## 9. Design choices

| Choice | Why |
|---|---|
| Binary latent variables, noisy-AND | Interpretable ("mastered or not"), matches how teachers talk, and makes exact validation possible on small graphs. |
| Misconceptions as separate latent causes coupled to concepts | A misconception is not just "missing knowledge". It is a *competing* idea that generates specific wrong answers. Coupling via `κ` lets one misconception explain failures across several concepts. |
| Mixture likelihood with a fallback per tier | Holders of a misconception answer from it *when the item can reveal it*. On reason-only traps they get the answer right and the reason wrong, which is exactly the false positive Taproot exists to catch. |
| Confidence in the likelihood **and** in EIG | Confidence separates "confidently wrong" (misconception) from "guessing" (gap), the core idea of three-tier diagnosis. |
| Lapse floor | No response is ever impossible, so a typo-like click cannot produce a degenerate posterior, and the model tolerates mismatch (§10). |
| Gibbs + Rao–Blackwellisation | Exact inference is impractical at 2²² states. Gibbs is simple, deterministic with a seed, and quick: ~3 ms, which leaves room to run inference after every answer. |
| EIG by importance re-weighting | Reuses the posterior samples, so no extra MCMC per candidate; adaptive selection costs ≈ 2 ms. |
| Root causes require direct evidence and frontier position | We would rather say less than claim a misconception from the prior or blame a symptom instead of its root. |

## 10. Robustness and limitations

* **Model mismatch.** The recovery tests also run simulated learners whose behaviour differs from
  the engine's assumptions (λ 0.6 instead of 0.8, slip 0.18, lapse 0.05, stronger guessing
  attraction, higher leak). Adaptive selection still beats both baselines, and F1 after 12 items
  is 0.81. Real learners will differ in other ways, and every parameter is exposed
  (`DEFAULT_PARAMS`, `params` overrides) so it can be fitted once real response data exists
  (e.g. EM over Gibbs samples).
* **Parameters are literature-informed defaults, not fitted.** Prevalences come from the content
  (research-based). `λ`, `slip`, `κ` and the confidence tables are plausible values, not
  estimates. Calibration claims hold *under the model*; with real data the right next step is
  parameter fitting plus posterior-predictive checks.
* **One confident slip is strong evidence.** Under the model a confident two-tier misconception
  signature is ~20× evidence, so a learner who truly understands but double-slips can be flagged
  (≈ 10% of full-mastery sessions on the fixture). The repair flow (lab → explain → transfer
  check) is cheap and confirmatory, so the cost of such a false alarm is low.
* **Binary mastery** ignores partial understanding. "Fragile" knowledge appears only through the
  confidence tier and the model-free classification.
* **Independence across items** given the latent state. Item-specific effects (wording,
  representation) are not modelled; content quality matters.
* **Coverage limits identifiability.** With 12 items for 7–9 misconceptions, each misconception
  gets 1–2 items on average. Misconceptions with fewer tagged items, or whose items also look like
  another misconception, are harder to separate (see the per-misconception spread in the recovery tests).
* **Myopic selection.** EIG is greedy (one step ahead). Non-myopic policies are possible but were
  not needed: greedy EIG already improves F1 by +0.21 at 6 items over the content order.

## 11. API cheat-sheet (for integrators)

```ts
import { createSession, diagnose, simulateClass } from '../engine';

const s = createSession(domain, { seed });          // adaptive; { adaptive: false } = fixed order
s.nextItem();                                       // Item | null (null = stopping rule fired)
s.record(response);
s.progress();                                       // { answered, max, certainty }
s.diagnosis();                                      // Diagnosis (types.ts)
// engine extras (optional):
s.lastSelection();  // { itemId, eig, targets: [{kind, id, gain}], ranking, stopReason? }
s.posterior();      // { concepts, misconceptions, rhat, ms }
s.finished;         // true once nextItem() returned null

diagnose(domain, responses, { seed });              // same result as the session for the same seed
```

`EngineOptions` (a superset of `SessionOptions`): `params`, `inference`, `policy`
(`'eig' | 'fixed' | 'random'`), `eigThreshold`, `decisiveBand`, `earlyStop`,
`misconceptionWeight`, `eigUsesConfidence`. Validation helpers: `exactMarginals`,
`src/engine/fixtures.ts` (`tinyDomain`, `forcesFixture`, `randomDomain`).
