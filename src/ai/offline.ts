/**
 * OFFLINE TEACH-BACK ENGINE — Sprout's brain when no API key is configured.
 *
 * A deterministic dialogue manager for Sprout, a curious, slightly goofy seedling who
 * sincerely believes the misconception (`studentVoice`) until the learner teaches it
 * otherwise (learning-by-teaching / protégé effect).
 *
 * The engine is stateless: every call replays the conversation history, so it works
 * with any UI and survives reloads. Per learner turn it:
 *   1. detects key ideas (negation-aware regex over `keyIdeas[].patterns`), cumulatively;
 *   2. detects the misconception (`flagPatterns`) in the latest message only, ignoring
 *      negated or attributed uses ("heavier things DON'T fall faster", "you think…");
 *   3. picks a dialogue move:
 *        misconception re-expressed  → happily agree, then raise a cognitive conflict
 *        new key idea(s)             → paraphrase in Sprout's words + ask about an uncovered idea
 *        nothing new                 → scaffold question → bridge hint → cloze hint → full statement
 *        idk / very short / off-topic / frustrated / asks Sprout → kind, specific nudges
 *        everything covered          → celebrate (understood)
 *   4. renders a 1–3 sentence line, never repeating anything Sprout already said.
 *
 * Variation is deterministic (FNV hash of misconception id + turn + move), so the same
 * conversation always yields the same replies — testable and reproducible.
 */
import type { Domain, Item, KeyIdea, Misconception } from '../content/schema';
import type { ReasonClassification, SproutContext, SproutResult, SproutTurn } from './types';
import {
  anyPositive,
  hasRejection,
  matchPattern,
  normalizeLearner,
  spansOverlap,
  tightSpan,
  type Span,
  cleanText,
  contentStems,
  firstSentence,
  hash,
  inline,
  isPlaceholder,
  jaccard,
  leadingWords,
  lowerFirst,
  normalizeForCompare,
  overlap,
  rotate,
  sentences,
  stem,
  STOPWORDS,
  surfaceForms,
  trimEndPunct,
  upperFirst,
  wordCount,
  words,
} from './text';

/* ===================================================================== types */

export type SproutMove =
  | 'celebrate'
  | 'post-understood'
  | 'conflict'
  | 'relapse'
  | 'mixed'
  | 'paraphrase'
  | 'scaffold'
  | 'near-miss'
  | 'hint-bridge'
  | 'hint-cloze'
  | 'hint-statement'
  | 'nudge-short'
  | 'nudge-empty'
  | 'idk'
  | 'offtopic'
  | 'frustrated'
  | 'asked-sprout'
  | 'deny';

/** SproutResult plus the engine's reasoning (handy for tests / analytics; ignored by the UI). */
export interface OfflineTurn extends SproutResult {
  move: SproutMove;
  /** Key idea the reply steers toward (if any). */
  targetIdeaId?: string;
  /** Key ideas newly covered by the latest learner message. */
  newlyCovered: string[];
}

/** Optional context about the conflict lab the learner just ran. */
export interface LabHint {
  title?: string;
  /** One sentence describing what the experiment showed, e.g. "Both balls landed at the same time." */
  observation?: string;
}

export interface OfflineOptions {
  /** Key ideas already credited by earlier turns (e.g. by Claude) — merged so coverage is monotonic. */
  priorCovered?: Iterable<string>;
  lab?: LabHint | null;
}

/* ============================================================ preparation */

interface PreparedQuestion {
  text: string;
  ideaId?: string;
  conflicty: boolean;
}

interface Prepared {
  m: Misconception;
  ideas: KeyIdea[];
  ideaStems: Map<string, Set<string>>;
  /** Statement stems + literal words of the idea's regex patterns (the words the matcher listens for). */
  ideaVocab: Map<string, Set<string>>;
  questions: PreparedQuestion[];
  flags: string[];
  bridgeHint?: string;
  /** Sentences from the explanation describing where the idea breaks (conflict material). */
  breaks: string[];
  voice: string;
  voiceInline: string;
  voiceStems: Set<string>;
  topicStems: Set<string>;
}

const PREPARED = new WeakMap<Misconception, Prepared>();

const DOMAIN_STEMS = new WeakMap<Domain, Set<string>>();

/** Vocabulary of a whole domain (names, summaries, all misconceptions) for on/off-topic checks. */
function domainStems(domain: Domain | undefined): Set<string> {
  if (!domain) return new Set();
  const hit = DOMAIN_STEMS.get(domain);
  if (hit) return hit;
  const text = [
    domain.name,
    domain.subject,
    domain.tagline,
    ...(domain.concepts ?? []).map((c) => `${c.name} ${c.summary}`),
    ...(domain.misconceptions ?? []).map((m) => `${m.name} ${m.studentVoice}`),
  ]
    .filter((t) => t && !isPlaceholder(t))
    .join(' ');
  const stems = contentStems(text);
  DOMAIN_STEMS.set(domain, stems);
  return stems;
}

function prepare(m: Misconception): Prepared {
  const hit = PREPARED.get(m);
  if (hit) return hit;

  const ideas = (m.keyIdeas ?? []).filter((k) => k && k.id && Array.isArray(k.patterns));
  const ideaStems = new Map<string, Set<string>>();
  const ideaVocab = new Map<string, Set<string>>();
  for (const k of ideas) {
    const st = isPlaceholder(k.statement) ? new Set<string>() : contentStems(k.statement);
    ideaStems.set(k.id, st);
    ideaVocab.set(k.id, new Set([...st, ...patternVocab(k.patterns)]));
  }

  const questions = mapQuestions(
    (m.sproutQuestions ?? []).filter((q) => !isPlaceholder(q) && q.trim().length > 4).map((raw) => ensureQuestion(cleanText(raw))),
    ideas,
    ideaVocab,
  );

  const bridge = isPlaceholder(m.bridge) ? '' : firstSentence(m.bridge);
  const voice = isPlaceholder(m.studentVoice) ? 'I already know how this works' : cleanText(m.studentVoice);

  const topicText = [m.name, m.studentVoice, m.explanation, m.bridge, ...ideas.map((k) => k.statement), ...(m.sproutQuestions ?? [])]
    .filter((t) => t && !isPlaceholder(t))
    .join(' ');

  const p: Prepared = {
    m,
    ideas,
    ideaStems,
    ideaVocab,
    questions,
    flags: (m.flagPatterns ?? []).filter((f) => !isPlaceholder(f)),
    bridgeHint: bridge && bridge.length <= 240 ? bridge : bridge ? trimToLength(bridge, 220) : undefined,
    breaks: breakSentences(m.explanation),
    voice,
    voiceInline: inline(firstSentence(voice) || voice),
    voiceStems: new Set([...contentStems(voice), ...(isPlaceholder(m.name) ? [] : contentStems(m.name))]),
    topicStems: contentStems(topicText),
  };
  PREPARED.set(m, p);
  return p;
}

