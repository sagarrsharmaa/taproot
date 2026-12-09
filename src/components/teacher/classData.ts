/**
 * Teacher dashboard view-model: pure derivations from a class of diagnosed students.
 * React-free so it can be unit-tested (classData.test.ts) and reused by the CSV export.
 *
 * Honesty rule (docs/ENGINE.md §7): a misconception is only claimed for a student when the
 * engine has *direct evidence* — P(held) ≥ 0.5 AND at least one answered item could reveal it.
 * A misconception that was never probed stays near its literature prior, so raw marginals
 * alone would flag half the class for ideas nobody asked about.
 */
import type { Concept, Domain, DomainId, Item, Misconception } from '../../content/schema';
import { classifyResponse, downstreamConcepts, expressedMisconceptions } from '../../engine';
import type { ClassStudentRecord, Diagnosis, ItemResponse, ResponseClass, RootCause } from '../../engine/types';

/** P(held) at or above which we call a misconception "held". */
export const HELD_THRESHOLD = 0.5;
/** Traditional score at or above which a student "looks fine" on a normal test. */
export const PASSING_GRADE = 0.7;

export type StudentSource = 'simulated' | 'imported';

/** One student in the dashboard, whatever the data source. */
export interface ClassStudent {
  /** Unique within the class. */
  key: string;
  name: string;
  domainId: DomainId;
  responses: ItemResponse[];
  diagnosis: Diagnosis;
  source: StudentSource;
  /** Ground truth — simulated learners only (the engine never sees it). */
  truth?: { misconceptions: string[]; mastered: string[] };
  fileName?: string;
  createdAt?: number;
}

export type StudentStatus = 'hidden' | 'rooted' | 'solid';

export interface StudentView {
  s: ClassStudent;
  /** Traditional (tier-1) score 0–1. */
  trad: number;
  /** Understanding (answer AND reason right) 0–1. */
  und: number;
  answered: number;
  /** Responses with the right tier-1 answer. */
  correct: number;
  falsePositives: number;
  /** P(held) per misconception id (missing ids → 0). */
  p: Record<string, number>;
  /** Misconceptions at least one answered item could reveal. */
  probed: Set<string>;
  /** Evidenced misconceptions (probed AND P ≥ 0.5), most likely first. */
  held: string[];
  hidden: boolean;
  status: StudentStatus;
  /** Ranked root causes (misconceptions and frontier gaps) from the engine. */
  roots: RootCause[];
  classCounts: Record<ResponseClass, number>;
}

export interface PrevalenceRow {
  mc: Misconception;
  /** Students holding it (evidenced). */
  count: number;
  /** count / class size. */
  share: number;
  /** Students who were asked at least one item that could reveal it. */
  probedCount: number;
  /** Mean P(held) among probed students. */
  meanP: number;
  students: StudentView[];
  labId?: string;
  suggestion: GroupSuggestion;
}

export interface GroupSuggestion {
  kind: 'none' | 'one' | 'small' | 'split' | 'whole';
  /** Short label, e.g. "Small group of 5". */
  label: string;
  /** Recommended group size (0 when no action). */
  size: number;
}

export interface ItemStat {
  item: Item;
  concept?: Concept;
  n: number;
  correct: number;
  falsePositives: number;
  /** Responses whose answer or reason matched a misconception signature. */
  misconceptionHits: number;
  /** falsePositives / correct — "right for the wrong reason". */
  fpRate: number;
  /** misconceptionHits / n. */
  mcRate: number;
  correctRate: number;
  /** The misconception this item most often surfaced. */
  topMisconception?: { mc: Misconception; count: number };
  answerCounts: Record<string, number>;
  reasonCounts: Record<string, number>;
}

export interface LessonStep {
  minutes: string;
  title: string;
  body: string;
  /** Route for a call-to-action link (e.g. a lab). */
  to?: string;
  toLabel?: string;
  /** Transfer questions (stems) for the step, if any. */
  items?: Item[];
}

export interface SmartGroup {
  key: string;
  kind: 'whole' | 'misconception' | 'gap' | 'mixed' | 'extend';
  title: string;
  /** One-line rationale. */
  why: string;
  rootId?: string;
  members: StudentView[];
  plan: LessonStep[];
}

