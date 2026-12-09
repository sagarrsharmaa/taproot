# Taproot — Build Contracts (read this first)

You are one engineer on a ~20-agent team building **Taproot** for the ConstructEd 2026 edtech hackathon
(judged on: clarity/significance of the educational problem 30%, creativity 25%, quality of prototype 25%,
depth of evaluation & planning 20%). A manager agent wrote this foundation and will integrate your work.
Build excellent, polished, production-quality work, the first time.

## 1. The product in one paragraph

GPAs keep rising while college readiness falls: **grades measure accuracy, not understanding.** A student
can pick the right answer for the wrong reason, or be confidently wrong because of a sensible-but-wrong
idea (a *misconception*) that sits underneath many topics. **Taproot finds the root.** It:
1. **Probes** with *three-tier* questions (answer → reason → confidence; two-tier tests of Treagust 1988 extended with confidence by Caleon & Subramaniam 2010). A right answer with
   a wrong reason is a **false positive** that a normal test counts as correct.
2. **Diagnoses** with a **Bayesian network over a prerequisite knowledge graph**: latent concept-mastery and
   misconception variables, inferred by Gibbs sampling, with **adaptive item selection by expected
   information gain**. It ranks **root causes** (a misconception or a foundational gap) by probability ×
   how many downstream concepts they block ("fixing this unlocks 4 concepts").
3. **Reveals** "Grade vs. Understanding": the traditional score vs. what the learner really understands,
   shown on a living **taproot tree** (foundational concepts are roots underground, advanced ones the canopy;
   misconceptions show as rot on the roots).
4. **Repairs** each root with a **Conflict Lab** — an interactive simulation run as
   **Predict → Observe → Explain** (conceptual change: Posner et al. 1982), then a **bridging analogy**
   (Clement 1993), then a **transfer check** on fresh three-tier items.
5. **Teach-back**: the learner explains the idea to **Sprout**, a curious novice protégé who *holds the
   misconception* (learning-by-teaching / protégé effect). Sprout grows as key ideas are covered.
6. **Teacher dashboard**: class-level misconception prevalence, "hidden strugglers" (high grade, confident
   misconceptions), groupings by root cause, item analysis. Students can export results; teachers import
   files locally — no server.

Three domains: **Fractions → Algebra** (math), **Forces & Motion** (physics), **Evolution by Natural Selection**
(biology). Everything runs **in the browser, offline, no accounts, no tracking**. Claude is an *optional*
enhancement (bring-your-own API key) for Sprout's dialogue and free-text reason classification.

**Voice & tone:** warm, curious, respectful. Misconceptions are *sensible ideas that work in everyday life*
and break in specific cases — never call learners wrong/dumb; never shame. Use "root", "grow", "repair".

## 2. Stack & commands

Vite 8 + React 19 + TypeScript (strict) + react-router (HashRouter) + Vitest. Plain CSS with design tokens.
Project root: `~/constructed-2026/taproot`.

- `npm run dev -- --port <your port>` — dev server (use YOUR assigned port, §6; run it in the background).
- `npx tsc -b --noEmit` — typecheck everything. Only fix errors in YOUR files; others are mid-flight.
- `npm test` — vitest (`src/**/*.test.ts`).
- `npm run validate:content [-- physics|math|biology]` — content validator.
- `npx tsx scripts/shot.ts "<url>" <out.png> [w] [h]` — Playwright screenshot + console-error check
  (Chromium is installed). Put screenshots in `/private/tmp/claude-501/s/026902765717/scratchpad/` — never in the repo.
  For interaction flows, write a throwaway Playwright script in the scratchpad (import from `@playwright/test`).
- **Lab harness (dev only):** `#/dev/labs` and `#/dev/lab/<labId>` render any lab's Simulation in predict/observe
  mode with an `onObserved` counter (`data-testid="observed-count"`, buttons `mode-predict` / `mode-observe`).

## 3. Hard rules

1. **Only edit files you own** (§6). Shared files (`src/components/ui.tsx`, `ThreeTierItem.tsx`, `Layout.tsx`,
   `schema.ts`, `engine/types.ts`, `ai/types.ts`, `labs/types.ts`, `store.ts`, `SimKit.tsx`, this doc) are
   read-only. If a shared contract truly blocks you, work around it locally and say so in your final report.
2. **Do not touch `package.json` / install packages.** Available: react, react-dom, react-router-dom,
   @anthropic-ai/sdk, vitest, @playwright/test, tsx, jsdom. No chart/d3/animation libraries — hand-roll SVG.
3. **No network calls** from the app except the optional Claude API in `src/ai/`. No CDNs, no web fonts
   (fonts are bundled), no analytics, no external images.
