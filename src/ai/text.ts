/**
 * Small, dependency-free text helpers shared by the offline teach-back engine,
 * the offline reason classifier and the Claude prompt builders.
 *
 * Everything here is deterministic and pure (no Date/Math.random).
 */

/* ------------------------------------------------------------------ regex -- */

const RE_CACHE = new Map<string, RegExp>();
const NEVER = /$^/;

/**
 * Compile a content-authored regex source (case-insensitive). Invalid sources
 * never throw — they compile to a pattern that matches nothing. Results are cached.
 */
export function safeRe(src: string): RegExp {
  const hit = RE_CACHE.get(src);
  if (hit) return hit;
  let re: RegExp;
  try {
    re = new RegExp(src, 'i');
  } catch {
    re = NEVER;
  }
  RE_CACHE.set(src, re);
  return re;
}

/* --------------------------------------------------------- normalisation -- */

/** Unify curly quotes/dashes and collapse whitespace so patterns see clean text. */
export function cleanText(text: string): string {
  return text
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Learner-text normalisation for MATCHING only (never shown back verbatim): restores dropped
 * apostrophes ("dont" → "don't", so negation is noticed) and fixes the misspellings 8th–10th
 * graders most often make on Taproot's key words ("dosent", "allready", "peices", "fricton",
 * "enviroment", "strait line"…). Content patterns can then stay readable instead of encoding
 * every typo. Applied on top of `cleanText`.
 */