export interface TruthCheck {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  /** Students whose every true (measurable) misconception was recovered with no false alarms. */
  exactStudents: number;
}

export interface ClassAnalysis {
  domain: Domain;
  students: StudentView[];
  n: number;
  avgTrad: number;
  avgUnd: number;
  hiddenCount: number;
  /** Share of correct tier-1 answers that were false positives. */
  fpShare: number;
  fpCount: number;
  correctCount: number;
  totalResponses: number;
  prevalence: PrevalenceRow[];
  items: ItemStat[];
  /** Roots so common (≥ 50% of the class) that they're best taught to everyone first. */
  wholeClass: SmartGroup[];
  /** Small groups formed from each student's highest-ranked remaining root (a partition of the class). */
  groups: SmartGroup[];
  /** Simulated classes only: engine vs ground truth. */
  truthCheck?: TruthCheck;
}

// ---------------------------------------------------------------------------
// Small helpers

const CLASSES: ResponseClass[] = ['mastery', 'fragile', 'false-positive', 'misconception', 'gap'];

/** Content placeholders ("TODO") and empty strings are never shown. */
export function hasText(s: string | undefined | null): s is string {
  return !!s && s.trim().length > 0 && !/^todo\b/i.test(s.trim());
}

export function pct(x: number, digits = 0): string {
  if (!Number.isFinite(x)) return '–';
  return `${(x * 100).toFixed(digits)}%`;
}

/** Strips the light markdown used in content strings. */
export function plain(s: string): string {
  return s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();
}