4. **Design system:** use CSS variables from `src/styles/tokens.css` (never hard-code colors except inside
   SVG figure content where you may use the palette hex values). Use `Button`, `ButtonLink`, `Card`, `Pill`,
   `ProgressBar`, `RichText`, `Figure`, `SectionHeader`, `CLASS_META`, `DOMAIN_COLOR` from `src/components/ui.tsx`.
   Fonts: `var(--font-display)` (Fraunces) for headings/numbers that should feel editorial, `var(--font-body)`
   (Inter), `var(--font-mono)`. Scope your CSS with a unique class prefix (e.g. `.rp-` for report) in a
   CSS file next to your component.
5. **Quality bar:** responsive (≥ 360px wide), keyboard accessible, visible focus, semantic HTML, `aria-*`
   where needed, color is never the only signal, respects `prefers-reduced-motion`, zero console errors,
   no `any` unless unavoidable. Visually verify your work with screenshots before finishing.
6. **Content text** (stems, explanations, bridges) is rendered with `<RichText>`: `\n\n` paragraphs, `\n`
   line breaks, `**bold**`, `*italic*`, `` `code` ``.
7. Keep everything deterministic where randomness is involved (seeded PRNG: `mulberry32` in SimKit,
   `seededShuffle` in ThreeTierItem).

## 4. Palette (hex, for SVG content)

paper `#f6f1e7` · surface `#fffdf8` · ink `#1d2a22` · ink-soft `#46564c` · muted `#7d8a82` · line `#e3dccd`
forest `#1f3d2b` · leaf `#3f8f5a` · leaf-light `#8fd18a` · root `#c8924f` · root-light `#e8c48a` · soil `#2a2017`
mastery `#3f8f5a` · fragile `#d99a2b` · false-positive `#9b59b6` · misconception `#d1495b` · gap `#7a8a99`
physics `#2f6fdb` · math `#d9822b` · biology `#2a9d8f`

## 5. Contracts (types are the source of truth — read the files)

- **Content** — `src/content/schema.ts` (`Domain`, `Concept`, `Misconception`, `Item`, `Option`, `KeyIdea`).
  `src/content/index.ts`: `DOMAINS`, `getDomain`, `findMisconception`, `findConcept`, `findItem`,
  `itemsForMisconception`. Domain files `src/content/{physics,math,biology}.ts` currently hold the fixed
  **spine** (concept ids + prerequisites, misconception ids, lab ids). Ids in the spine are FIXED.
- **Engine** — `src/engine/types.ts` + `src/engine/index.ts` exports: `createSession(domain, opts)` →
  `DiagnosticSession {nextItem(), record(r), diagnosis(), progress(), responses}`, `diagnose(domain, responses)`,
  `classifyResponse(item, r)`, `probeItems(domain)`, `downstreamConcepts(domain, ids)`,
  `createSimulatedStudent(domain, {id,name,seed,misconceptions?,mastered?})`, `simulateClass(domain, n, seed)`.
  The current body is a naive placeholder; the engine owner replaces internals, keeping signatures.
- **Labs** — `src/labs/types.ts` (`LabDefinition`, `SimulationProps {mode:'predict'|'observe', onObserved, predictionId}`),
  `src/labs/registry.ts` (`LABS`, `getLab`). Shared sim widgets: `src/labs/shared/SimKit.tsx`
  (`SimStage`, `SimControls`, `SimButton`, `SimSlider`, `SimToggle`, `Readout`, `PredictVeil`,
  `useAnimationFrame`, `mulberry32`).
- **AI** — `src/ai/types.ts` + `src/ai/index.ts`: `aiAvailable()`, `sproutOpening(ctx)`,
  `sproutReply(ctx, history, learnerText) → SproutResult`, `classifyReason(domain, item, text)`, `safeRe(src)`.
- **Store** — `src/state/store.ts`: `SavedSession`, `RepairRecord`, `saveSession`, `getSession`, `listSessions`,
  `updateRepair`, `newId`, `getSettings`, `saveSettings`, `DEFAULT_MODEL`.
- **Three-tier UI** — `src/components/ThreeTierItem.tsx` (`<ThreeTierItem item domain onSubmit index total />`,
  `CONFIDENCE_LEVELS`, `seededShuffle`). Use it for every three-tier question (probe + transfer check).
- **Evaluation data** — `src/data/evaluation.ts` (`EvaluationResults` type, `evaluation` object) backed by
  `src/data/evaluation-results.json` (placeholder until `npm run evaluate` regenerates it).
- **Demo sessions** — `src/state/demo.ts` (owned by Report agent): `createDemoSession(domainId): SavedSession`
  — simulates a learner with 2–3 misconceptions through a real session, saves it, returns it. Landing,
  Sessions and Repair use it so judges can see a full report instantly.