/** "On frictionless ice, a moving puck just keeps going." — explanation sentences that show the idea failing. */
function breakSentences(explanation: string | undefined): string[] {
  if (isPlaceholder(explanation)) return [];
  return sentences(explanation ?? '')
    .slice(1)
    .reverse()
    .filter(
      (s) =>
        s.length >= 30 &&
        s.length <= 170 &&
        !/\b(you|your|we|our|i|my)\b/i.test(s) &&
        !/\b(sense|sensible|everyday|natural|intuitive|reasonable|understandable|experience|common|misconception|research|students?)\b/i.test(s),
    )
    .map((s) => inline(s.replace(/^(but|however|yet|and|so)\b,?\s*/i, '')))
    .filter(
      (s) =>
        !/\?$/.test(s) &&
        // Needs context ("that small tilt…", "this is why…") or is an instruction ("Load it more…").
        !/^(that|this|these|those|it|its|they|their|such|here|there|which)\b/i.test(s) &&
        !/^(load|think|imagine|try|picture|look|notice|consider|remember|watch|compare|push|drop|put|take|ask|start)\b/i.test(s) &&
        // Concessions that actually SUPPORT the everyday idea ("spinning balls really do bend…").
        !/\b(really do|really does|it is true|it's true|indeed|different kind|another kind)\b/i.test(s),
    );
}

/** Key-idea statements phrased as instructions ("Add a zero…", "Compare tenths first…", "To keep the ratio, multiply…"). */
function isImperative(statement: string): boolean {
  return /^\s*(add|look|compare|check|test|multiply|divide|keep|put|use|try|think|start|count|write|draw|to)\b/i.test(statement);
}

/** Literal words inside regex sources ("force.*(change|slow)" → force, change, slow). */
function patternVocab(patterns: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const src of patterns) {
    const literal = src.replace(/\\[a-z]/gi, ' ').replace(/\[[^\]]*\]/g, ' ');
    for (const w of literal.match(/[a-z]{3,}/gi) ?? []) {
      const lw = w.toLowerCase();
      if (!STOPWORDS.has(lw)) out.add(stem(lw));
    }
  }
  return out;
}

/** Questions keep their own ending ("…as evolved as me? That feels so weird!"); only a question-less line gains "?". */
function ensureQuestion(q: string): string {
  const t = q.trim();
  return /\?/.test(t) ? t : `${trimEndPunct(t)}?`;
}

/**
 * Attach each Sprout question to the key idea it leads toward (lexical overlap with the idea's
 * statement + pattern vocabulary, +1 if the question itself uses the idea's language). Then make
 * the mapping coverage-aware: an idea left without any question borrows the most related question
 * from an idea that has two or more, so Sprout can steer toward EVERY idea, not just the popular one.
 */
function mapQuestions(texts: string[], ideas: KeyIdea[], ideaVocab: Map<string, Set<string>>): PreparedQuestion[] {
  const scores = texts.map((text) => {
    const qs = contentStems(text);
    return ideas.map((k) => overlap(qs, ideaVocab.get(k.id) ?? new Set()) + (anyPositive(k.patterns, text) ? 1 : 0));
  });
  const owner = scores.map((row) => {
    let best = -1;
    row.forEach((s, i) => {
      if (s >= 0.2 && (best < 0 || s > row[best])) best = i;
    });
    return best;
  });
  ideas.forEach((_, i) => {
    if (owner.includes(i)) return;
    let pick = -1;
    scores.forEach((row, q) => {
      const from = owner[q];
      const spare = from < 0 || owner.filter((o) => o === from).length >= 2;
      if (spare && row[i] >= 0.15 && (pick < 0 || row[i] > scores[pick][i])) pick = q;
    });
    if (pick >= 0) owner[pick] = i;
  });
  return texts.map((text, q) => ({
    text,
    ideaId: owner[q] >= 0 ? ideas[owner[q]].id : undefined,
    conflicty: /\b(but|why|how come|what about|then how|then why|so why|wouldn't|would it|if)\b/i.test(text),
  }));
}

function trimToLength(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' - '), cut.lastIndexOf('; '));
  return `${(at > 60 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(' '))).trim()}…`;
}

/* =============================================================== analysis */

export interface TextAnalysis {
  /** Key idea ids this text expresses (negation-aware). */
  ideas: string[];
  /** The text itself expresses the misconception (negated/attributed uses ignored). */
  flagged: boolean;
  /** The text mentions the misconception only to reject it ("it's a myth that heavier things fall faster"). */
  rejected: boolean;
}

/** Analyze one learner message against a misconception (exported for the UI and tests). */
export function analyzeTeachBack(m: Misconception, text: string): TextAnalysis {
  const p = prepare(m);
  return analyze(p, text);
}

function analyze(p: Prepared, text: string): TextAnalysis {
  const flagSpans: Span[] = [];
  let rejected = false;
  for (const f of p.flags) {
    const r = matchPattern(f, text, { attribution: true });
    if (r.matched && !r.negated) {
      const sp = tightSpan(f, text);
      if (sp) flagSpans.push(sp);
    } else if (r.matched) rejected = true;
  }
  const flagged = flagSpans.length > 0;
  // A key idea only counts if its words aren't the very words that voiced the misconception
  // (e.g. "it needs a force to KEEP GOING" must not credit "keeps going").
  const ideas = p.ideas
    .filter((k) =>
      k.patterns.some((pat) => {
        const r = matchPattern(pat, text);
        if (!r.matched || r.negated) return false;
        if (!flagged) return true;
        const sp = tightSpan(pat, text);
        return !!sp && !flagSpans.some((f) => spansOverlap(f, sp));
      }),
    )
    .map((k) => k.id);
  return { ideas, flagged, rejected: rejected && !flagged };
}

type Category =
  | 'empty'
  | 'idk'
  | 'frustrated'
  | 'asks-answer'
  | 'asks-why'
  | 'thinking'
  | 'greeting'
  | 'bye'
  | 'question'
  | 'deny'
  | 'agree'
  | 'short'
  | 'offtopic'
  | 'attempt';

