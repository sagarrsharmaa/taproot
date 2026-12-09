/**
 * Content validator. Run: npm run validate:content [-- physics|math|biology]
 * Exits 1 on any ERROR. WARNINGs are advisory but should be fixed where reasonable.
 */
import { DOMAINS } from '../src/content/index';
import type { Domain, Item, Option } from '../src/content/schema';

/** Lab ids that exist (or will exist) — must match src/labs. */
export const KNOWN_LAB_IDS = [
  'lab.phys.ice-puck',
  'lab.phys.thrust-cart',
  'lab.phys.collision',
  'lab.phys.drop-tower',
  'lab.phys.toss',
  'lab.phys.curved-exit',
  'lab.math.fraction-compare',
  'lab.math.fraction-add',
  'lab.math.decimal-zoom',
  'lab.math.scaling',
  'lab.math.stretch',
  'lab.math.balance',
  'lab.bio.beetles',
  'lab.bio.chance-vs-selection',
  'lab.bio.giraffes',
  'lab.bio.antibiotic',
  'lab.bio.tree-of-life',
];

const only = process.argv[2];
let errors = 0;
let warnings = 0;

function err(d: Domain, msg: string) {
  errors++;
  console.log(`  ✗ [${d.id}] ${msg}`);
}
function warn(d: Domain, msg: string) {
  warnings++;
  console.log(`  ! [${d.id}] ${msg}`);
}

function hasTodo(v: unknown): boolean {
  return JSON.stringify(v).includes('TODO');
}

function checkRegex(d: Domain, where: string, src: string) {
  try {
    new RegExp(src, 'i');
  } catch (e) {
    err(d, `${where}: invalid regex ${JSON.stringify(src)} (${(e as Error).message})`);
  }
}

function checkTier(d: Domain, item: Item, tier: 'answers' | 'reasons', opts: Option[], mcIds: Set<string>) {
  if (opts.length < 3 || opts.length > 4) err(d, `${item.id}.${tier}: needs 3–4 options (has ${opts.length})`);
  const correct = opts.filter((o) => o.correct);
  if (correct.length !== 1) err(d, `${item.id}.${tier}: exactly one correct option required (has ${correct.length})`);
  const ids = new Set<string>();
  for (const o of opts) {
    if (ids.has(o.id)) err(d, `${item.id}.${tier}: duplicate option id ${o.id}`);
    ids.add(o.id);
    if (o.id === 'other') err(d, `${item.id}.${tier}: option id "other" is reserved`);
    if (o.correct && o.misconceptionId) err(d, `${item.id}.${tier}: correct option ${o.id} must not carry a misconceptionId`);
    if (o.misconceptionId && !mcIds.has(o.misconceptionId)) err(d, `${item.id}.${tier}: unknown misconceptionId ${o.misconceptionId}`);
    if (!o.text.trim()) err(d, `${item.id}.${tier}: empty option text`);
  }
}