- **Facts** — `src/content/facts.ts` (`FACTS`): verified headline statistics with sources (Landing uses these).
- **Teacher export format** — a student's "Export for teacher" downloads `taproot-<domain>-<date>.json`:
  `{ format: "taproot-session/v1", studentName?: string, session: SavedSession }`.

## 6. Ownership & dev ports

| Agent | Owns | Port |
|---|---|---|
| content-math / content-physics / content-biology | `src/content/<domain>.ts` (+ `docs/content-<domain>.md` notes) | — |
| engine | `src/engine/**` (except `types.ts`, read-only) | — |
| labs-physics-a | `src/labs/physics/indexA.ts`, `src/labs/physics/a-*` files: ice-puck, thrust-cart, collision | 5211 |
| labs-physics-b | `src/labs/physics/indexB.ts`, `src/labs/physics/b-*`: drop-tower, toss, curved-exit | 5212 |
| labs-math-a | `src/labs/math/indexA.ts`, `src/labs/math/a-*`: fraction-compare, fraction-add, decimal-zoom | 5213 |
| labs-math-b | `src/labs/math/indexB.ts`, `src/labs/math/b-*`: scaling, stretch, balance | 5214 |
| labs-bio-a | `src/labs/biology/indexA.ts`, `src/labs/biology/a-*`: beetles, chance-vs-selection, giraffes | 5215 |
| labs-bio-b | `src/labs/biology/indexB.ts`, `src/labs/biology/b-*`: antibiotic, tree-of-life | 5216 |
| ui-probe | `screens/Landing.tsx`, `screens/Domains.tsx`, `screens/Probe.tsx` (+ their css, `components/probe/**`, `components/landing/**`) | 5201 |
| ui-report | `screens/Report.tsx`, `screens/Sessions.tsx`, `components/report/**`, `src/state/demo.ts` | 5202 |
| ui-repair | `screens/Repair.tsx`, `screens/Labs.tsx`, `screens/LabPlay.tsx`, `components/repair/**` (incl. `TeachSprout`, `SproutAvatar`, lab shell) | 5203 |
| ui-teacher | `screens/Teacher.tsx`, `screens/Evidence.tsx`, `components/teacher/**`, `components/evidence/**` | 5204 |
| ai | `src/ai/**` (except `types.ts`), `screens/Settings.tsx` | 5205 |
| research | `docs/RESEARCH.md`, `src/content/facts.ts` (verified headline stats used by Landing) | — |
| evaluation | `scripts/evaluate.ts`, `src/data/evaluation-results.json`, `docs/EVALUATION.md` | — |

## 7. Labs (ids are fixed; each lab confronts misconceptions via a prediction)

| Lab id | Confronts | Owner |
|---|---|---|
| lab.phys.ice-puck | phys.mc.impetus | physics-a |
| lab.phys.thrust-cart | phys.mc.force-velocity | physics-a |
| lab.phys.collision | phys.mc.bigger-pushes-harder | physics-a |
| lab.phys.drop-tower | phys.mc.heavier-falls-faster | physics-b |
| lab.phys.toss | phys.mc.zero-velocity-zero-accel | physics-b |
| lab.phys.curved-exit | phys.mc.curved-memory, phys.mc.centrifugal | physics-b |
| lab.math.fraction-compare | math.mc.bigger-denominator | math-a |
| lab.math.fraction-add | math.mc.add-across | math-a |
| lab.math.decimal-zoom | math.mc.longer-decimal-larger, math.mc.shorter-decimal-larger | math-a |
| lab.math.scaling | math.mc.mult-makes-bigger | math-b |
| lab.math.stretch | math.mc.additive-proportion | math-b |
| lab.math.balance | math.mc.equals-do-something | math-b |
| lab.bio.beetles | bio.mc.need-driven, bio.mc.individuals-evolve | bio-a |
| lab.bio.chance-vs-selection | bio.mc.all-random | bio-a |
| lab.bio.giraffes | bio.mc.acquired-inherited | bio-a |
| lab.bio.antibiotic | bio.mc.mutation-on-demand | bio-b |
| lab.bio.tree-of-life | bio.mc.progress-ladder | bio-b |

Misconceptions without a lab (`phys.mc.passive-surfaces`, `math.mc.variable-as-label`, `math.mc.conjoin`,
`bio.mc.fittest-strongest`) are repaired via bridge → explain → transfer check → teach-back.

## 8. Routes

`/` Landing · `/diagnose` domain picker · `/diagnose/:domainId` probe · `/report/:sessionId` ·
`/sessions` (nav label "My roots") · `/repair/:sessionId/:misconceptionId` · `/labs` gallery ·
`/labs/:labId` standalone lab · `/teacher` · `/evidence` (nav label "How it works") · `/settings`.

## 9. Final report (your last message)

List: files created/changed, what works, how you verified it (commands + screenshots taken), known
limitations, and anything the manager must integrate or fix outside your ownership.
