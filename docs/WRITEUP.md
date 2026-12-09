# Taproot

### Grades show the leaves. Taproot finds the roots.

**Prototype:** https://sagarrsharmaa.github.io/taproot/ · **Code:** https://github.com/sagarrsharmaa/taproot · **Demo video:** https://drive.google.com/file/d/1uL2oHnXvF_q9Fr56XXDnHg11YFsQ8Vmx/view?usp=drive_link

**ConstructEd 2026.** Tracks: App/Software Development; Machine Learning/AI Workflow. Themes: Understand & Diagnose (primary), Explain & Explore, Support & Empower.

![Taproot's landing page: "Grades show the leaves. Taproot finds the roots." beside a seedling with a 9/10 quiz score above the soil line and the root system a grade never sees below it](img/landing.png)

**TL;DR.** Report cards count right answers. They cannot see why a student chose them. Taproot asks three things per question: the answer, the reason, and how sure the student is. Bayesian networks over 38 prerequisite concepts and 24 documented misconceptions in three subjects turn those answers into a diagnosis, choosing each next question to be as informative as possible. Within 12 questions it shows Grade vs. Understanding, ranks the root misconceptions by what they block, and repairs the top one: a predict-first Conflict Lab, a bridging analogy, a fresh transfer question, then teaching Sprout, a seedling who holds the misconception. Teachers see hidden strugglers and ready-made groups. No accounts; Claude is optional. Tested on 900 simulated learners; classroom pilot planned.

**The 3-minute judge tour**

1. **Landing:** play "Two students, same score".
2. **See a sample report:** a real engine diagnosis of a simulated learner, with the hidden misconceptions it recovered.
3. **Repair root #1:** predict, run the Conflict Lab, explain; then a bridge and a fresh question.
4. **Teach Sprout** until it flowers.
5. **For teachers:** hidden strugglers and smart groups.
6. **How it works:** the engine, live, and the evaluation.

---

## 1. The problem: right answers, wrong reasons

**Grades and readiness have come apart.** Between 2010 and 2021, the average GPA of ACT-tested students rose from 3.22 to 3.39 while their average ACT score fell from 21.0 to 20.3 (Sanchez & Moore, 2022). ACT estimates that 28% of 2023–24 ACT-tested graduates had grades more than one standard deviation above their test scores, up from about 9% a decade earlier; studies it cites found such students tend to earn lower first-year college GPAs (Sanchez, 2026). On NAEP 2024, only 33% of twelfth graders were academically prepared for entry-level college math (National Assessment Governing Board, 2025).

**The gap starts at a single question.** On Peşman's (2005) three-tier circuits test, 124 ninth graders looked 48% correct when only answers counted and 31% correct once the reason had to be right too. About a third of the correct answers were right for the wrong reason.

**The wrong reasons are misconceptions:** sensible everyday ideas, like "motion needs a force" or "longer decimals are bigger", that fail in science and math. They survive instruction: 14 traditional physics courses (2,084 students) averaged a normalized gain of 0.23 on conceptual tests, against 0.48 for 48 interactive-engagement courses (4,458 students) (Hake, 1998). They persist: after a year of college biology, 70% of students in an active-learning class and 86% in a traditional one still used at least one natural-selection misconception (Nehm & Reilly, 2007). And they sit at the roots: fifth-grade knowledge of fractions and division predicted high-school algebra 5–6 years later, controlling for other math knowledge, IQ, working memory, and family income and education (Siegler et al., 2012).

**Why now: AI has made right answers free.** More than half of U.S. teens (54%) have used chatbots for schoolwork (Pew Research Center, 2026). In a field experiment with nearly 1,000 Turkish high-school students, unguarded GPT-4 raised practice grades by 48%, yet once access was removed those students scored 17% lower than students who never had it; a hint-only tutor mostly avoided the harm (Bastani et al., 2025).

**Two students, same score.** Picture Sam and Priya, who both score 9/10 on a decimals quiz. Both say 0.5 is larger than 0.45, and both are certain. Sam reasons that 0.5 is 50 hundredths, more than 45; Priya, that shorter decimals are bigger. A week later the quiz compares 0.4 and 0.65, and Priya picks 0.4 by the same rule that earned her full marks. The grade noticed only when the misconception broke.

**Why existing tools miss it.** Multiple-choice scoring never sees the reason; such tests "overestimate the proportion of students who have the correct qualitative understanding" (Peşman, 2005). Adaptive practice usually models skill mastery (Corbett & Anderson, 1994; Doignon & Falmagne, 1985), so a wrong answer means "practice more", when a confident misconception must be confronted. Chatbots hand over answers. Concept inventories diagnose well, but they are long, on paper, and stop at diagnosis.

**Who is hurt:** confident students with good grades and wrong ideas, who find out in the next course; strugglers whose practice fails because a misconception blocks a foundation; and teachers, who cannot interview every student, although teachers who can identify the popular wrong answer achieve much larger gains (Sadler et al., 2013).

## 2. Inspiration

In 1990, after reading Hestenes, Eric Mazur gave a conceptual test to his own Harvard students. One asked: "How should I answer these questions — according to what you taught me, or how I usually think about these things?" Two-thirds turned out to be "modern Aristotelians". Mazur: "The students did well on textbook-style problems. They had a bag of tricks, formulas to apply. But that was solving problems by rote." (Lambert, 2012). His Peer Instruction then lifted the course's normalized gain from 0.25 (1990) to 0.49 (1991) and 0.74 (1997) (Crouch & Mazur, 2001).

Concept inventories made misconceptions measurable (Hestenes et al., 1992; Anderson et al., 2002); two-tier tests added "why" (Treagust, 1988) and three-tier tests "how sure" (Hasan et al., 1999; Caleon & Subramaniam, 2010). We wanted that power without the paper, and with repair after diagnosis. Hence the name: a taproot is the main root everything else grows from, the way algebra grows from fractions.

## 3. What Taproot does

In at most 12 questions, Taproot traces what lies under a learner's answers, then repairs the most important root. The repair follows Posner et al.'s (1982) conditions for conceptual change: dissatisfaction (the lab), intelligibility (the bridge), plausibility (explaining) and fruitfulness (transfer).

**1. Three-tier probe.** Each question asks for an answer, a reason (or the learner's own words) and confidence, from "Just guessing" to "Certain", with no right/wrong feedback mid-probe. Tiered tests separate understanding from guesses and confident misconceptions (Peşman & Eryılmaz, 2010), and inaccurate self-evaluations undermine learning (Dunlosky & Rawson, 2012).

![The three-tier probe: a Forces & Motion question with answer options, possible reasons, and a four-step confidence scale from "Just guessing" to "Certain"](img/probe.png)

**2. Bayesian diagnosis.** After each answer, a Bayesian network over the subject's prerequisite map updates every concept and misconception, then picks the most informative next question (Conati et al., 2002; Lindley, 1956), stopping as soon as it is confident: after 6 to 12 questions, 10.7 on average in simulation.

**3. Grade vs. Understanding.** The report opens with the reveal ("Your grade says 67%. Your roots say 50%.") and names the gap: right answer, wrong reason. Every answer falls into one of five types, from solid understanding to confident misconception. Root causes are ranked by likelihood and by how many concepts they block; the taproot tree shows each rotten root beneath what it holds back; a calibration panel compares confidence with accuracy.

![The report's Grade vs. Understanding hero: a traditional score beside a lower understanding score, with the gap labeled "Right answer, wrong reason"](img/report.png)

![The taproot tree: foundational concepts as roots below the soil line, advanced ideas above it, mastery rings on every concept, and red marks on the two root causes the engine ranked](img/tree.png)

**4. Conflict Lab.** The learner locks in a prediction, runs an interactive simulation, compares "You predicted" with "The experiment showed", and explains the difference. In "One shove on perfect ice", many learners predict the puck slows down. It never does. Prediction is the active ingredient: students who passively watched demonstrations understood no better than those who saw none (Crouch et al., 2004; White & Gunstone, 1992).

![A Conflict Lab: the learner's locked-in prediction beside the simulation's result for a puck shoved across frictionless ice](img/lab.png)

**5. Bridging analogy** from an intuition that is already right: a pizza shared by 6 or by 8 friends (bigger denominator), a hand pressing a spring (tables push back), a balance scale (the equals sign) (Clement, 1993).

**6. Transfer check.** A fresh question in a new context, passed only with the right answer, the right reason and no sign of the misconception. Testing produces learning that transfers (d = 0.40; Pan & Rickard, 2018).

**7. Teach Sprout.** Sprout, a curious seedling, still believes the misconception. It asks questions, pushes back, and grows a stage for each key idea the learner explains, until it flowers; stuck learners get a hint, then a fill-in-the-blank. The AI asks; the learner thinks. Students work harder for a protégé (Chase et al., 2009), and teaching after preparing has a meta-analytic effect of g = 0.56 (Kobayashi, 2019).

![Teach Sprout: a chat with a seedling avatar, a checklist of key ideas taught, and Sprout in flower after the last idea](img/sprout.png)

**For teachers.** Students export a report file; teachers import the class's files, which stay in that browser tab. A demo class of 28 simulated learners, diagnosed by the real engine, shows a grade-vs-understanding scatter marking *hidden strugglers* (grade ≥ 70% while holding a misconception), the most common roots, and *smart groups*, each with a copyable 15-minute plan (Conflict Lab → bridge → two transfer questions → exit-ticket teach-back).

![The teacher dashboard: a simulated class of 28 with average grade vs. average understanding, hidden strugglers, false positives, and an honesty check against the learners' true misconceptions](img/teacher.png)

| Subject | Level | Concepts | Misconceptions | Items (probe + transfer) | Labs | Example misconception |
|---|---|---:|---:|---:|---:|---|
| Fractions → Algebra | Grades 4–9 | 13 | 9 | 30 + 10 | 6 | "Bigger denominator, bigger fraction" |
| Forces & Motion | Grades 8–12 | 14 | 8 | 30 + 13 | 6 | "Motion needs a force (impetus)" |
| Evolution by Natural Selection | Grades 7–12 | 11 | 7 | 29 + 8 | 5 | "Organisms get traits because they need them" |
| **Total** | | **38** | **24** | **120** | **17** | |

## 4. What's new

1. **Right answer, wrong reason, made visible and measured**, per student and per class.
2. **Root causes ranked by downstream impact.** Misconceptions are explicit hidden causes coupled to the concepts they block, so one idea can explain four gaps; knowledge tracing and knowledge spaces model mastery only. To our knowledge, no prior system combines three-tier evidence with a prerequisite Bayesian network in an offline, in-browser tool.
3. **Diagnosis wired into repair:** every root links to its lab, bridge, transfer items and Sprout dialogue.
4. **An inverted AI tutor.** Sprout holds the misconception and the learner teaches; Claude, when on, is told never to lecture or state a key idea: Bastani et al.'s guardrail, by design.
5. **Labs are models, not animations.** In the crash lab, equal and opposite forces emerge from one spring contact; evolution labs never change an individual or pass on an acquired trait, and tests enforce it.
6. **Private by architecture, not by policy.** No accounts, server or analytics; sessions stay in the browser, so there is nothing to breach centrally, which matters under FERPA and the amended COPPA Rule (Federal Trade Commission, 2025). AI is optional, with the user's own key, and the app is free to run on any device with a modern browser.

## 5. How we built it

Taproot is a static web app (React 19, strict TypeScript, Vite) with no backend.

```
 Content: 3 subjects · 38 concepts · 24 misconceptions · 120 items · 17 labs
     │
     ▼
 Three-tier probe ◄───── next question (expected information gain) ─────┐
 answer · reason · confidence                                           │
     │                                                                  │
     └───── each answer ─────► Bayesian engine (Gibbs sampling, ≈3 ms) ─┘
                                        │
                                        ▼ stops when confident (≤ 12 questions)
 Report: Grade vs. Understanding · ranked roots · taproot tree
     │                                         │
     ▼                                         ▼
 Repair: Conflict Lab → bridge →          Export file ──► Teacher dashboard
         transfer → teach Sprout                          (local import)
     ┊
     ┊ optional: the learner's own Anthropic API key
     ▼
 Claude: Sprout replies, free-text reasons (structured outputs; any error → offline)

 Everything runs in the browser. State lives in localStorage. No server, accounts or tracking.
```

**The engine.** Each subject is a map of 11–14 concepts with prerequisite arrows and 7–9 misconceptions linked to the concepts they block. Every concept and misconception is a hidden yes/no variable: 22 in the largest subject, about 4.2 million joint states.

```
Prior: noisy-AND over prerequisites, damped by held misconceptions (coupling κ = 0.30)
  P(M_c = 1 | parents, H) = base_c × (0.30 if a held misconception blocks c, else 1)
  base_c = 0.70 for a root concept, 0.75 if all prerequisites are mastered, 0.15 otherwise

Likelihood: a holder answers from the misconception with probability λ = 0.8
  P(R_i | K_i, A_i) = λ[A_i≠∅]·P_mc(a)P_mc(r)ψ_mc(k) + (1 − λ[A_i≠∅])·P_K(a)P_K(r)ψ_K(k)

Next question: expected information gain, misconceptions weighted w = 1.5
  EIG(i) = Σ_v w_v [ H(P(v)) − Σ_o P(o) H(P(v | o)) ]

Root-cause ranking:  score = P(cause) × (1 + number of concepts it blocks)
```

Here *a*, *r* and *k* are the answer, reason and confidence; K_i is whether the learner knows everything item *i* needs; A_i is the set of held misconceptions it can reveal; ψ is a confidence profile. A misconception's answer and reason marked "Certain" is about 19 times likelier from a holder than from a guesser; marked "Just guessing", it reads as a gap. A right answer with the misconception's reason, on a trap item, is 6–9× evidence for it.

Gibbs sampling (Geman & Geman, 1984) runs 4 chains × (200 burn-in + 500 kept sweeps) in about 3 ms, within 0.03 of exact enumeration on test models. After at least 6 questions, the engine stops when no question is worth 0.03 bits or every measurable misconception is below 0.12 or above 0.88. A root cause needs P ≥ 0.5 *and* direct evidence. Details: [ENGINE.md](ENGINE.md).

**Content.** Each subject went through a literature-based taxonomy, authoring (every wrong answer and reason tagged with the misconception that produces it), an adversarial reviewer agent, and a validator. Reviewers found 141 failures in the detection patterns (75 in math, 47 in biology, 19 in physics), plus a negation bug that flagged "Heavy things do not fall faster" as the misconception it denies; every pattern harness now passes. They also fixed science errors and test-taking cues: in biology, "never pick the longest option" had become a reliable trick, so about 60 options were rewritten. The validator checks structure, an acyclic prerequisite graph, coverage and pattern safety, and warns on answer-position and length bias: 0 errors, 0 warnings.

**Seventeen Conflict Labs** cover 20 of the 24 misconceptions:

| Subject | Labs |
|---|---|
| Forces & Motion | One shove on perfect ice · The fan cart · Truck vs. car · The drop tower · Straight up, straight down · Let go of the string |
| Fractions → Algebra | Which piece is bigger? · Half a bar plus a third · Zoom into the decimals · Shrink or stretch? · Same shape, bigger picture · Keep it level |
| Evolution | Beetles on the bark · Five islands, one direction · Stretched necks & cut tails · The velvet stamp · Tree, not ladder |

**The AI layer.** Everything works without an API key: offline, Sprout is a deterministic dialogue manager with negation-aware detection of key ideas, and 268 tests show all 24 misconceptions can be taught to completion. With the learner's own key, Sprout's replies and free-text reasons go to Claude (default `claude-opus-5-5`) straight from the browser, with structured outputs, a 20-second deadline and silent offline fallback. Learner text is treated as data; names and session IDs are never sent.

**A human-directed team of agents.** A manager agent, directed by a human, coordinated about two dozen specialized Claude Code agents (subject authors and adversarial reviewers, engine, six lab builders, interface, AI layer, research verification, evaluation, QA, writing), working in parallel from written contracts on file ownership and acceptance criteria ([CONTRACTS.md](CONTRACTS.md)). Every research number was checked against a primary or official source ([RESEARCH.md](RESEARCH.md)). Gates kept parallel work honest: 556 tests, the validator, strict type-checking, and tests before every deploy. The method is reproducible: contracts first, adversarial review, automated gates, and a human deciding what matters.

## 6. Evaluation

**What we claim.** Given its model, the engine recovers which misconceptions a learner holds from at most 12 three-tier answers, with calibrated probabilities; adaptive questioning beats fixed forms; and both survive deliberate violations of its assumptions. **Not claimed:** that Taproot improves learning or matches real students' thinking. No real students have used it yet; Section 7 is how we will find out.

**Method.** For each subject, 300 simulated learners (900 in total, seed 2026) were drawn from the engine's generative model, so their true misconceptions are known. Each met four question policies on identical answers: Taproot's adaptive selection, content order, random order, and a coverage-balanced fixed 12-item form (the fair "traditional test"). A misconception counts as found at P(held) ≥ 0.5; intervals are 95% bootstrap CIs. `npm run evaluate` reproduces everything ([EVALUATION.md](EVALUATION.md)).

| Mean of three subjects | Taproot | Comparison |
|---|---:|---|
| Misconception F1 after 8 questions | **0.88** | 0.84 balanced form · 0.80 random · 0.70 content order |
| Final precision · recall | **0.94 · 0.93** | after 10.7 questions on average (cap 12) |
| Top-ranked root cause truly held | **94%** | 57% for "always name the most common misconception" |
| Correlation with true understanding (same 12 answers) | **r = 0.68** | r = 0.48 for the right/wrong score |
| Brier score of misconception probabilities (lower is better) | **0.047** | 0.239 from prevalence alone; calibration error 0.012 |
| Correct answers given for a wrong reason (*simulated taught class*) | 38% | 60% before instruction |
| Hidden strugglers (*simulated taught class*) | 5% of holders | Taproot flags a misconception they truly hold in 89% |

| Per subject | Fractions → Algebra | Forces & Motion | Evolution |
|---|---:|---:|---:|
| Final misconception F1 [95% CI] | 0.90 [0.88, 0.91] | 0.95 [0.94, 0.96] | 0.96 [0.95, 0.97] |
| Adaptive − balanced form, F1 after 8 [95% CI] | +0.04 [+0.02, +0.06] | +0.02 [+0.01, +0.04] | +0.06 [+0.03, +0.08] |
| r with truth, Taproot vs. right/wrong [CI of difference] | 0.83 vs. 0.65 [+0.13, +0.23] | 0.59 vs. 0.40 [+0.12, +0.29] | 0.62 vs. 0.38 [+0.16, +0.34] |

Each layer adds signal: mean correlation with true understanding is 0.48 for right/wrong answers, 0.57 when the reason must also be right, 0.68 for Taproot's posterior, and 0.81 when Taproot also picks the questions. The simulated false-positive share (31–45% by subject) is close to Peşman's real-classroom third.

**Robustness.** To avoid a circular test, we broke the engine's assumptions in nine ways (100 learners per subject each; F1 after 8 questions):

| Condition | Taproot | Best baseline |
|---|---:|---:|
| Matched model | 0.88 | 0.84 |
| Weaker misconception grip (λ 0.6) | 0.79 | 0.75 |
| Stronger grip (λ 0.95) | 0.92 | 0.90 |
| Careless knowers (slip 0.2) | 0.87 | 0.84 |
| Flatter confidence | 0.85 | 0.81 |
| 10% random responders | 0.84 | 0.81 |
| Heterogeneous items | 0.86 | 0.83 |
| Shifted population | 0.86 | 0.85 |
| Realistic taught class | 0.90 | 0.84 |
| Everything at once | 0.74 | 0.69 |

No single mismatch costs more than 0.09 F1, and on average adaptive leads every baseline in every condition. Failure is safe: at λ = 0.6, recall falls from 0.93 to 0.80 while precision holds at 0.90, so the engine misses misconceptions rather than inventing them. Calibration degrades first, so a flag can be trusted, but an all-clear means "probably".

**Caveats.**

- **Content order is a weak baseline.** Against the balanced form, adaptivity's edge is small (+0.02 to +0.06 F1), though statistically clear, and it is no better at top-1 root cause.
- **Same model family.** Mismatch tests reduce, but cannot remove, the circularity of simulating from the engine's own model; real students may blend old and new ideas (Vosniadou & Brewer, 1992).
- **Unfitted parameters.** The report shows likelihoods as percentages; the pilot will show them qualitatively until parameters are fitted.
- **Hard pairs.** "Shorter decimals are larger" and "Join everything into one term" have the lowest recall (0.74); items that split them from their siblings are the cheapest fix.
- **Simulated classes.** False-positive and hidden-struggler shares come from a simulated taught class.

**Software quality.** 556 automated tests (21 files, including 268 teach-back tests) and a clean validator. QA agents ran 18 Playwright persona journeys on desktop and phone with 0 problems, played all 17 labs in 68 runs checking on-screen numbers by hand (a 20 m drop takes 2.019 s), and fixed 35 defects in labs, accessibility and performance, including WCAG AA contrast, a skip link and focus rings. First-load JavaScript halved to about 300 KB (under 100 KB gzipped).

![The How it works page: evaluation results on simulated learners above the misconception-recovery curves for adaptive, random and content-order questioning](img/evidence.png)

## 7. Plan

**Classroom pilot, spring 2027, pre-registered on OSF.**

- **Questions.** RQ1, validity against blinded clinical interviews (precision, recall, Cohen's κ); RQ2, concept-inventory gains against an equal-length business-as-usual (BAU) review; RQ3, durability and transfer at 6 weeks; RQ4, fewer confidently wrong answers without harm to affect; RQ5, faster, more accurate teacher grouping.
- **Design.** About 6 classrooms (two per subject, e.g. grades 6–7 fractions, grade 9 physics, grade 10 biology) and about 150 students, randomized within class, blocked by pre-test tercile; BAU is two 40-minute sessions of usual review on devices at the same time. About 90 students get a 15-minute think-aloud interview within 48 hours from blinded interviewers, coded by two raters.
- **Measures.** Unseen inventory items (FCI and CINS subsets, NAEP-style math), Hake gain, a delayed test at week 9 (six weeks after the post-test), transfer, calibration, affect, teacher time and the System Usability Scale (SUS).
- **Power.** About 128 students after attrition, with pre-test ANCOVA (R² ≈ 0.5), can detect d ≈ 0.35, in line with refutation-based instruction (g ≈ 0.37–0.41; Schroeder & Kucera, 2022; Danielson et al., 2025). Randomizing whole classrooms could detect only d ≈ 1.0. For RQ1, about 700 judgments give precision and recall within ±0.05–0.07.
- **Timeline.** January: pre-registration, ethics approval, recruitment, cognitive interviews on every item. February: consent, pre-test, randomization. March: sessions, interviews, post-test. May: delayed test, then BAU students get Taproot. June: analysis; fitted parameters published.
- **Analysis.** Mixed models by intention to treat, Hedges' g, Holm correction; parameters fitted on half the classrooms, checked on the other half, and the evaluation rerun.
- **Ethics.** IRB approval; parental opt-in, student assent and withdrawal; no effect on grades; a FERPA agreement; study IDs, never names; Claude off, so no student text leaves the device.
- **Success criteria.** Precision ≥ 0.70 and recall ≥ 0.60 against interviews, κ ≥ 0.5, top-1 root cause confirmed for ≥ 70%; learning d ≥ 0.25 with a CI excluding zero; ≥ 30% fewer misconception signatures than BAU, half retained at week 9; affect within 0.2 SD of BAU; ≥ 4 of 6 teachers want to keep it; ≥ 90% completion; SUS ≥ 68. **Stop rule:** below 0.6 interview precision, learning results are not read as support for the diagnosis; we revise and re-pilot.

| When | Roadmap |
|---|---|
| 3 months | Teacher authoring tool: AI-assisted misconception mining from free-text reasons, gated by expert review and the validator; items that split the hardest pairs; a service worker for offline install. |
| 6 months | Item calibration on pilot data (slip, guessing, λ); export to learning management systems; more subjects. |
| 12 months | Multilingual content; accessibility beyond WCAG AA; a cluster-randomized trial if the pilot succeeds. |

| Risk | Mitigation |
|---|---|
| A misdiagnosis labels a learner | Tentative, respectful wording; no effect on grades; a wrong flag costs one easy lab; pilot stop rule |
| Content errors | Sourced taxonomy, adversarial review, validator, cognitive interviews |
| AI safety | Off in the pilot; Sprout never gives answers; learner text treated as data; silent fallback |
| Equity | Free, no accounts, any modern browser, under 100 KB gzipped first load, phone layout, WCAG AA contrast |

**Sustainability.** Free and open source (MIT). A static site costs almost nothing to host and has no per-student fees; AI costs fall only on whoever adds a key. A new subject is a typed content file that must pass the validator, so teachers and researchers can contribute under expert review.

## 8. Challenges and lessons

- **Free text is hard.** "2/5 > 1/5 because 2 > 1" set off the add-the-tops detector; "Heavy things do not fall faster" was flagged as the misconception it denies. Negation-aware patterns, a question guard and adversarial test sentences fixed both.
- **Equal and opposite, for real.** Two drawn arrows teach nothing to a student who believes the truck pushes harder, so the crash lab derives both forces from one spring contact.
- **"99% mastered, but blocked."** A concept could look almost certainly mastered while its blocking misconception was also likely. We now report *rooted*: mastered and not undermined by a coupled misconception, from joint samples.
- **Honest baselines.** Against content order, adaptivity looked 0.18 F1 better; a balanced form cut that to 0.02–0.06. We lead with the smaller number.
- **Which classroom?** Before instruction almost nobody scores 70% while holding a misconception, so hidden strugglers are a taught-class problem; we simulated a taught class and labeled those numbers.

## 9. References

Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the conceptual inventory of natural selection. *Journal of Research in Science Teaching, 39*(10), 952–978. https://doi.org/10.1002/tea.10053

Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *Proceedings of the National Academy of Sciences, 122*(26), e2422633122. https://doi.org/10.1073/pnas.2422633122

Caleon, I., & Subramaniam, R. (2010). Development and application of a three-tier diagnostic test to assess secondary students' understanding of waves. *International Journal of Science Education, 32*(7), 939–961. https://doi.org/10.1080/09500690902890130

Chase, C. C., Chin, D. B., Oppezzo, M. A., & Schwartz, D. L. (2009). Teachable agents and the protégé effect: Increasing the effort towards learning. *Journal of Science Education and Technology, 18*(4), 334–352. https://doi.org/10.1007/s10956-009-9180-4

Clement, J. (1993). Using bridging analogies and anchoring intuitions to deal with students' preconceptions in physics. *Journal of Research in Science Teaching, 30*(10), 1241–1257. https://doi.org/10.1002/tea.3660301007

Conati, C., Gertner, A., & VanLehn, K. (2002). Using Bayesian networks to manage uncertainty in student modeling. *User Modeling and User-Adapted Interaction, 12*(4), 371–417. https://doi.org/10.1023/A:1021258506583

Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction, 4*(4), 253–278. https://doi.org/10.1007/BF01099821

Crouch, C. H., & Mazur, E. (2001). Peer Instruction: Ten years of experience and results. *American Journal of Physics, 69*(9), 970–977. https://doi.org/10.1119/1.1374249

Crouch, C., Fagen, A. P., Callan, J. P., & Mazur, E. (2004). Classroom demonstrations: Learning tools or entertainment? *American Journal of Physics, 72*(6), 835–838. https://doi.org/10.1119/1.1707018

Danielson, R. W., Jacobson, N. G., Patall, E. A., Sinatra, G. M., Adesope, O. O., Kennedy, A. A. U., Bhat, B. H., Ramazan, O., Akinrotimi, B., Nketah, G., Jin, G., & Sunday, O. J. (2025). The effectiveness of refutation text in confronting scientific misconceptions: A meta-analysis. *Educational Psychologist, 60*(1), 23–47. https://doi.org/10.1080/00461520.2024.2365628

Doignon, J.-P., & Falmagne, J.-C. (1985). Spaces for the assessment of knowledge. *International Journal of Man-Machine Studies, 23*(2), 175–196. https://doi.org/10.1016/S0020-7373(85)80031-6

Dunlosky, J., & Rawson, K. A. (2012). Overconfidence produces underachievement: Inaccurate self evaluations undermine students' learning and retention. *Learning and Instruction, 22*(4), 271–280. https://doi.org/10.1016/j.learninstruc.2011.08.003

Federal Trade Commission. (2025). Children's Online Privacy Protection Rule. *Federal Register, 90*(76), 16918–16983. https://www.govinfo.gov/content/pkg/FR-2025-04-22/html/2025-05904.htm

Geman, S., & Geman, D. (1984). Stochastic relaxation, Gibbs distributions, and the Bayesian restoration of images. *IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-6*(6), 721–741. https://doi.org/10.1109/TPAMI.1984.4767596

Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. *American Journal of Physics, 66*(1), 64–74. https://doi.org/10.1119/1.18809

Hasan, S., Bagayoko, D., & Kelley, E. L. (1999). Misconceptions and the Certainty of Response Index (CRI). *Physics Education, 34*(5), 294–299. https://doi.org/10.1088/0031-9120/34/5/304

Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. *The Physics Teacher, 30*(3), 141–158. https://doi.org/10.1119/1.2343497

Kobayashi, K. (2019). Learning by preparing-to-teach and teaching: A meta-analysis. *Japanese Psychological Research, 61*(3), 192–203. https://doi.org/10.1111/jpr.12221

Lambert, C. (2012, March–April). Twilight of the lecture. *Harvard Magazine*. https://www.harvardmagazine.com/2012/02/twilight-of-the-lecture

Lindley, D. V. (1956). On a measure of the information provided by an experiment. *The Annals of Mathematical Statistics, 27*(4), 986–1005. https://doi.org/10.1214/aoms/1177728069

National Assessment Governing Board. (2025). *Declines in 8th grade science and 12th grade math and reading* [Press release]. https://www.nagb.gov/news-and-events/news-releases/2025/declines-in-8th-grade-science-and-12th-grade-math-and-reading.html

Nehm, R. H., & Reilly, L. (2007). Biology majors' knowledge and misconceptions of natural selection. *BioScience, 57*(3), 263–272. https://doi.org/10.1641/B570311

Pan, S. C., & Rickard, T. C. (2018). Transfer of test-enhanced learning: Meta-analytic review and synthesis. *Psychological Bulletin, 144*(7), 710–756. https://doi.org/10.1037/bul0000151

Peşman, H. (2005). *Development of a three-tier test to assess ninth grade students' misconceptions about simple electric circuits* [Master's thesis, Middle East Technical University]. https://open.metu.edu.tr/bitstream/handle/11511/15572/index.pdf

Peşman, H., & Eryılmaz, A. (2010). Development of a three-tier test to assess misconceptions about simple electric circuits. *The Journal of Educational Research, 103*(3), 208–222. https://doi.org/10.1080/00220670903383002

Pew Research Center. (2026, February 24). *How teens use and view AI*. https://www.pewresearch.org/internet/2026/02/24/how-teens-use-and-view-ai/

Posner, G. J., Strike, K. A., Hewson, P. W., & Gertzog, W. A. (1982). Accommodation of a scientific conception: Toward a theory of conceptual change. *Science Education, 66*(2), 211–227. https://doi.org/10.1002/sce.3730660207

Sadler, P. M., Sonnert, G., Coyle, H. P., Cook-Smith, N., & Miller, J. L. (2013). The influence of teachers' knowledge on student learning in middle school physical science classrooms. *American Educational Research Journal, 50*(5), 1020–1049. https://doi.org/10.3102/0002831213477680

Sanchez, E. I. (2026). *High school grade inflation and academically discrepant college readiness indicators* (ACT Research Report R2514). ACT Education Corp. https://www.act.org/content/dam/act/unsecured/documents/r2514-high-school-grade-inflation-and-academically-discrepant-college-readiness-indicators-2026-07.pdf

Sanchez, E., & Moore, R. (2022). *Grade inflation continues to grow in the past decade* (ACT Research Report R2134). ACT, Inc. https://www.act.org/content/dam/act/unsecured/documents/2022/R2134-Grade-Inflation-Continues-to-Grow-in-the-Past-Decade-Final-Accessible.pdf

Schroeder, N. L., & Kucera, A. C. (2022). Refutation text facilitates learning: A meta-analysis of between-subjects experiments. *Educational Psychology Review, 34*(2), 957–987. https://doi.org/10.1007/s10648-021-09656-z

Siegler, R. S., Duncan, G. J., Davis-Kean, P. E., Duckworth, K., Claessens, A., Engel, M., Susperreguy, M. I., & Chen, M. (2012). Early predictors of high school mathematics achievement. *Psychological Science, 23*(7), 691–697. https://doi.org/10.1177/0956797612440101

Treagust, D. F. (1988). Development and use of diagnostic tests to evaluate students' misconceptions in science. *International Journal of Science Education, 10*(2), 159–169. https://doi.org/10.1080/0950069880100204

Vosniadou, S., & Brewer, W. F. (1992). Mental models of the earth: A study of conceptual change in childhood. *Cognitive Psychology, 24*(4), 535–585. https://doi.org/10.1016/0010-0285(92)90018-W

White, R. T., & Gunstone, R. F. (1992). *Probing understanding*. Falmer Press.