function validate(d: Domain) {
  console.log(`\n▸ ${d.id} — ${d.name}`);
  if (hasTodo(d)) err(d, 'contains TODO placeholders');
  const conceptIds = new Set(d.concepts.map((c) => c.id));
  const mcIds = new Set(d.misconceptions.map((m) => m.id));
  const allIds = [...d.concepts.map((c) => c.id), ...d.misconceptions.map((m) => m.id), ...d.items.map((i) => i.id)];
  const seen = new Set<string>();
  for (const id of allIds) {
    if (seen.has(id)) err(d, `duplicate id ${id}`);
    seen.add(id);
  }

  // Concepts: prerequisites exist + DAG
  for (const c of d.concepts) {
    for (const p of c.prerequisites) if (!conceptIds.has(p)) err(d, `${c.id}: unknown prerequisite ${p}`);
  }
  const state = new Map<string, number>();
  const visit = (id: string, stack: string[]): void => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      err(d, `prerequisite cycle: ${[...stack, id].join(' → ')}`);
      return;
    }
    state.set(id, 1);
    for (const p of d.concepts.find((c) => c.id === id)?.prerequisites ?? []) visit(p, [...stack, id]);
    state.set(id, 2);
  };
  for (const c of d.concepts) visit(c.id, []);

  // Misconceptions
  for (const m of d.misconceptions) {
    for (const c of m.conceptIds) if (!conceptIds.has(c)) err(d, `${m.id}: unknown conceptId ${c}`);
    if (m.labId && !KNOWN_LAB_IDS.includes(m.labId)) err(d, `${m.id}: unknown labId ${m.labId}`);
    if (!m.sources.length) err(d, `${m.id}: needs at least one source`);
    if (m.prevalence <= 0 || m.prevalence >= 1) err(d, `${m.id}: prevalence must be in (0,1)`);
    if (m.keyIdeas.length < 2 || m.keyIdeas.length > 4) err(d, `${m.id}: needs 2–4 keyIdeas`);
    if (m.flagPatterns.length < 2 || m.flagPatterns.length > 6) err(d, `${m.id}: needs 2–6 flagPatterns`);
    if (m.sproutQuestions.length < 3 || m.sproutQuestions.length > 5) err(d, `${m.id}: needs 3–5 sproutQuestions`);
    m.flagPatterns.forEach((p) => checkRegex(d, `${m.id}.flagPatterns`, p));
    for (const k of m.keyIdeas) {
      if (!k.patterns.length) err(d, `${m.id}.${k.id}: keyIdea needs patterns`);
      k.patterns.forEach((p) => checkRegex(d, `${m.id}.${k.id}`, p));
    }
    // Sanity: the misconception's own studentVoice should trigger at least one flag pattern
    if (!m.flagPatterns.some((p) => safe(p).test(m.studentVoice))) warn(d, `${m.id}: no flagPattern matches its own studentVoice`);
    // And key idea statements should match their own patterns
    for (const k of m.keyIdeas) {
      if (!k.patterns.some((p) => safe(p).test(k.statement))) warn(d, `${m.id}.${k.id}: no pattern matches its own statement`);
      if (m.flagPatterns.some((p) => safe(p).test(k.statement))) err(d, `${m.id}.${k.id}: a flagPattern matches the CORRECT key idea statement (false alarm)`);
    }
  }

  // Items
  let posCounts: Record<string, number> = {};
  let longestCorrect = 0;
  for (const it of d.items) {
    if (!conceptIds.has(it.conceptId)) err(d, `${it.id}: unknown conceptId ${it.conceptId}`);
    for (const c of it.alsoTests ?? []) if (!conceptIds.has(c)) err(d, `${it.id}: unknown alsoTests ${c}`);
    checkTier(d, it, 'answers', it.answers, mcIds);
    checkTier(d, it, 'reasons', it.reasons, mcIds);
    if (!it.explanation?.trim()) err(d, `${it.id}: missing explanation`);
    if (it.figureSvg) {
      if (!it.figureSvg.trim().startsWith('<svg')) err(d, `${it.id}: figureSvg must start with <svg`);
      if (/<script|on\w+=|href=["']http/i.test(it.figureSvg)) err(d, `${it.id}: figureSvg contains scripts/handlers/external refs`);
      if (it.figureSvg.length > 4000) warn(d, `${it.id}: figureSvg is large (${it.figureSvg.length} chars)`);
    }
    const ci = it.answers.findIndex((o) => o.correct);
    posCounts[ci] = (posCounts[ci] ?? 0) + 1;
    const lens = it.answers.map((o) => o.text.length);
    if (it.answers[ci] && it.answers[ci].text.length === Math.max(...lens) && lens.filter((l) => l === Math.max(...lens)).length === 1) longestCorrect++;
    const hasMc = [...it.answers, ...it.reasons].some((o) => o.misconceptionId);
    if (!hasMc) warn(d, `${it.id}: no option is tied to a misconception (low diagnostic value)`);
  }
  const probe = d.items.filter((i) => !i.transferOnly);
  const transfer = d.items.filter((i) => i.transferOnly);
  if (probe.length < 24) warn(d, `only ${probe.length} probe items (target 24–30)`);
  if (transfer.length < d.misconceptions.length) warn(d, `only ${transfer.length} transfer items (target ≥ 1 per misconception)`);
  const n = d.items.length || 1;
  for (const [pos, cnt] of Object.entries(posCounts)) {
    if (cnt / n > 0.4) warn(d, `correct answer is option #${Number(pos) + 1} in ${Math.round((cnt / n) * 100)}% of items — shuffle positions`);
  }
  if (longestCorrect / n > 0.4) warn(d, `correct answer is the uniquely longest option in ${Math.round((longestCorrect / n) * 100)}% of items — test-wise students can exploit this`);

  // Coverage
  for (const c of d.concepts) {
    const k = probe.filter((i) => i.conceptId === c.id || i.alsoTests?.includes(c.id)).length;
    if (k === 0) err(d, `concept ${c.id} has no probe items`);
    else if (k < 2) warn(d, `concept ${c.id} has only ${k} probe item`);
  }
  for (const m of d.misconceptions) {
    const tagged = d.items.filter((i) => [...i.answers, ...i.reasons].some((o) => o.misconceptionId === m.id));
    const taggedProbe = tagged.filter((i) => !i.transferOnly);
    const taggedTransfer = tagged.filter((i) => i.transferOnly);
    if (taggedProbe.length < 3) err(d, `misconception ${m.id} is tagged in only ${taggedProbe.length} probe items (need ≥ 3)`);
    if (taggedTransfer.length < 1) warn(d, `misconception ${m.id} has no transfer-only item`);
  }
  console.log(
    `  concepts ${d.concepts.length} · misconceptions ${d.misconceptions.length} · probe items ${probe.length} · transfer items ${transfer.length}`,
  );
}

function safe(src: string) {
  try {
    return new RegExp(src, 'i');
  } catch {
    return /$^/;
  }
}

for (const d of DOMAINS) if (!only || d.id === only) validate(d);
console.log(`\n${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
