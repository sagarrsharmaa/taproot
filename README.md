# Taproot

**Grades show the leaves. Taproot finds the roots.**

![Taproot's landing page: "Grades show the leaves. Taproot finds the roots." beside a seedling with a 9/10 quiz score above the soil line and the root system a grade never sees below it](docs/img/landing.png)

Report cards count right answers, but they cannot see why a student chose them. Taproot asks for the answer, the reason and how sure the student is, then uses a Bayesian network over a map of prerequisite concepts and documented misconceptions to find the sensible but mistaken idea underneath. It repairs that root with a predict-first Conflict Lab, a bridging analogy, a fresh transfer question and Sprout, a seedling the student has to teach, all in the browser and with no accounts.

**Prototype:** https://sagarrsharmaa.github.io/taproot/ · **Demo video:** https://drive.google.com/file/d/1uL2oHnXvF_q9Fr56XXDnHg11YFsQ8Vmx/view?usp=drive_link · **Write-up:** [docs/WRITEUP.md](docs/WRITEUP.md)

Built for ConstructEd 2026 (App/Software Development; Machine Learning/AI Workflow).

## Why

Between 2010 and 2021, the average GPA of ACT-tested students rose from 3.22 to 3.39 while their average ACT score fell from 21.0 to 20.3 (Sanchez & Moore, 2022). On a three-tier circuits test, ninth graders looked 48% correct on answers alone and 31% correct once the reason had to be right too (Peşman, 2005). A right answer is not understanding, and AI now hands out right answers for free. Taproot looks underneath.

## Features

- **Three-tier diagnosis.** Every question asks for an answer, a reason and a confidence level. A Bayesian network picks the most informative next question and stops as soon as it is confident: within 12 questions, 10.7 on average in our simulations.
- **Grade vs. Understanding.** The report puts what a traditional test would score next to what Taproot thinks the student understands, and counts the right-answer-wrong-reason gap.
- **Root causes, ranked.** Misconceptions are ranked by likelihood and by how many concepts they block, and drawn on a taproot tree.
- **17 Conflict Labs.** Interactive, seeded simulations: predict, observe, compare, explain.
- **Teach Sprout.** A seedling who holds the misconception grows as the learner explains the key ideas. It works without any AI service, or with Claude and your own API key.
- **For teachers.** Import students' exported files to see hidden strugglers (good grades, held misconceptions), the most common roots, smart groups with 15-minute lesson plans, a class heatmap with CSV export, and item analysis. A 28-student demo class is built in.
- **Three subjects.** Fractions → Algebra, Forces & Motion, and Evolution by Natural Selection: 38 concepts, 24 misconceptions, 120 items.
- **Private by architecture.** No accounts, no server, no analytics.

## Try it in 3 minutes

1. Open the prototype and play **Two students, same score** on the landing page.
2. Click **See a sample report**. The real engine diagnoses a simulated learner, and a banner shows which hidden misconceptions it recovered.
3. Click **Repair root #1**: predict, run the Conflict Lab, explain, then the bridge and a fresh question.
4. **Teach Sprout** until it flowers.
5. Open **For teachers** to explore the demo class, "Period 3".
6. Open **How it works** for the engine, explained with live widgets, and the evaluation charts.

To take a real diagnosis, choose **Diagnose**, pick a subject, and answer up to 12 questions.

## How it works

Each subject is a graph of concepts with prerequisite links, plus misconceptions linked to the concepts they block. Mastery of each concept, and whether each misconception is held, are hidden yes/no variables. A noisy-AND prior says a concept is likely mastered only when its prerequisites are and no held misconception blocks it. A mixture likelihood reads each three-tier response: a misconception's answer and reason given with high confidence is strong evidence, while the same pattern marked "just guessing" reads as a knowledge gap. Gibbs sampling estimates the posterior in about 3 ms, expected information gain picks the next question, and root causes are ranked by probability × (1 + concepts blocked). The formulas, parameters and validation against exact enumeration are in [docs/ENGINE.md](docs/ENGINE.md).

## Evaluation

We simulated 900 learners (300 per subject) whose hidden misconceptions are known, and compared four question-selection policies on identical answers. The full report, with confidence intervals, robustness tests and the classroom pilot plan, is in [docs/EVALUATION.md](docs/EVALUATION.md).

| Mean of three subjects | Taproot | Comparison |
|---|---:|---|
| Misconception F1 after 8 questions | 0.88 | 0.84 balanced fixed form · 0.80 random · 0.70 content order |
| Final precision · recall | 0.94 · 0.93 | after 10.7 questions on average |
| Top-ranked root cause truly held | 94% | 57% for "always name the most common misconception" |
| Correlation with true understanding (same 12 answers) | r = 0.68 | r = 0.48 for the right/wrong score |
| Brier score (lower is better) | 0.047 | 0.239 from prevalence alone |

Under nine deliberate violations of the engine's assumptions, F1 after 8 questions stays between 0.74 and 0.92, ahead of every baseline on average. These are simulations, not classrooms: a pre-registered classroom pilot is planned for spring 2027.

## Research foundations

Taproot builds on research into misconceptions and conceptual change: three-tier diagnostic tests (Peşman & Eryılmaz, 2010; Caleon & Subramaniam, 2010), conditions for conceptual change (Posner et al., 1982), predicting before observing (White & Gunstone, 1992; Crouch et al., 2004), bridging analogies (Clement, 1993), the protégé effect (Chase et al., 2009), transfer through retrieval practice (Pan & Rickard, 2018), and Bayesian student modeling (Conati et al., 2002). Every number we quote was checked against a primary or official source; the evidence, its status and the full references are in [docs/RESEARCH.md](docs/RESEARCH.md).

## Run locally

Requires Node 22 or later.

```bash
npm install
npm run dev               # start the Vite dev server
npm test                  # run the unit tests (Vitest)
npm run validate:content  # check the content bank: structure, prerequisite graph, patterns, option bias
npm run evaluate          # regenerate the evaluation (about 90 s on 8 cores)
npm run build             # type-check and build to dist/
```

Submission tooling (all local):

```bash
npm run screenshots       # capture docs/img/*.png from a production build
npm run video             # record the narrated demo video (macOS: uses `say` and ffmpeg)
npm run writeup:pdf       # typeset docs/WRITEUP.md as a PDF
npm run package           # verify everything, then assemble ../submission/
```

`npm run evaluate` rewrites `src/data/evaluation-results.json` and the generated tables in `docs/EVALUATION.md`; `npm run evaluate -- --quick` is a smoke run that changes neither. `npm run preview` serves the production build.

## Deploy

- **GitHub Pages:** `.github/workflows/deploy.yml` runs the tests, builds and deploys on every push to `main`. One-time setup: **Settings → Pages → Source: GitHub Actions**.
- **Netlify or Vercel:** build command `npm run build`, output directory `dist`.

Taproot uses a HashRouter and a relative base path, so the build works on any static host, including in a subfolder.

## Optional: Claude

Taproot works fully without AI. To let Claude write Sprout's replies and read free-text reasons, open **Settings**, paste your own Anthropic API key and switch Claude on. The key is stored only in this browser's localStorage, and calls go directly from your browser to Anthropic, with no Taproot server in between. The default model is `claude-opus-5-5`; Claude Sonnet 5.5 and Claude Haiku 5.5 are also offered. On any error, timeout or missing key, Taproot falls back silently to its offline engine.

## Project structure

```
src/
  ai/          Sprout: offline dialogue manager, optional Claude layer, prompts
  components/  UI by feature: landing, probe, report, repair, teacher, evidence
  content/     the three subjects: concepts, misconceptions, items, bridges, Sprout questions
  data/        generated evaluation results
  dev/         lab development harness
  engine/      Bayesian network, Gibbs sampler, item selection, diagnosis, learner simulator
  labs/        the 17 Conflict Labs and their tested models
  screens/     routed pages
  state/       local storage and demo sessions
  styles/      design tokens and base CSS
scripts/       validate-content.ts, evaluate.ts, writeup-pdf.mts, package-submission.sh, demo-video/
docs/          documentation (below)
```

| Document | Contents |
|---|---|
| [docs/WRITEUP.md](docs/WRITEUP.md) | The project write-up |
| [docs/ENGINE.md](docs/ENGINE.md) | Diagnostic model, inference, item selection and validation |
| [docs/EVALUATION.md](docs/EVALUATION.md) | Simulation study, robustness tests and classroom pilot plan |
| [docs/RESEARCH.md](docs/RESEARCH.md) | Verified evidence base and references |
| [docs/CONTRACTS.md](docs/CONTRACTS.md) | Shared types, routes and file ownership used during the build |
| [docs/content-math.md](docs/content-math.md) · [content-physics.md](docs/content-physics.md) · [content-biology.md](docs/content-biology.md) | Content design and review notes for each subject |
| [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) | Demo video narration |

## Privacy

Taproot has no accounts, no server and no analytics, and it makes no third-party requests unless you switch Claude on. Sessions are saved only in your browser's localStorage, and **My roots → Clear history** deletes them. Teacher imports are read locally and held only in that browser tab, so a reload clears them. Exports are files you choose to share, and the student name is optional. With Claude switched on, only what Claude needs is sent to Anthropic under your key: the text a learner types to Sprout or as a free-text reason, plus the question and misconception being discussed. A name or session ID is never sent. **Settings → Forget this key** removes the key.

## How it was built

A human directed a manager agent that coordinated about two dozen specialized Claude Code agents: content authors and adversarial reviewers for each subject, builders for the engine, labs, interface and AI layer, a research verifier, an evaluator, QA agents and a writer. They worked in parallel from written contracts ([docs/CONTRACTS.md](docs/CONTRACTS.md)) behind automated gates: unit tests, the content validator, strict TypeScript, and tests before every deploy. Adversarial reviewers found 141 failures in the misconception-detection patterns, and all were fixed before release.

## License

[MIT](LICENSE)