const LEARNER_FIXES: [RegExp, string][] = [
  // dropped apostrophes / misspelt contractions
  [/\b(?:dont)\b/gi, "don't"],
  [/\b(?:doesnt|dosent|dosnt|doesent|dosen'?t|doesen'?t|does'nt)\b/gi, "doesn't"],
  [/\b(?:didnt|didint|dident|did'nt)\b/gi, "didn't"],
  [/\bcant\b/gi, "can't"],
  [/\b(?:wont)\b/gi, "won't"],
  [/\b(?:isnt|is'nt)\b/gi, "isn't"],
  [/\b(?:arent)\b/gi, "aren't"],
  [/\b(?:wasnt|wasent)\b/gi, "wasn't"],
  [/\b(?:werent)\b/gi, "weren't"],
  [/\b(?:wouldnt|wouldent)\b/gi, "wouldn't"],
  [/\b(?:couldnt|couldent)\b/gi, "couldn't"],
  [/\b(?:shouldnt|shouldent)\b/gi, "shouldn't"],
  [/\b(?:havent)\b/gi, "haven't"],
  [/\b(?:hasnt)\b/gi, "hasn't"],
  [/\b(?:theres)\b/gi, "there's"],
  [/\b(?:thats)\b/gi, "that's"],
  [/\bu\b/gi, 'you'],
  // everyday misspellings
  [/\b(?:becuase|becasue|beacuse|becuz|becaus|bcuz)\b/gi, 'because'],
  [/\b(?:allready|alredy|allredy|alreddy)\b/gi, 'already'],
  [/\bbefor\b/gi, 'before'],
  [/\bcompairing\b/gi, 'comparing'],
  [/\bcompaire?(s|d)?\b/gi, 'compare$1'],
  [/\bseperat/gi, 'separat'],
  [/\b(?:usefull)\b/gi, 'useful'],
  [/\b(?:comon)\b/gi, 'common'],
  [/\boposit/gi, 'opposit'],
  // maths
  [/\bpeice(s?)\b/gi, 'piece$1'],
  [/\bhund(?:r?e?n?)th(s?)\b/gi, 'hundredth$1'],
  [/\bthousan(?:d?)ths\b/gi, 'thousandths'],
  [/\bdecimel/gi, 'decimal'],
  [/\bnumerat[ae]r/gi, 'numerator'],
  [/\bdenominat[ae]r/gi, 'denominator'],
  [/\bsimpl(?:[iy])?f(y|ied|ies|ying)\b/gi, 'simplif$1'],
  [/\bstud[ae]nt/gi, 'student'],
  [/\bprof+es+[oe]r/gi, 'professor'],
  // physics
  [/\bac+e?l+[ae]?r[ae]?t/gi, 'accelerat'],
  [/\bfri(?:c|ct|ci)(?:t)?i?on\b/gi, 'friction'],
  [/\bresist[ae]nce\b/gi, 'resistance'],
  [/\bwieght/gi, 'weight'],
  [/\bstreng(?:ht|h)\b/gi, 'strength'],
  [/\bbal+[ae]nc/gi, 'balanc'],
  [/\bgrav(?:a|i)t+y\b/gi, 'gravity'],
  [/\bvel(?:o|a)(?:s|c)[ie]?ty\b/gi, 'velocity'],
  [/\b(?:strait|straigt|stright|staight|striaght|straght|stragiht)\b/gi, 'straight'],
  [/\btang[ae]nt/gi, 'tangent'],
  // biology
  [/\bstrech/gi, 'stretch'],
  [/\benvi(?:ro|or|r|orn)n?ment(s?)\b/gi, 'environment$1'],
  [/\bbabys\b/gi, 'babies'],
  [/\bac+ident/gi, 'accident'],
  [/\bmutat?(?:oi|io|i)n/gi, 'mutation'],
  [/\b(?:camoflage|camoflauge|camaflauge|camoflague|camaflage|camouflauge)\b/gi, 'camouflage'],
  [/\bsurviv(?:ng)\b/gi, 'surviving'],
  [/\breproduse/gi, 'reproduce'],
  [/\bthier\b/gi, 'their'],
];

export function normalizeLearner(text: string): string {
  let t = cleanText(text);
  for (const [re, to] of LEARNER_FIXES) t = t.replace(re, to);
  return t;
}

/** Lower-case, punctuation-free form used for "have I said this before?" checks. */
export function normalizeForCompare(text: string): string {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip the RichText markdown subset (**bold**, *italic*, `code`). */
export function stripMarkdown(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1');
}

/** Is this content field still an authoring placeholder? */
export function isPlaceholder(text: string | undefined): boolean {
  return !text || /^\s*(todo|tbd|xxx)\b/i.test(text);
}

/* ---------------------------------------------------------------- words -- */

export function words(text: string): string[] {
  return cleanText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

export function wordCount(text: string): number {
  return words(text).length;
}

export const STOPWORDS = new Set(
  (
    'a an the and or but if then so of to in on at by for with from into onto over under about as is are was were be been ' +
    'being am do does did doing done have has had having it its it\'s this that these those there their they them he she ' +
    'his her him we us our you your yours i me my mine what which who whom whose when where why how all any both each ' +
    'few more most other some such no nor not only own same than too very can could will would shall should may might ' +
    'must just also because while until again further once here out up down off above below between through during ' +
    'before after like get gets got go goes going thing things stuff really kind sort lot lots much many well yeah yes ' +
    'ok okay um uh hmm oh think thinks thought know knows say says said make makes made way ways one two even still ' +
    'actually basically something anything everything nothing someone somebody everyone people dont doesnt isnt arent ' +
    'wasnt werent cant wont didnt im youre theyre thats whats lets'
  ).split(/\s+/),
);

/** Very small suffix-stripping stemmer: good enough to match "forces"/"force", "pushing"/"push". */
export function stem(word: string): string {
  let w = word.toLowerCase().replace(/'s$/, '').replace(/'/g, '');
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) w = w.slice(0, -3) + 'y';
  else if (w.endsWith('sses')) w = w.slice(0, -2);
  else if (w.endsWith('es') && /(sh|ch|x|z|ss)es$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) w = w.slice(0, -1);
  if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('ly') && w.length > 4) w = w.slice(0, -2);
  // collapse doubled final consonant left by -ing/-ed ("stopping" -> "stopp" -> "stop")
  if (/([bdgklmnprt])\1$/.test(w)) w = w.slice(0, -1);
  if (w.endsWith('e') && w.length > 4) w = w.slice(0, -1);
  return w;
}

/** Stemmed content words (no stopwords, length >= 3). */
export function contentStems(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of words(text)) {
    const bare = w.replace(/'/g, '');
    if (bare.length < 3 || STOPWORDS.has(w) || STOPWORDS.has(bare) || /^\d+$/.test(bare)) continue;
    out.add(stem(bare));
  }
  return out;
}

/** Map stem -> first surface form, for quoting a learner's own word back to them. */
export function surfaceForms(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const w of words(text)) {
    const bare = w.replace(/'/g, '');
    if (bare.length < 3 || STOPWORDS.has(w) || STOPWORDS.has(bare)) continue;
    const s = stem(bare);
    if (!out.has(s)) out.set(s, bare);
  }
  return out;
}

/** Overlap coefficient |A∩B| / min(|A|,|B|) — robust for short vs. long texts. */
export function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.min(a.size, b.size);
}

/** Jaccard similarity of two stem sets. */
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (a.size + b.size - n);
}

/* ------------------------------------------------------------ sentences -- */

export function sentences(text: string): string[] {
  return cleanText(stripMarkdown(text))
    .split(/(?<=[.!?])\s+(?=["'(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function firstSentence(text: string): string {
  return sentences(text)[0] ?? '';
}

/** Remove trailing punctuation/space (keeps internal punctuation). */
export function trimEndPunct(s: string): string {
  return s.replace(/[\s.!?;:,]+$/u, '');
}

/** Lower-case the first letter unless it starts an acronym, "I", or a number. */
export function lowerFirst(s: string): string {
  const m = /^([\s"'‘“]*)([\s\S]*)$/.exec(s) ?? ['', '', s];
  const lead = m[1].replace(/\s+/g, '');
  const t = m[2];
  if (!t) return lead;
  // Keep "I", acronyms, CamelCase and single-letter variables ("F = ma", "S is the number…").
  if (/^I\b/.test(t) || /^[A-Z]{2,}/.test(t) || /^[A-Z][a-z]*[A-Z]/.test(t) || /^[B-HJ-Z](?=\s*[=+×\-]|\s+(is|means|stands)\b)/.test(t)) return lead + t;
  return lead + t.charAt(0).toLowerCase() + t.slice(1);
}

export function upperFirst(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Make a content sentence usable inline: "The puck stops." -> "the puck stops". */
export function inline(s: string): string {
  let t = trimEndPunct(cleanText(stripMarkdown(s)));
  // Strip quotes only when they wrap the WHOLE sentence (keeps "…faster or 'started it'" intact).
  const wrapped = /^(["'])([^"']*)\1$/.exec(t);
  if (wrapped) t = wrapped[2];
  return lowerFirst(t);
}

/** First `n` words of a sentence (used for cloze-style hints). */
export function leadingWords(s: string, fraction: number, min = 3): string {
  const ws = trimEndPunct(cleanText(stripMarkdown(s))).split(' ');
  const n = Math.max(min, Math.min(ws.length - 2, Math.round(ws.length * fraction)));
  return ws.slice(0, Math.max(1, n)).join(' ');
}

/* ---------------------------------------------------------- determinism -- */

/** FNV-1a 32-bit hash — stable across runs and platforms. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic rotation of an array starting at an offset derived from `seed`. */
export function rotate<T>(arr: readonly T[], seed: number): T[] {
  if (!arr.length) return [];
  const k = seed % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

/* -------------------------------------------- negation-aware matching ----- */

/** Negators that flip a verb phrase ("doesn't keep moving", "is not the same"). */
const VERB_NEGATOR = /\b(not|never|no longer|cannot)\b|n't\b/i;
/** Phrases that attribute an idea to someone else or reject it ("you think…", "it's a myth that…"). */
const ATTRIBUTION_BEFORE =
  /\b(you|sprout|people|some|many|most|lots of|kids|students|everyone|they)\s+(might\s+|may\s+|probably\s+|often\s+|usually\s+)?(think|thinks|thought|say|says|said|believe|believes|feel|feels|assume|assumes)\b|\b(used to|we used to|i used to)\s+(think|believe)\b|\b(it|that)\s+(might|may|can|could|does|would)\s+(seem|feel|look)\b|\bit seems\b|\bseems like\b|\b(not|isn't|is not|it's not|its not)\s+true\b|\bmyth\b|\bmisconception\b|\bmistake\b|\bwrong\b|\bfalse\b|\bnot because\b/i;
const REJECTION_AFTER =
  /^\W*(is|are|was|were|that's|thats|which is)\s+(wrong|false|incorrect|a myth|not true|not right|a misconception|a mistake)\b|^\W*(isn't|is not|aren't)\s+(true|right|correct)\b/i;
/** "X doesn't happen because …" — a denied cause, when a second "because" clause gives the real one. */
const NOT_BECAUSE_BEFORE =
  /\b(?:don't|doesn't|didn't|do not|does not|did not|isn't|is not|aren't|are not|wasn't|was not|weren't|won't|will not)\s+(?:\w+\s+){0,3}(?:just\s+|only\s+|simply\s+)?because\s+(?:of\s+)?(?:\w+\s+){0,3}$/i;
const SECOND_BECAUSE_AFTER = /^[^.!?]{0,60}?(?:,|;|\s-\s|\bbut\b|\binstead\b)[^.!?]{0,40}?\b(?:because|due to)\b/i;
/** Clause boundaries: punctuation and coordinating/subordinating conjunctions. */
const CLAUSE_SPLIT = /[.;:!?()]|,|\s-\s|\b(but|so|because|and|then|yet|although|though|while|whereas|however)\b/gi;

/** Does a pattern SOURCE itself contain a negation (so a negator inside the match is part of the idea)? */
const SRC_NEGATION = /\b(not|never|no|cannot|without|nothing)\b|n'|n\u2019|n\\?'|\b(dont|doesnt|isnt|arent|wont|cant|didnt)\b/i;

function hasNegationToken(text: string): boolean {
  return VERB_NEGATOR.test(text);
}

function lastClause(prefix: string): string {
  let idx = 0;
  let m: RegExpExecArray | null;
  CLAUSE_SPLIT.lastIndex = 0;
  while ((m = CLAUSE_SPLIT.exec(prefix))) idx = m.index + m[0].length;
  return prefix.slice(idx);
}

function lastSentence(prefix: string): string {
  const parts = prefix.split(/[.!?]/);
  return parts[parts.length - 1] ?? '';
}

export interface MatchResult {
  matched: boolean;
  /** The pattern matched but the learner negated or rejected it ("heavier things DON'T fall faster"). */
  negated: boolean;
  text?: string;
}

/**
 * Match a content pattern against learner text, noticing simple negation:
 * - a verb negator in the 3 words before the match, in the same clause ("it does not keep moving");
 * - a negator inside the match that the pattern itself does not contain ("heavy things don't fall faster");
 * - (optionally) attribution/rejection framing ("you think…", "it's a myth that…", "…is wrong").
 */
export function matchPattern(src: string, rawText: string, opts: { attribution?: boolean } = {}): MatchResult {
  const text = normalizeLearner(rawText);
  const re = safeRe(src);
  const m = re.exec(text);
  if (!m) return { matched: false, negated: false };
  const before = text.slice(0, m.index);
  const window = lastClause(before).trim().split(/\s+/).slice(-3).join(' ');
  let negated = hasNegationToken(window);
  if (!negated && hasNegationToken(m[0]) && !SRC_NEGATION.test(src)) negated = true;
  if (!negated && opts.attribution) {
    const sentencePrefix = lastSentence(before);
    if (ATTRIBUTION_BEFORE.test(sentencePrefix)) negated = true;
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 60);
    if (REJECTION_AFTER.test(after)) negated = true;
    // "Things DON'T stop because the push runs out, they stop because of friction."
    if (NOT_BECAUSE_BEFORE.test(sentencePrefix) && SECOND_BECAUSE_AFTER.test(text.slice(m.index + m[0].length, m.index + m[0].length + 120)))
      negated = true;
  }
  return { matched: true, negated, text: m[0] };
}

/** True if any pattern matches without being negated. */
export function anyPositive(patterns: readonly string[], text: string, opts: { attribution?: boolean } = {}): boolean {
  return patterns.some((p) => {
    const r = matchPattern(p, text, opts);
    return r.matched && !r.negated;
  });
}

export interface Span {
  start: number;
  end: number;
}

/**
 * The tightest-starting match of a pattern (latest start position), so greedy `.*` patterns
 * don't swallow a whole sentence. Offsets refer to `cleanText(text)`.
 */
export function tightSpan(src: string, rawText: string): Span | null {
  const text = normalizeLearner(rawText);
  const re = safeRe(src);
  const first = re.exec(text);
  if (!first) return null;
  let best: Span = { start: first.index, end: first.index + first[0].length };
  for (let guard = 0; guard < 200; guard++) {
    const from = best.start + 1;
    if (from >= text.length) break;
    const m = re.exec(text.slice(from));
    if (!m) break;
    best = { start: from + m.index, end: from + m.index + m[0].length };
  }
  return best;
}

export function spansOverlap(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Does the text contain a verb negator or an explicit rejection ("not true", "wrong")? */
export function hasRejection(text: string): boolean {
  const t = normalizeLearner(text);
  return VERB_NEGATOR.test(t) || /\b(wrong|false|myth|not true|isn't true|incorrect)\b/i.test(t);
}