const RE_IDK =
  /\b(idk|dunno|no idea|not sure|unsure|no clue|don'?t know|dont know|do not know|don'?t get it|i forget|i forgot|forgot|beats me|confused|i'?m lost|no clue|help me|help)\b/i;
const RE_FRUSTRATED =
  /\b(stupid|dumb|idiot|shut up|hate|boring|sucks?|too hard|so hard|this is hard|annoying|whatever|f+u+c+k\w*|shit\w*|crap|wtf|ugh+|bored)\b/i;
const RE_ASKS_ANSWER = /\b(tell me( the answer)?|what'?s the answer|what is the answer|give me the answer|just say it|you tell me|the answer is what)\b/i;
const RE_THINKING = /^(h+m+|u+m+|u+h+m*|e+r+m*|m+h*m+|hm+|ah+|oh+|mhm|lemme think|let me think|thinking|wait|hold on|one sec(ond)?)$/i;
const RE_GREETING = /^(hi+|hello+|hey+|yo|hiya|howdy|sup|good (morning|afternoon|evening))\b/i;
const RE_BYE = /^(bye+|goodbye|see ya|see you|cya|thanks?|thank you|ty|gotta go|i'?m done|done)\b/i;
const RE_ASKS_WHY =
  /\b(why do you (think|believe|say)|why would you|how do you know|what makes you (think|say|believe)|why is that|why\?$|how come\?$)/i;
const RE_QUESTION_START = /^(what|why|how|is|are|do|does|did|can|could|would|should|will|who|where|when|which)\b/i;
const RE_DENY =
  /^(no+|nope|nah|wrong|not true|not really|not quite|incorrect|false|that'?s (not true|wrong|incorrect|false|not right|not it)|that is (wrong|not true|incorrect)|you'?re wrong|you are wrong|it doesn'?t|it does not|it isn'?t|they don'?t)\b/i;
const RE_AGREE =
  /^(yes+|yeah|yep|yup|ya|yas|true|correct|right|exactly|i agree|agreed|totally|definitely|of course|sure|you'?re right|you are right|that'?s (right|true|correct)|that is (right|true|correct))\b/i;

function categorize(p: Prepared, text: string, domain?: Domain): Category {
  const t = normalizeLearner(text);
  const ws = words(t);
  const n = ws.length;
  const bare = t.toLowerCase().replace(/[^a-z' ]/g, '').trim();
  if (n && n <= 3 && RE_THINKING.test(bare)) return 'thinking';
  if (!n || isGibberish(ws)) return 'empty';
  if (n <= 4 && RE_GREETING.test(bare)) return 'greeting';
  if (n <= 5 && RE_BYE.test(bare)) return 'bye';
  if (RE_FRUSTRATED.test(t) && n <= 12) return 'frustrated';
  if (RE_IDK.test(t) && n <= 9) return 'idk';
  if (RE_ASKS_ANSWER.test(t)) return 'asks-answer';
  if (RE_ASKS_WHY.test(t) && n <= 10) return 'asks-why';
  if (n <= 6 && RE_AGREE.test(t)) return 'agree';
  if (n <= 7 && RE_DENY.test(t)) return 'deny';
  if (/\?\s*$/.test(t) && (n <= 14 || RE_QUESTION_START.test(t))) return 'question';
  if (n <= 3) return 'short';
  const stems = contentStems(t);
  if (stems.size >= 3 && !RE_REASONING.test(t)) {
    const dom = domainStems(domain);
    let shared = 0;
    for (const s of stems) if (p.topicStems.has(s) || dom.has(s) || SCIENCE_STEMS.has(s)) shared++;
    if (shared === 0) return 'offtopic';
  }
  return 'attempt';
}

/** Explaining words: a message using them is an attempt, even with unfamiliar vocabulary. */
const RE_REASONING = /\b(because|since|so that|means|therefore|causes?|caused|makes? it|due to|that's why|which is why)\b/i;

/** General science/maths vocabulary that is never "off-topic" in Taproot's domains. */
const SCIENCE_STEMS = new Set(
  (
    'energy motion move moving speed velocity force push pull gravity mass weight heavy light fast slow object stop ' +
    'friction air ground fall drop ball car ice surface table experiment test result happen reason why number fraction ' +
    'half third quarter whole part piece equal equals bigger smaller larger less more multiply divide times add plus ' +
    'minus subtract decimal digit variable equation solve value side balance answer evolve evolution species gene ' +
    'genes trait offspring baby parent survive survival adapt adaptation mutation mutate environment animal plant ' +
    'population generation inherit random chance natural selection predator food resource bacteria antibiotic'
  )
    .split(/\s+/)
    .map((w) => stem(w)),
);

function isGibberish(ws: string[]): boolean {
  const junk = ws.filter(
    (w) => w.length > 2 && (!/[aeiouy]/.test(w) || /(.)\1{3,}/.test(w) || /[^aeiouy\d']{5,}/.test(w) || w.length > 18),
  );
  return junk.length > 0 && junk.length >= Math.ceil(ws.length / 2);
}

/* ============================================================== rendering */

/** Tracks what Sprout has already said so no line (or hint/question) repeats in a conversation. */
class Voice {
  private readonly said: string[];
  constructor(
    prior: string[],
    private readonly seed: number,
    /** Key ideas covered so far in this conversation (questions about them are skipped). */
    readonly covered: ReadonlySet<string> = new Set(),
  ) {
    this.said = prior.map(normalizeForCompare);
  }
  /** Has this fragment (≥ 12 normalized chars) already appeared in a previous Sprout turn? */
  used(fragment: string): boolean {
    const f = normalizeForCompare(fragment);
    if (f.length < 12) return this.said.some((s) => s === f);
    return this.said.some((s) => s.includes(f));
  }
  /** Seeded rotation of a pool; first not-yet-used option wins (falls back to the first in rotation). */
  pick(pool: readonly string[], salt: string): string {
    const order = rotate(pool, hash(`${this.seed}:${salt}`));
    return order.find((x) => !this.used(x)) ?? order[0] ?? '';
  }
  /** Like pick, but returns undefined when every option was already used. */
  fresh(pool: readonly string[], salt: string): string | undefined {
    const order = rotate(pool, hash(`${this.seed}:${salt}`));
    return order.find((x) => !this.used(x));
  }
  /** Whole-reply uniqueness. */
  isNew(reply: string): boolean {
    const r = normalizeForCompare(reply);
    return !this.said.includes(r);
  }
}

function join(...parts: (string | undefined | false)[]): string {
  return parts
    .filter((x): x is string => !!x && !!x.trim())
    .map((x) => x.trim())
    .join(' ')
    .replace(/\s+([?!.,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripLeadingConnector(q: string): string {
  return q.replace(/^(but|and|so|wait|hmm+|ooh+|oh|okay|ok|um+|well|then)\b[,!.…\s-]*/i, '').trim();
}

const P = {
  // [[…]] marks an optional sentence, dropped when the whole reply would run past 3 sentences.
  paraphrase: [
    'Ohhh, so {s}! [[That is NOT what I thought at all.]]',
    'Wait, wait, so {s}? [[Whoa! 🌱]]',
    'Oh wow, so {s}! [[My roots are tingling.]]',
    "Okay, I'm writing this on a leaf: {s}!",
    "Ooh, so what you're saying is {s}. [[That changes everything!]]",
    'Huh, so {s}! [[I never knew that!]]',
    'Ohh, I think I see it: {s}! 🌱',
    'Whoa, so {s}! [[My brain just grew a new leaf.]]',
  ],
  paraphraseTwo: [
    '[[Whoa, two things at once!]] So {s1}, and {s2}! 🌱',
    '[[Ooh, double sunshine!]] So {s1}, AND {s2}!',
    'Hold on, let me get this right: {s1}, and also {s2}!',
  ],
  celebrate: [
    'Ohhh, NOW I get it! 🌱 I used to think {voice}, but actually {s}. Thank you for teaching me!',
    "Wait, I think I've got it! 🌱 It's not that {voice}… it's that {s}. You're a great teacher!",
    "My roots just went WHOOSH! 🌱 So {s}, and that's why my old idea didn't work. Thanks, teacher!",
  ],
  postUnderstood: [
    "I'm basically a tree now, thanks to you! 🌳 Is there anything else you want to teach me?",
    'My leaves are doing a happy dance! Want to tell me one more cool thing about it?',
    "Hehe, I keep thinking about what you taught me. You're a really good teacher! 🌱",
    "I'm all grown up now! Maybe you could teach this to a friend next?",
    'I think I could explain it to the other seedlings now. Thanks for being so patient with me!',
  ],
  agree: [
    'Wait, so you think so too?',
    'Ooh, so I was right all along?',
    'Hooray, we agree! 🌱',
    "See, that's what I thought too!",
    "Phew, so it's not just me!",
    'Yay, my favorite idea!',
  ],
  conflictLab: ['…but then how come, in your experiment, {obs}?', 'Hmm, but in your experiment, {obs}… how come?'],
  conflictLabGeneric: [
    "…but then how come your experiment didn't turn out that way?",
    '…but then what about your experiment? Did it really go like that?',
  ],
  conflictBreak: ['…but then I heard that {b}. How come?', '…but then how come {b}?'],
  conflictStatement: [
    '…but someone told me “{s}”. Can both be true?',
    '…but then I heard that {s}. How does that work?',
  ],
  conflictGeneric: ['…but then why does it sometimes not work that way?', '…but then what would happen in a really careful experiment?'],
  relapse: [
    'Wait, now I\'m confused again! Earlier you said {s}… but now it sounds like {voice}. Which one is it?',
    'Uh-oh, my leaves are drooping! 🌱 You taught me that {s}, but now it sounds like {voice}. Which is right?',
  ],
  mixed: [
    'Ooh, I love the part about how {s}! But then you also said something like my old idea… so which one is it? 🤔',
    'Wait, {s}? Cool! But part of what you said sounds like {voice}… can both be true?',
  ],
  scaffoldLead: [
    "Hmm, I'm trying to follow!",
    "Okay, I'm listening with all my leaves! 🌱",
    "Hmm, interesting, I'm still a little stuck though.",
    'Hmm, my roots are tangled on this one.',
    "Ooh, keep going, I'm almost getting it!",
    'Okay… let me think about that.',
  ],
  nearMiss: [
    'Ooh, “{w}”! That sounds important. How does {w} fit in?',
    'Hmm, you said “{w}”. I’ve heard that word before! What does it have to do with it?',
    'I’m writing “{w}” down on a leaf! 🌱 Can you tell me more about that part?',
  ],
  bridge: [
    'A wise old oak once told me: “{b}” Does that help?',
    'My gardener said something like “{b}” How does that fit in?',
    'I heard a hint once: “{b}” Can you use that to teach me?',
  ],
  cloze: [
    'I think the secret starts like “{c}…” Can you finish that thought for me?',
    'Is it something like “{c}…” and then what comes next?',
    'Ooh, I almost remember: “{c}…” and then what?',
  ],
  statement: [
    'My gardener said “{s}” Can you explain why, like I’m a seed?',
    'Someone told me “{s}” Is that true, and why?',
    'I found this note in my roots: “{s}” What does it mean?',
  ],
  short: [
    "Ooh, tell me more, I'm a slow-growing plant! 🌱",
    'Short and sweet, but I need a little more!',
    'More words, please, seedlings grow on explanations!',
    "Ooh, a clue, let's grow it into a whole idea!",
  ],
  thinking: [
    "Take your time, I'm a plant, so I'm VERY patient! 🌱",
    'Ooh, I can almost hear you thinking!',
    'Thinking is how roots grow!',
  ],
  greeting: ['Hi hi, I’m so ready to learn! 👋', 'Hello, teacher, my leaves are all perked up!', 'Hey there, I brought my thinking leaves! 🌱'],
  bye: [
    "Wait, don't go yet, I still don't get it! 🌱",
    "Aww, but I'm only halfway grown, just a little more!",
    "Before you go, I'm still a tiny bit confused!",
  ],
  empty: [
    "Hmm, I didn't quite catch that!",
    'Oops, I think a breeze blew your words away! 🍃',
    'Hmm, that looked like a secret code to me!',
  ],
  idk: [
    "That's okay, I don't know either! 🌱",
    'No worries, big trees start as confused seeds!',
    "That's okay, let's dig in together!",
    'Totally fine! Tricky ideas grow slowly, like me.',
  ],
  frustrated: [
    "Tricky ideas can be frustrating, and that's okay! 🌱",
    "This one's tough, so let's go one tiny step at a time!",
    'My leaves droop when things are hard too, so let’s go slow!',
  ],
  offtopic: [
    'Ha, that sounds fun, but my little seedling brain is stuck on {topic}!',
    'Ooh, interesting, but I really want to understand {topic} first! 🌱',
    "Hehe, maybe later, right now I'm trying to figure out {topic}!",
  ],
  asksAnswer: [
    "Hehe, but you're the teacher, I'm the one who doesn't know! 🌱",
    "If I knew the answer, I'd be a big tree already!",
    "Ooh, no fair, you're the one teaching me!",
  ],
  asksWhy: [
    "Because that's what I see all the time! {voiceSentence} Am I wrong?",
    'Well, it just seems so obvious from everyday life! {voiceSentence} Have I been fooled?',
    "Hmm, I guess I've always seen it that way. Is there something I'm not noticing?",
  ],
  socratic: [
    "Ooh, good question! My guess is {voice}… but now I'm not so sure. What do you think?",
    "Hmm! I'd say {voice}. Is that wrong?",
    "Ooh, tricky! I want to say {voice}, but you're making me wonder. What's the real answer?",
  ],
  askedSprout: [
    "You're asking me? Well, I still think {voice}… but you're the teacher! Is that right?",
    "Me? I'm just a seedling! I'd guess {voice}… but that's not it, is it?",
    "Hmm, if I had to guess: {voice}. But you're the one who knows, right?",
  ],
  denyAfterVoice: ['Really?! [[But it seems so true to me! 🤔]]', 'Whoa, really? [[But it feels so right!]]', "No way! [[That's what I always thought.]]"],
  deny: ['Okay, not that! So what is going on, then?', 'Hmm, okay! Then what really happens?', 'Oh! So what is the real reason?'],
  questionTemplates: [
    'What does “{w}” have to do with it?',
    'Where does “{w}” fit into this?',
    'Is “{w}” part of the secret somehow?',
  ],
  genericQuestions: [
    'Can you give me an example?',
    'What would happen if we tried it?',
    'Why does it work that way?',
    'How would you explain it to a tiny seed like me?',
    "What's the most important part, do you think?",
    'What would you tell a friend who thinks like me?',
  ],
  encourage: [
    "You're doing great! Can you try an example from real life?",
    "I'm getting closer, I can feel it! What's the one thing I should remember?",
    'Can you put the whole idea together for me, in your own words?',
    'Can you paint me a word-picture of what we would see happen?',
    'What would you tell a friend who thinks like I do?',
    'Can you teach it to me again, but super slowly?',
  ],
};

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

/* ============================================================== the engine */

/** Sprout's opening line (offline, instant, deterministic per misconception). */
export function sproutOpeningOffline(ctx: SproutContext): string {
  const p = prepare(ctx.misconception);
  const quoted = `“${trimEndPunct(p.voice)}.”`;
  const pool = ctx.misconception.labId
    ? [
        `Hi, I'm Sprout! 🌱 I heard you just did an experiment, but I'm still pretty sure ${quoted} Can you teach me?`,
        `Hi! I'm Sprout, a brand-new seedling 🌱 Here's what I think: ${quoted} Will you teach me if I've got it right?`,
      ]
    : [
        `Hi! I'm Sprout, a brand-new seedling 🌱 Here's what I think: ${quoted} Will you teach me if I've got it right?`,
        `Hi, I'm Sprout! 🌱 I just popped out of the soil, and I'm sure of one thing: ${quoted} Can you teach me?`,
      ];
  return polish(pool[hash(ctx.misconception.id) % pool.length]);
}

/**
 * Next Sprout turn, computed entirely offline.
 * `history` = all previous turns (Sprout + learner). If the UI already appended the
 * latest learner message to `history`, it is detected and not double-counted.
 */
export function sproutReplyOffline(
  ctx: SproutContext,
  history: SproutTurn[],
  learnerText: string,
  opts: OfflineOptions = {},
): OfflineTurn {
  const p = prepare(ctx.misconception);
  const m = ctx.misconception;
  const prior = [...history];
  const last = prior[prior.length - 1];
  if (last && last.role === 'learner' && last.text.trim() === learnerText.trim()) prior.pop();

  const sproutLines = prior.filter((t) => t.role === 'sprout').map((t) => t.text);
  const learnerLines = prior.filter((t) => t.role === 'learner').map((t) => t.text);
  const ideaIds = p.ideas.map((k) => k.id);
  const total = ideaIds.length;

  // ---- replay earlier learner turns (coverage, unproductive streak, ever-understood)
  const covered = new Set<string>();
  let streak = 0;
  let everUnderstood = false;
  for (const line of learnerLines) {
    const a = analyze(p, line);
    const fresh = a.ideas.filter((id) => !covered.has(id));
    fresh.forEach((id) => covered.add(id));
    streak = fresh.length ? 0 : streak + 1;
    if (covered.size === total && total > 0 && !a.flagged) everUnderstood = true;
  }
  for (const id of opts.priorCovered ?? []) if (ideaIds.includes(id)) covered.add(id);
  if (covered.size === total && total > 0 && learnerLines.length > 0 && !everUnderstood) {
    // prior coverage (e.g. from Claude) may already complete the set
    everUnderstood = sproutLines.some((s) => /get it|got it|thank/i.test(s));
  }

  // ---- latest message
  const turnIndex = learnerLines.length;
  const seed = hash(`${m.id}#${turnIndex}`);
  const voice = new Voice(sproutLines, seed, covered);
  const text = learnerText ?? '';
  const a = analyze(p, text);
  const newly = a.ideas.filter((id) => !covered.has(id));
  newly.forEach((id) => covered.add(id));
  const lastSprout = sproutLines[sproutLines.length - 1] ?? '';
  const lastQuotedVoice = sproutLines.length > 0 && normalizeForCompare(lastSprout).includes(normalizeForCompare(trimEndPunct(p.voice)));
  const category: Category = newly.length || a.flagged ? 'attempt' : a.rejected ? 'deny' : categorize(p, text, ctx.domain);
  const agreedWithMisconception = category === 'agree' && lastQuotedVoice;
  const flagged = a.flagged || agreedWithMisconception;
  streak = newly.length ? 0 : streak + 1;

  const allCovered = covered.size === total;
  const understood = allCovered && !flagged;
  const uncovered = p.ideas.filter((k) => !covered.has(k.id));
  const growth = growthFor(covered.size, total, understood);

  const result = (reply: string, move: SproutMove, targetIdeaId?: string): OfflineTurn => ({
    reply: uniquify(reply, voice, seed),
    coveredKeyIdeas: ideaIds.filter((id) => covered.has(id)),
    misconceptionDetected: flagged,
    understood,
    growth,
    source: 'offline',
    move,
    targetIdeaId,
    newlyCovered: newly,
  });

  // Celebrate with a statement that reads as a fact ("it's that the denominator counts…"), not an instruction.
  const statements = p.ideas.filter((k) => !isPlaceholder(k.statement));
  const firstStatement = statements.find((k) => !isImperative(k.statement)) ?? statements[0];
  const sOf = (k: KeyIdea | undefined) => (k && !isPlaceholder(k.statement) ? inline(k.statement) : 'it works differently than I thought');

  // ---- 1. understood
  if (understood) {
    if (everUnderstood && !newly.length) {
      return result(voice.pick(P.postUnderstood, 'post'), 'post-understood');
    }
    const pool = firstStatement && isImperative(firstStatement.statement) ? P.celebrate.filter((t) => !/(that|actually) \{s\}/.test(t)) : P.celebrate;
    const tpl = voice.pick(pool, 'celebrate');
    return result(fill(tpl, { voice: p.voiceInline, s: sOf(firstStatement) }), 'celebrate');
  }

  // ---- 2. misconception re-expressed
  if (flagged) {
    if (newly.length) {
      const k = p.ideas.find((x) => x.id === newly[0]);
      const pool = k && isImperative(k.statement) ? P.mixed.filter((t) => !t.includes('how {s}')) : P.mixed;
      return result(fill(voice.pick(pool, 'mixed'), { s: sOf(k), voice: p.voiceInline }), 'mixed', newly[0]);
    }
    if (everUnderstood || allCovered) {
      const k = p.ideas.find((x) => covered.has(x.id) && !isPlaceholder(x.statement));
      return result(fill(voice.pick(P.relapse, 'relapse'), { s: sOf(k), voice: p.voiceInline }), 'relapse');
    }
    const target = uncovered[0];
    const lead = voice.pick(P.agree, 'agree');
    const conflict = conflictLine(p, voice, target, opts.lab ?? null, seed);
    return result(join(lead, conflict), 'conflict', target?.id);
  }

  // ---- 3. new key ideas → paraphrase + steer to an uncovered idea
  if (newly.length) {
    const ks = newly.map((id) => p.ideas.find((x) => x.id === id)).filter((x): x is KeyIdea => !!x);
    // A statement that has its own colon reads badly after "…I see it: {s}" — use a colon-free frame.
    const frames = (pool: string[], ...ss: string[]) => (ss.some((x) => x.includes(':')) ? pool.filter((t) => !/:\s*\{s1?\}/.test(t)) : pool);
    let para: string;
    if (ks.length >= 2 && !isPlaceholder(ks[0].statement) && !isPlaceholder(ks[1].statement)) {
      const s1 = inline(ks[0].statement);
      const s2 = inline(ks[1].statement);
      const two = fill(voice.pick(frames(P.paraphraseTwo, s1, s2), 'para2'), { s1, s2 });
      para = two.length <= 230 ? two : fill(voice.pick(frames(P.paraphrase, s1), 'para'), { s: s1 });
    } else {
      const s1 = sOf(ks[0]);
      para = fill(voice.pick(frames(P.paraphrase, s1), 'para'), { s: s1 });
    }
    const target = uncovered[0];
    const q = questionFor(p, voice, target, 'para-q');
    return result(join(para, q), 'paraphrase', target?.id);
  }

  // ---- 4. nothing new: kind, specific responses with escalating hints
  const target = uncovered[0];
  const level = hintLevel(streak, category);
  const ordered = target ? [target, ...uncovered.filter((k) => k !== target)] : uncovered;

  switch (category) {
    case 'empty':
      return result(join(voice.pick(P.empty, 'empty'), questionFor(p, voice, target, 'empty-q')), 'nudge-empty', target?.id);
    case 'idk': {
      const h = hint(p, voice, ordered, Math.max(1, level), seed);
      return result(join(voice.pick(P.idk, 'idk'), h.text), 'idk', h.ideaId ?? target?.id);
    }
    case 'frustrated': {
      const h = hint(p, voice, ordered, Math.max(1, level), seed);
      return result(join(voice.pick(P.frustrated, 'frus'), h.text), 'frustrated', h.ideaId ?? target?.id);
    }
    case 'asks-answer': {
      const h = level >= 1 ? hint(p, voice, ordered, level, seed) : { text: questionFor(p, voice, target, 'ask-q'), ideaId: target?.id };
      return result(join(voice.pick(P.asksAnswer, 'asks'), h.text), 'asked-sprout', h.ideaId ?? target?.id);
    }
    case 'thinking': {
      const tail = level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'think-q');
      return result(join(voice.pick(P.thinking, 'think'), tail), 'nudge-short', target?.id);
    }
    case 'greeting':
      return result(join(voice.pick(P.greeting, 'hello'), questionFor(p, voice, target, 'hello-q')), 'nudge-short', target?.id);
    case 'bye': {
      const tail = level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'bye-q');
      return result(join(voice.pick(P.bye, 'bye'), tail), 'nudge-short', target?.id);
    }
    case 'asks-why': {
      const voiceSentence = `${upperFirst(trimEndPunct(firstSentence(p.voice) || p.voice))}.`;
      return result(fill(voice.pick(P.asksWhy, 'why'), { voiceSentence }), 'asked-sprout', target?.id);
    }
    case 'question': {
      const addressed = /\b(you|your|sprout)\b/i.test(text);
      const tpl = voice.pick(addressed ? P.askedSprout : P.socratic, addressed ? 'asked' : 'socratic');
      const lead = fill(tpl, { voice: p.voiceInline });
      const tail = endsWithQuestion(lead) ? undefined : level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'asked-q');
      return result(join(lead, tail), 'asked-sprout', target?.id);
    }
    case 'deny': {
      const lead = voice.pick(lastQuotedVoice || a.rejected ? P.denyAfterVoice : P.deny, 'deny');
      const tail = endsWithQuestion(lead) ? undefined : level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'deny-q');
      return result(join(lead, tail), 'deny', target?.id);
    }
    case 'agree':
    case 'short': {
      if (level <= 1) {
        const near = nearMiss(p, voice, text, ordered);
        if (near) return result(near.text, 'near-miss', near.ideaId);
      }
      const tail = level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'short-q');
      return result(join(voice.pick(P.short, 'short'), tail), 'nudge-short', target?.id);
    }
    case 'offtopic': {
      const topic = topicLabel(ctx.domain);
      const tail = level >= 2 ? hint(p, voice, ordered, level, seed).text : questionFor(p, voice, target, 'off-q');
      return result(join(fill(voice.pick(P.offtopic, 'off'), { topic }), tail), 'offtopic', target?.id);
    }
    default: {
      if (level <= 1) {
        const near = nearMiss(p, voice, text, ordered);
        if (near) return result(near.text, 'near-miss', near.ideaId);
      }
      if (level === 0) {
        return result(join(voice.pick(P.scaffoldLead, 'scaf'), questionFor(p, voice, target, 'scaf-q')), 'scaffold', target?.id);
      }
      const h = hint(p, voice, ordered, level, seed);
      const text2 = h.move === 'scaffold' ? join(voice.pick(P.scaffoldLead, 'scaf2'), h.text) : h.text;
      return result(text2, h.move, h.ideaId ?? target?.id);
    }
  }
}

/* ============================================================ move helpers */

function growthFor(covered: number, total: number, understood: boolean): SproutResult['growth'] {
  if (understood) return 4;
  if (!total) return 0;
  const g = Math.round((covered / total) * 4);
  return Math.max(covered > 0 ? 1 : 0, Math.min(3, g)) as SproutResult['growth'];
}

function hintLevel(streak: number, category: Category): number {
  const base = streak <= 1 ? 0 : streak === 2 ? 1 : streak === 3 ? 2 : 3;
  return category === 'idk' || category === 'frustrated' ? Math.max(1, base) : base;
}

function topicLabel(domain: Domain | undefined): string {
  if (!domain?.name || isPlaceholder(domain.name)) return 'this idea';
  return domain.name.toLowerCase().replace(/\s*&\s*/g, ' and ');
}

/** A question aimed at `target` that Sprout hasn't asked yet. Never returns an empty string. */
function questionFor(p: Prepared, voice: Voice, target: KeyIdea | undefined, salt: string): string {
  const unused = (qs: PreparedQuestion[]) => qs.filter((q) => !voice.used(q.text)).map((q) => q.text);
  const pools = [
    target ? unused(p.questions.filter((q) => q.ideaId === target.id)) : [],
    unused(p.questions.filter((q) => !q.ideaId)),
    unused(p.questions.filter((q) => !q.ideaId || !voice.covered.has(q.ideaId))),
  ];
  for (const pool of pools) if (pool.length) return voice.pick(pool, salt);

  const w = target ? salientWord(p, target) : undefined;
  if (w) {
    const q = voice.fresh(
      P.questionTemplates.map((t) => fill(t, { w })),
      `${salt}:tpl`,
    );
    if (q) return q;
  }
  return voice.pick(P.genericQuestions, `${salt}:gen`);
}

/** The most specific word of a key idea statement that isn't already in Sprout's belief. */
function salientWord(p: Prepared, k: KeyIdea): string | undefined {
  if (isPlaceholder(k.statement)) return undefined;
  const forms = surfaceForms(k.statement);
  const vocab = p.ideaVocab.get(k.id) ?? new Set<string>();
  let best: string | undefined;
  let bestScore = 0;
  for (const [s, surface] of forms) {
    if (p.voiceStems.has(s) || surface.length < 4 || GENERIC_WORDS.has(surface)) continue;
    // Prefer words the matcher actually listens for ("friction", "balanced"), then longer words.
    const score = (vocab.has(s) ? 100 : 0) + surface.length;
    if (score > bestScore) {
      bestScore = score;
      best = surface;
    }
  }
  return best;
}

/** Words too vague to build a question or a "you said X!" around. */
const GENERIC_WORDS = new Set(
  (
    'object objects thing things separate next calculating calculate number numbers part parts whole other another every each ' +
    'same different given able always never someone something really actually means makes made individual individuals ' +
    'cannot stays rather while unless happen happens'
  ).split(' '),
);

/** Cognitive-conflict line: what the experiment showed, where the idea breaks, or a key idea itself. */
function conflictLine(p: Prepared, voice: Voice, target: KeyIdea | undefined, lab: LabHint | null, seed: number): string {
  // Each candidate carries the fact it raises, so the same evidence is never brought up twice in new words.
  const candidates: { text: string; fact: string }[] = [];
  const obs = lab?.observation && !isPlaceholder(lab.observation) ? inline(firstSentence(lab.observation)) : '';
  if (obs && obs.length <= 170) candidates.push(...rotate(P.conflictLab, seed).map((t) => ({ text: fill(t, { obs }), fact: obs })));
  if (p.m.labId) candidates.push(...rotate(P.conflictLabGeneric, seed).map((t) => ({ text: t, fact: obs || t })));
  for (const b of p.breaks) {
    const frames = /^(what|why|how|when|where|who|whether|if)\b/i.test(b) ? P.conflictBreak.filter((t) => t.includes('heard')) : P.conflictBreak;
    candidates.push(...rotate(frames, seed).map((t) => ({ text: fill(t, { b }), fact: b })));
  }
  const statementIdeas = [target, ...p.ideas].filter((k): k is KeyIdea => !!k && !isPlaceholder(k.statement));
  for (const k of statementIdeas) {
    const st = inline(k.statement);
    // "I heard that add a zero…" is ungrammatical: instructions are only ever quoted.
    const frames = isImperative(k.statement) ? P.conflictStatement.filter((t) => t.includes('“')) : P.conflictStatement;
    for (const t of rotate(frames, seed)) {
      candidates.push({ text: fill(t, { s: t.includes('“') ? trimEndPunct(cleanText(k.statement)) : st }), fact: st });
    }
  }
  candidates.push(...rotate(P.conflictGeneric, seed).map((t) => ({ text: t, fact: t })));
  const fresh = candidates.find((c) => !voice.used(c.fact) && !voice.used(c.text));
  return (fresh ?? candidates.find((c) => !voice.used(c.text)) ?? candidates[0]).text;
}

interface Hint {
  text: string;
  ideaId?: string;
  move: SproutMove;
}

/**
 * Escalating hints. Each hint is one rung stronger than the last one given:
 *   bridge analogy → cloze of idea 1 → full statement of idea 1 → cloze of idea 2 → …
 * Rungs already used in this conversation are skipped, so hints never repeat.
 */
function hint(p: Prepared, voice: Voice, ideas: KeyIdea[], _level: number, seed: number): Hint {
  if (p.bridgeHint && !voice.used(p.bridgeHint)) {
    return { text: fill(voice.pick(P.bridge, 'bridge'), { b: p.bridgeHint }), ideaId: ideas[0]?.id, move: 'hint-bridge' };
  }
  for (const k of ideas) {
    if (isPlaceholder(k.statement)) continue;
    const c = clozeStem(k.statement);
    const s = cleanText(k.statement);
    if (c.split(' ').length >= 3 && !voice.used(c) && !voice.used(trimEndPunct(s))) {
      return { text: fill(voice.pick(P.cloze, `cloze:${k.id}`), { c }), ideaId: k.id, move: 'hint-cloze' };
    }
    if (!voice.used(trimEndPunct(s))) {
      const full = /[.!?]$/.test(s) ? s : `${s}.`;
      return { text: fill(voice.pick(P.statement, `stmt:${k.id}`), { s: full }), ideaId: k.id, move: 'hint-statement' };
    }
  }
  // Every hint has been given: invite synthesis instead of repeating ourselves.
  const q = p.questions.filter((x) => !x.ideaId || !voice.covered.has(x.ideaId)).map((x) => x.text).find((x) => !voice.used(x));
  return { text: q ?? voice.pick(P.encourage, `enc:${seed}`), ideaId: ideas[0]?.id, move: 'scaffold' };
}

/** First half of a statement for a cloze hint, never cut inside parentheses or right after a comma. */
function clozeStem(statement: string): string {
  const raw = leadingWords(statement, 0.5);
  let c = raw;
  // Prefer a natural clause break (outside parentheses) in the back half of the cut…
  const breaks: number[] = [];
  let depth = 0;
  for (let i = 0; i < c.length; i++) {
    const ch = c[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && (ch === ',' || ch === ':' || ch === ';')) breaks.push(i);
  }
  const at = breaks.filter((i) => i >= c.length * 0.45).pop();
  if (at !== undefined) c = c.slice(0, at);
  else {
    // …otherwise never stop inside parentheses, on an operator ("with a =") or on a tiny word ("in", "a").
    const open = c.lastIndexOf('(');
    if (open > c.lastIndexOf(')')) c = c.slice(0, open);
    c = c.replace(/(\s+(?:[=+×÷<>−-]|\S{1,2}|the|and|of|to))+$/iu, '');
  }
  c = c.replace(/[\s,;:(\-—]+$/u, '').trim();
  return c.split(' ').length >= 3 ? c : raw;
}

/** "You said 'friction' — how does friction fit in?" when the learner is circling an idea. */
function nearMiss(p: Prepared, voice: Voice, text: string, uncovered: KeyIdea[]): { text: string; ideaId: string } | undefined {
  const forms = surfaceForms(text);
  let best: { word: string; ideaId: string } | undefined;
  for (const k of uncovered) {
    const ks = p.ideaStems.get(k.id);
    if (!ks) continue;
    for (const [s, surface] of forms) {
      if (!ks.has(s) || p.voiceStems.has(s) || surface.length < 4 || STOPWORDS.has(surface) || GENERIC_WORDS.has(surface)) continue;
      if (!best || surface.length > best.word.length) best = { word: surface, ideaId: k.id };
    }
  }
  if (!best) return undefined;
  const line = voice.fresh(
    P.nearMiss.map((t) => fill(t, { w: best!.word })),
    'near',
  );
  return line ? { text: line, ideaId: best.ideaId } : undefined;
}

/** At most one 🌱 per line ("occasionally", not every sentence). */
function oneSprout(reply: string): string {
  let seen = false;
  return reply
    .replace(/\s*🌱/gu, (m) => (seen ? '' : ((seen = true), m)))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Does a line end in a question (ignoring a trailing emoji)? */
function endsWithQuestion(s: string): boolean {
  return /\?[\s\p{Extended_Pictographic}\uFE0F]*$/u.test(s);
}

/** Sentences as a reader counts them: "…" before a lower-case word and quoted text don't end one. */
export function sentenceCount(s: string): number {
  const unquoted = s.replace(/\[\[|\]\]/g, '').replace(/“[^”]*”/g, 'Q').replace(/"[^"]*"/g, 'Q');
  return (unquoted.match(/[.!?…]+(?=\s+[^a-z\s]|\s*$)/g) ?? []).length;
}

/** Keep replies to 1–3 sentences: optional [[…]] segments are dropped first when a reply runs long. */
function fitSentences(reply: string, max = 3): string {
  const full = reply.replace(/\[\[|\]\]/g, '');
  const out = sentenceCount(full) <= max ? full : reply.replace(/\s*\[\[[^\]]*\]\]\s*/g, ' ');
  return out.replace(/\[\[|\]\]/g, '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Final typography for anything Sprout says: real dashes (content dashes are flattened to " - "
 * by cleanText), and inner straight double quotes as curly single quotes so they nest inside “…”.
 */
export function polish(reply: string): string {
  // Don't open two sentences with the same interjection ("Ooh, … Ooh, I almost remember…").
  const opened = new Set<string>();
  const deduped = reply.replace(/(^|[.!?…]\s+|🌱\s+)(Ooh+|Ohh*|Hmm+|Whoa|Wait|Okay|Huh)(,\s+|\s+)(\S)/g, (all, pre: string, word: string, _sep: string, next: string) => {
    const key = word.toLowerCase().replace(/(.)\1+/g, '$1');
    if (opened.has(key)) return `${pre}${next.toUpperCase()}`;
    opened.add(key);
    return all;
  });
  return deduped
    .replace(/ - /g, ' — ')
    .replace(/"([^"]+)"/g, '‘$1’')
    .replace(/\s+([?!.,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Guarantee the full reply differs from every previous Sprout line. */
function uniquify(reply: string, voice: Voice, seed: number): string {
  reply = polish(oneSprout(fitSentences(reply)));
  if (voice.isNew(reply)) return reply;
  for (const pre of rotate(['Hmm, ', 'Okay, ', 'Ooh, ', 'So, ', 'Wait, '], seed)) {
    const r = pre + lowerFirst(reply);
    if (voice.isNew(r)) return r;
  }
  const tails = ['🌱', 'Hmm, let me think again!', 'My leaves are listening!', 'Tell me in a new way?'];
  for (const t of rotate(tails, seed)) {
    const r = `${reply} ${t}`;
    if (voice.isNew(r)) return r;
  }
  const extra = P.genericQuestions.map((q) => `${reply} ${q}`).find((r) => voice.isNew(r));
  return extra ?? `${reply} Ooh, and ${P.encourage[seed % P.encourage.length].toLowerCase()}`;
}

/* ===================================================== reason classifier */

/**
 * Offline classification of a free-text reason ("my reason isn't listed").
 * Combines negation-aware flag patterns, key-idea patterns and lexical similarity
 * to the item's own reason options. Item-relevant misconceptions are preferred.
 */
export function classifyReasonOffline(domain: Domain, item: Item, text: string): ReasonClassification {
  const t = cleanText(text ?? '');
  if (wordCount(t) < 2) return { correct: false, confidence: 0.1, source: 'offline' };

  const tagged = new Set<string>();
  for (const o of [...item.reasons, ...item.answers]) if (o.misconceptionId) tagged.add(o.misconceptionId);
  const ordered = [
    ...domain.misconceptions.filter((m) => tagged.has(m.id)),
    ...domain.misconceptions.filter((m) => !tagged.has(m.id)),
  ];

  const stems = contentStems(t);
  const simTo = (s: string) => Math.max(jaccard(stems, contentStems(s)), 0.85 * overlap(stems, contentStems(s)) * (stems.size >= 3 ? 1 : 0.6));

  // 1. Explicit misconception language.
  for (const m of ordered) {
    const flags = (m.flagPatterns ?? []).filter((f) => !isPlaceholder(f));
    if (flags.length && anyPositive(flags, t, { attribution: true })) {
      const optionSim = Math.max(0, ...item.reasons.filter((o) => o.misconceptionId === m.id).map((o) => simTo(o.text)));
      const base = tagged.has(m.id) ? 0.72 : 0.55;
      return { misconceptionId: m.id, correct: false, confidence: round2(Math.min(0.92, base + optionSim * 0.2)), source: 'offline' };
    }
  }

  // 2. Lexical similarity to the item's reason options.
  let bestOpt: { sim: number; correct: boolean; mc?: string } = { sim: 0, correct: false };
  for (const o of item.reasons) {
    const sim = simTo(o.text);
    if (sim > bestOpt.sim) bestOpt = { sim, correct: o.correct, mc: o.misconceptionId };
  }

  // 3. Correct-reasoning signals: key ideas of the misconceptions this item targets.
  const keyHit = ordered
    .filter((m) => tagged.has(m.id))
    .some((m) => (m.keyIdeas ?? []).some((k) => !isPlaceholder(k.statement) && anyPositive(k.patterns, t)));

  if (bestOpt.sim >= 0.45 && bestOpt.mc && !hasRejection(t)) {
    return { misconceptionId: bestOpt.mc, correct: false, confidence: round2(Math.min(0.8, 0.35 + bestOpt.sim * 0.5)), source: 'offline' };
  }
  if (keyHit || (bestOpt.sim >= 0.45 && bestOpt.correct)) {
    const conf = keyHit && bestOpt.correct ? 0.78 : keyHit ? 0.62 : 0.35 + bestOpt.sim * 0.45;
    return { correct: true, confidence: round2(Math.min(0.85, conf)), source: 'offline' };
  }
  return { correct: false, confidence: 0.2, source: 'offline' };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Re-exported for modules that need the same stemming as the engine. */
export { stem };