export function truncate(s: string, n: number): string {
  const t = plain(s);
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Misconception ids an item can reveal (tagged on any option). */
export function itemMisconceptions(item: Item): string[] {
  const out = new Set<string>();
  for (const o of [...item.answers, ...item.reasons]) if (o.misconceptionId) out.add(o.misconceptionId);
  return [...out];
}

// ---------------------------------------------------------------------------
// Building students

/** Adapts engine simulateClass() records to dashboard students. */
export function fromSimulated(domain: Domain, records: ClassStudentRecord[]): ClassStudent[] {
  return records.map((r, i) => ({
    key: `sim-${domain.id}-${r.student.id || i}`,
    name: r.student.name,
    domainId: domain.id,
    responses: r.responses,
    diagnosis: r.diagnosis,
    source: 'simulated',
    truth: { misconceptions: [...r.student.misconceptions], mastered: [...r.student.mastered] },
  }));
}

function studentView(domain: Domain, s: ClassStudent, itemsById: Map<string, Item>): StudentView {
  const d = s.diagnosis;
  const probed = new Set<string>();
  const classCounts = Object.fromEntries(CLASSES.map((c) => [c, 0])) as Record<ResponseClass, number>;
  const clsByItem = new Map(d.classified.map((c) => [c.itemId, c.cls]));
  let correct = 0;
  let fp = 0;
  for (const r of s.responses) {
    const item = itemsById.get(r.itemId);
    if (item) for (const id of itemMisconceptions(item)) probed.add(id);
    if (r.reasonId === 'other' && r.reasonMisconceptionId) probed.add(r.reasonMisconceptionId);
    const cls = clsByItem.get(r.itemId) ?? (item ? classifyResponse(item, r) : undefined);
    if (!cls) continue;
    classCounts[cls] += 1;
    if (cls === 'mastery' || cls === 'fragile' || cls === 'false-positive') correct += 1;
    if (cls === 'false-positive') fp += 1;
  }
  const p: Record<string, number> = {};
  for (const m of domain.misconceptions) {
    const v = d.misconceptions?.[m.id];
    p[m.id] = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  }
  const held = domain.misconceptions
    .map((m) => m.id)
    .filter((id) => probed.has(id) && p[id] >= HELD_THRESHOLD)
    .sort((a, b) => p[b] - p[a]);
  const trad = clamp01(d.traditionalScore);
  const und = clamp01(d.understandingScore);
  const hidden = trad >= PASSING_GRADE - 1e-9 && held.length > 0;
  const roots = (d.rootCauses ?? []).filter(
    (rc) => (rc.kind === 'misconception' && domain.misconceptions.some((m) => m.id === rc.id)) || (rc.kind === 'gap' && domain.concepts.some((c) => c.id === rc.id)),
  );
  const status: StudentStatus = hidden ? 'hidden' : roots.length > 0 || held.length > 0 ? 'rooted' : 'solid';
  return {
    s,
    trad,
    und,
    answered: s.responses.length,
    correct,
    falsePositives: fp,
    p,
    probed,
    held,
    hidden,
    status,
    roots,
    classCounts,
  };
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
}

// ---------------------------------------------------------------------------
// Group-size suggestion

export function suggestGroup(count: number, n: number): GroupSuggestion {
  if (count <= 0) return { kind: 'none', label: 'No action needed', size: 0 };
  if (n > 0 && count / n >= 0.5 && count >= 4) return { kind: 'whole', label: `Whole-class lesson (${count})`, size: count };
  if (count === 1) return { kind: 'one', label: '1-on-1 check-in', size: 1 };
  if (count <= 6) return { kind: 'small', label: `Small group of ${count}`, size: count };
  const groups = Math.ceil(count / 6);
  const size = Math.ceil(count / groups);
  return { kind: 'split', label: `${groups} groups of ~${size}`, size };
}

// ---------------------------------------------------------------------------
// Item analysis

function itemStats(domain: Domain, students: StudentView[]): ItemStat[] {
  const conceptById = new Map(domain.concepts.map((c) => [c.id, c]));
  const mcById = new Map(domain.misconceptions.map((m) => [m.id, m]));
  const stats = new Map<string, ItemStat & { mcCounts: Map<string, number> }>();
  for (const item of domain.items) {
    stats.set(item.id, {
      item,
      concept: conceptById.get(item.conceptId),
      n: 0,
      correct: 0,
      falsePositives: 0,
      misconceptionHits: 0,
      fpRate: 0,
      mcRate: 0,
      correctRate: 0,
      answerCounts: {},
      reasonCounts: {},
      mcCounts: new Map(),
    });
  }
  for (const sv of students) {
    for (const r of sv.s.responses) {
      const st = stats.get(r.itemId);
      if (!st) continue;
      const cls = classifyResponse(st.item, r);
      st.n += 1;
      st.answerCounts[r.answerId] = (st.answerCounts[r.answerId] ?? 0) + 1;
      st.reasonCounts[r.reasonId] = (st.reasonCounts[r.reasonId] ?? 0) + 1;
      if (cls === 'mastery' || cls === 'fragile' || cls === 'false-positive') st.correct += 1;
      if (cls === 'false-positive') st.falsePositives += 1;
      const expressed = expressedMisconceptions(st.item, r);
      if (expressed.length) st.misconceptionHits += 1;
      for (const id of expressed) st.mcCounts.set(id, (st.mcCounts.get(id) ?? 0) + 1);
    }
  }
  const out: ItemStat[] = [];
  for (const st of stats.values()) {
    if (st.n === 0) continue;
    st.fpRate = st.correct ? st.falsePositives / st.correct : 0;
    st.mcRate = st.misconceptionHits / st.n;
    st.correctRate = st.correct / st.n;
    let best: { mc: Misconception; count: number } | undefined;
    for (const [id, count] of st.mcCounts) {
      const mc = mcById.get(id);
      if (mc && (!best || count > best.count)) best = { mc, count };
    }
    const { mcCounts: _drop, ...rest } = st;
    void _drop;
    out.push({ ...rest, topMisconception: best });
  }
  return out;
}

/** Items ranked by a rate, ignoring items seen by too few students to be meaningful. */
export function rankItems(items: ItemStat[], by: 'fpRate' | 'mcRate', classSize: number, limit = 5): ItemStat[] {
  // Small denominators make rates noisy (1 of 2 = 50%): require a minimum number of cases.
  const minN = Math.max(3, Math.round(classSize * 0.1));
  return items
    .filter((it) => (by === 'fpRate' ? it.correct : it.n) >= minN)
    .filter((it) => it[by] > 0)
    .sort((a, b) => b[by] - a[by] || b.n - a.n || a.item.id.localeCompare(b.item.id))
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Smart groups

const MAX_GROUPS = 5;

/** Best transfer questions for a misconception: transfer-only items first, then any tagged item. */
export function transferItems(domain: Domain, misconceptionId: string, count = 2): Item[] {
  const tagged = domain.items.filter((it) => itemMisconceptions(it).includes(misconceptionId));
  const ordered = [...tagged.filter((it) => it.transferOnly), ...tagged.filter((it) => !it.transferOnly)];
  return ordered.slice(0, count);
}

function conceptItems(domain: Domain, conceptId: string, count = 2): Item[] {
  const direct = domain.items.filter((it) => it.conceptId === conceptId);
  const also = domain.items.filter((it) => it.conceptId !== conceptId && it.alsoTests?.includes(conceptId));
  const ordered = [...direct.filter((i) => i.transferOnly), ...direct.filter((i) => !i.transferOnly), ...also];
  return ordered.slice(0, count);
}

export interface LabInfo {
  title: string;
  tagline?: string;
}

function misconceptionPlan(domain: Domain, mc: Misconception, lab: LabInfo | undefined): LessonStep[] {
  const steps: LessonStep[] = [];
  if (mc.labId && lab) {
    steps.push({
      minutes: '0–6',
      title: `Conflict Lab: ${lab.title}`,
      body: `Predict → Observe → Explain. Everyone commits to a prediction first, then runs the simulation together.${hasText(lab.tagline) ? ` ${plain(lab.tagline)}` : ''}`,
      to: `/labs/${mc.labId}`,
      toLabel: 'Open lab',
    });
  } else {
    steps.push({
      minutes: '0–6',
      title: 'Surface the sensible idea',
      body: `Put the idea on the board in students’ own words — “${plain(mc.studentVoice)}” — and ask: where does this work in everyday life? Then show one case where it breaks.`,
    });
  }
  steps.push({
    minutes: '6–9',
    title: 'Bridging analogy',
    body: hasText(mc.bridge) ? plain(mc.bridge) : 'Start from a case students already get right, then move one small step at a time toward the target situation (Clement, 1993).',
  });
  const items = transferItems(domain, mc.id, 2);
  steps.push({
    minutes: '9–13',
    title: 'Transfer check',
    body: items.length
      ? 'Two fresh three-tier questions — answer, reason and confidence. Discuss the reasons, not just the answers.'
      : 'Write two quick questions in a new context and ask for a reason with every answer.',
    items,
  });
  const idea = mc.keyIdeas.find((k) => hasText(k.statement));
  steps.push({
    minutes: '13–15',
    title: 'Exit ticket: teach it back',
    body: idea
      ? `Each student explains, in one or two sentences, to someone who still believes the old idea: “${plain(idea.statement)}”`
      : 'Each student writes one or two sentences explaining the idea to someone who still believes the old one.',
  });
  return steps;
}

function gapPlan(domain: Domain, concept: Concept): LessonStep[] {
  const unlocks = downstreamConcepts(domain, [concept.id]).length;
  const items = conceptItems(domain, concept.id, 2);
  return [
    {
      minutes: '0–4',
      title: 'Warm-up: what do we already know?',
      body: `Quick whiteboard check on ${concept.name}. ${hasText(concept.summary) ? plain(concept.summary) : ''}`.trim(),
    },
    {
      minutes: '4–10',
      title: 'Rebuild the foundation',
      body: `A worked example, then one together, then one alone. This is a foundation${unlocks ? ` that ${unlocks} later concept${unlocks === 1 ? '' : 's'} depend${unlocks === 1 ? 's' : ''} on` : ''} — worth the time.`,
    },
    {
      minutes: '10–15',
      title: 'Transfer check',
      body: items.length ? 'Two three-tier questions; ask for the reason behind every answer.' : 'Two short questions in a fresh context; ask for the reason behind every answer.',
      items,
    },
  ];
}

function extendPlan(domain: Domain): LessonStep[] {
  const challenge = domain.items.filter((i) => i.transferOnly).slice(0, 2);
  return [
    {
      minutes: '0–8',
      title: 'Stretch: transfer to new contexts',
      body: 'Harder, unfamiliar questions. Ask them to predict, then justify, then rate their confidence.',
      items: challenge.length ? challenge : domain.items.slice(-2),
    },
    {
      minutes: '8–15',
      title: 'Peer tutors (the protégé effect)',
      body: 'Pair each student with a group above to explain one idea. Teaching it is how they deepen it (Chase et al., 2009).',
    },
  ];
}

function mixedPlan(): LessonStep[] {
  return [
    {
      minutes: '0–15',
      title: 'Rotating 1-on-1 check-ins',
      body: 'These students each hold a different root. Spend 3–4 minutes with each while the rest of the class works on their group plan.',
    },
  ];
}

/**
 * Groups students by their top root cause into ≤ 5 groups:
 * greedily choose the misconceptions/gaps that cover the most students (each student counted
 * once, by their highest-ranked root), assign every student to the chosen root that ranks
 * highest for them, then add "mixed roots" and "ready to extend" groups when needed.
 */
export function buildGroups(
  domain: Domain,
  students: StudentView[],
  labFor: (id: string) => LabInfo | undefined,
  /** Misconceptions taught to the whole class first; excluded from small-group formation. */
  wholeClassIds: string[] = [],
): SmartGroup[] {
  const skip = new Set(wholeClassIds.map((id) => `misconception:${id}`));
  const mcById = new Map(domain.misconceptions.map((m) => [m.id, m]));
  const conceptById = new Map(domain.concepts.map((c) => [c.id, c]));
  // Each student's candidate roots, in their own priority order (evidenced misconceptions first by
  // engine score, then frontier gaps).
  const candidates = new Map<string, string[]>();
  for (const sv of students) {
    const fromRoots = sv.roots.filter((r) => r.kind === 'misconception' ? sv.held.includes(r.id) : true).map((r) => `${r.kind}:${r.id}`);
    const extraHeld = sv.held.filter((id) => !fromRoots.includes(`misconception:${id}`)).map((id) => `misconception:${id}`);
    candidates.set(sv.s.key, [...fromRoots, ...extraHeld].filter((rid) => !skip.has(rid)));
  }
  const withRoots = students.filter((sv) => (candidates.get(sv.s.key) ?? []).length > 0);
  const noRoots = students.filter((sv) => (candidates.get(sv.s.key) ?? []).length === 0);

  // Greedy cover: up to 4 root groups (5 with the extend group), each root must reach ≥ 2 students.
  const chosen: string[] = [];
  const maxRootGroups = Math.max(1, MAX_GROUPS - (noRoots.length > 0 ? 1 : 0));
  const covered = new Set<string>();
  while (chosen.length < maxRootGroups) {
    const tally = new Map<string, number>();
    for (const sv of withRoots) {
      if (covered.has(sv.s.key)) continue;
      // Weight a student's first root highest: a group should match what they need most.
      (candidates.get(sv.s.key) ?? []).forEach((rid, rank) => {
        if (chosen.includes(rid)) return;
        tally.set(rid, (tally.get(rid) ?? 0) + (rank === 0 ? 1 : 0.6));
      });
    }
    let best: string | undefined;
    let bestScore = 0;
    for (const [rid, score] of tally) {
      // Prefer misconceptions over gaps on ties (they have a targeted repair).
      const adj = score + (rid.startsWith('misconception:') ? 0.01 : 0);
      if (adj > bestScore) {
        best = rid;
        bestScore = adj;
      }
    }
    if (!best || bestScore < 1.2) break; // fewer than ~2 students would join
    chosen.push(best);
    for (const sv of withRoots) if ((candidates.get(sv.s.key) ?? []).includes(best)) covered.add(sv.s.key);
  }

  // Assign each student to the chosen root that ranks highest for them. Then dissolve root groups
  // that ended up with a single member (or that push us past MAX_GROUPS) and re-assign.
  const assign = () => {
    const buckets = new Map<string, StudentView[]>(chosen.map((rid) => [rid, []]));
    const rest: StudentView[] = [];
    for (const sv of withRoots) {
      const target = (candidates.get(sv.s.key) ?? []).find((rid) => buckets.has(rid));
      if (target) buckets.get(target)!.push(sv);
      else rest.push(sv);
    }
    return { buckets, rest };
  };
  let { buckets, rest: mixed } = assign();
  for (;;) {
    const extra = (mixed.length ? 1 : 0) + (noRoots.length ? 1 : 0);
    const sizes = chosen.map((rid) => ({ rid, size: buckets.get(rid)!.length }));
    const tiny = sizes.filter((x) => x.size < 2);
    const tooMany = chosen.length + extra > MAX_GROUPS;
    if (!tiny.length && !tooMany) break;
    const drop = (tiny.length ? tiny : sizes).reduce((a, b) => (b.size < a.size ? b : a));
    chosen.splice(chosen.indexOf(drop.rid), 1);
    ({ buckets, rest: mixed } = assign());
    if (!chosen.length) break;
  }

  const groups: SmartGroup[] = [];
  for (const rid of chosen) {
    const members = buckets.get(rid)!;
    if (!members.length) continue;
    const [kind, id] = rid.split(/:(.*)/s) as ['misconception' | 'gap', string];
    if (kind === 'misconception') {
      const mc = mcById.get(id);
      if (!mc) continue;
      groups.push({
        key: rid,
        kind,
        rootId: id,
        title: mc.name,
        why: wholeClassIds.length ? `Their highest-ranked root after the whole-class lesson.` : `Their highest-ranked root is “${mc.name}”.`,
        members,
        plan: misconceptionPlan(domain, mc, mc.labId ? labFor(mc.labId) : undefined),
      });
    } else {
      const c = conceptById.get(id);
      if (!c) continue;
      groups.push({
        key: rid,
        kind,
        rootId: id,
        title: `Foundation: ${c.name}`,
        why: `A missing foundation, not a misconception — the deepest concept they haven’t got yet.`,
        members,
        plan: gapPlan(domain, c),
      });
    }
  }
  if (mixed.length) {
    groups.push({
      key: 'mixed',
      kind: 'mixed',
      title: 'Mixed roots',
      why: 'Their roots are too rare to group around — check in one-on-one.',
      members: mixed,
      plan: mixedPlan(),
    });
  }
  if (noRoots.length) {
    groups.push({
      key: 'extend',
      kind: 'extend',
      title: 'Ready to extend',
      why: wholeClassIds.length
        ? 'No root beyond the whole-class lesson — ready for harder transfer questions.'
        : 'No root found — solid answers with solid reasons.',
      members: noRoots,
      plan: extendPlan(domain),
    });
  }
  // Largest root groups first; mixed and extend stay last.
  const order = (g: SmartGroup) => (g.kind === 'mixed' ? 1 : g.kind === 'extend' ? 2 : 0);
  return groups.sort((a, b) => order(a) - order(b) || b.members.length - a.members.length);
}

// ---------------------------------------------------------------------------
// Ground-truth check (simulated only)

function truthCheck(domain: Domain, students: StudentView[]): TruthCheck | undefined {
  const sims = students.filter((sv) => sv.s.truth);
  if (!sims.length || sims.length !== students.length) return undefined;
  // Only misconceptions some probe item can reveal are measurable at all.
  const measurable = new Set(domain.items.filter((i) => !i.transferOnly).flatMap(itemMisconceptions));
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let exact = 0;
  for (const sv of sims) {
    const truth = new Set(sv.s.truth!.misconceptions.filter((id) => measurable.has(id)));
    const flagged = new Set(sv.held);
    let ok = true;
    for (const id of flagged) {
      if (truth.has(id)) tp += 1;
      else {
        fp += 1;
        ok = false;
      }
    }
    for (const id of truth) {
      if (!flagged.has(id)) {
        fn += 1;
        ok = false;
      }
    }
    if (ok) exact += 1;
  }
  return {
    truePositives: tp,
    falsePositives: fp,
    falseNegatives: fn,
    precision: tp + fp ? tp / (tp + fp) : 1,
    recall: tp + fn ? tp / (tp + fn) : 1,
    exactStudents: exact,
  };
}

// ---------------------------------------------------------------------------
// The whole analysis

export function analyzeClass(domain: Domain, input: ClassStudent[], labFor: (id: string) => LabInfo | undefined = () => undefined): ClassAnalysis {
  const itemsById = new Map(domain.items.map((i) => [i.id, i]));
  const students = input.filter((s) => s.domainId === domain.id).map((s) => studentView(domain, s, itemsById));
  const n = students.length;
  const correctCount = students.reduce((a, s) => a + s.correct, 0);
  const fpCount = students.reduce((a, s) => a + s.falsePositives, 0);
  const prevalence: PrevalenceRow[] = domain.misconceptions
    .map((mc) => {
      const holders = students.filter((s) => s.held.includes(mc.id)).sort((a, b) => b.p[mc.id] - a.p[mc.id]);
      const probedStudents = students.filter((s) => s.probed.has(mc.id));
      return {
        mc,
        count: holders.length,
        share: n ? holders.length / n : 0,
        probedCount: probedStudents.length,
        meanP: mean(probedStudents.map((s) => s.p[mc.id])),
        students: holders,
        labId: mc.labId,
        suggestion: suggestGroup(holders.length, n),
      };
    })
    .sort((a, b) => b.count - a.count || b.meanP - a.meanP || a.mc.name.localeCompare(b.mc.name));
  // At most two whole-class roots: held by at least half the class (and at least 4 students).
  const wholeClass: SmartGroup[] = prevalence
    .filter((r) => r.suggestion.kind === 'whole')
    .slice(0, 2)
    .map((r) => ({
      key: `whole:${r.mc.id}`,
      kind: 'whole' as const,
      rootId: r.mc.id,
      title: r.mc.name,
      why: `${r.count} of ${n} students hold it — teach it to everyone before splitting into groups.`,
      members: r.students,
      plan: misconceptionPlan(domain, r.mc, r.mc.labId ? labFor(r.mc.labId) : undefined),
    }));
  return {
    domain,
    students,
    n,
    avgTrad: mean(students.map((s) => s.trad)),
    avgUnd: mean(students.map((s) => s.und)),
    hiddenCount: students.filter((s) => s.hidden).length,
    fpShare: correctCount ? fpCount / correctCount : 0,
    fpCount,
    correctCount,
    totalResponses: students.reduce((a, s) => a + s.answered, 0),
    prevalence,
    items: itemStats(domain, students),
    wholeClass,
    groups: buildGroups(domain, students, labFor, wholeClass.map((g) => g.rootId!)),
    truthCheck: truthCheck(domain, students),
  };
}

// ---------------------------------------------------------------------------
// CSV export

/** Neutralises spreadsheet formula injection and quotes as needed (RFC 4180). */
export function csvCell(v: string | number | boolean | undefined | null): string {
  if (v === undefined || v === null) return '';
  let s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** The class table as CSV. Unprobed misconception cells are left blank (no evidence either way). */
export function classCsv(a: ClassAnalysis, order: StudentView[] = a.students): string {
  const mcs = a.domain.misconceptions;
  const conceptName = (id: string) => a.domain.concepts.find((c) => c.id === id)?.name ?? id;
  const mcName = (id: string) => mcs.find((m) => m.id === id)?.name ?? id;
  const header = [
    'student',
    'domain',
    'source',
    'items_answered',
    'traditional_score',
    'understanding_score',
    'false_positives',
    'hidden_struggler',
    'held_misconceptions',
    'top_root_cause',
    ...mcs.map((m) => `p_held:${m.id}`),
  ];
  const rows = order.map((sv) => {
    const top = sv.roots[0];
    return [
      sv.s.name,
      a.domain.name,
      sv.s.source,
      sv.answered,
      r2(sv.trad),
      r2(sv.und),
      sv.falsePositives,
      sv.hidden ? 'yes' : 'no',
      sv.held.map(mcName).join('; '),
      top ? (top.kind === 'misconception' ? mcName(top.id) : `Gap: ${conceptName(top.id)}`) : '',
      ...mcs.map((m) => (sv.probed.has(m.id) ? r2(sv.p[m.id]) : '')),
    ];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Triggers a client-side download (no network). */
export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([mime.startsWith('text/csv') ? '﻿' + text : text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
