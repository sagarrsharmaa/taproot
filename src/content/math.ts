/**
 * Taproot content — Mathematics: Fractions → Algebra.
 *
 * Hand-authored three-tier diagnostic for the "whole-number bias" family of misconceptions
 * (Ni & Zhou, 2005) and the early-algebra ideas they grow into. Design notes, the
 * misconception → item map and the full source list live in docs/content-math.md.
 *
 * Conventions
 * - Option ids are "a"–"d" in array order; the UI shuffles display order (seeded by item id).
 * - A misconception tagged ONLY on the reason tier of an item whose correct answer that
 *   misconception also reaches is a deliberate FALSE-POSITIVE trap (right answer, wrong reason).
 * - Regex sources are written with String.raw so backslashes read exactly as the RegExp sees them.
 *   Negations inside patterns are spelled `n'?t` / `not` so the negation-aware matchers in
 *   src/ai/text.ts treat them as part of the idea rather than as a flip.
 */
import type { Domain } from './schema';

const r = String.raw;

/* ------------------------------------------------------------------ figures */
// Inline SVGs: viewBox-based, palette colors only (CONTRACTS §4), text inherits the app font.

const FIG_NUMBER_LINE_QUARTERS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 100" width="360" height="100" role="img" aria-label="A number line from 0 to 2 with a tick mark at every quarter. Point A is on the third tick after 0. Point B is halfway between 1 and 2.">' +
  '<path d="M20 60H340" stroke="#1d2a22" stroke-width="2"/>' +
  '<path d="M20 47V73M180 47V73M340 47V73" stroke="#1d2a22" stroke-width="2"/>' +
  '<path d="M60 53V67M100 53V67M140 53V67M220 53V67M260 53V67M300 53V67" stroke="#46564c" stroke-width="1.5"/>' +
  '<g font-size="17" fill="#1d2a22" text-anchor="middle"><text x="20" y="94">0</text><text x="180" y="94">1</text><text x="340" y="94">2</text></g>' +
  '<g fill="#d9822b" stroke="#fffdf8" stroke-width="2"><circle cx="140" cy="60" r="7.5"/><circle cx="260" cy="60" r="7.5"/></g>' +
  '<g font-size="17" font-weight="700" fill="#1d2a22" text-anchor="middle"><text x="140" y="37">A</text><text x="260" y="37">B</text></g>' +
  '</svg>';

const FIG_TWO_PIZZAS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200" width="360" height="200" role="img" aria-label="Two pizzas. Sam\'s small pizza is cut into 2 equal halves with one half shaded. Lea\'s much larger pizza is cut into 3 equal thirds with one third shaded.">' +
  '<g fill="#e8c48a" stroke="#c8924f" stroke-width="2"><circle cx="90" cy="122" r="42"/><circle cx="258" cy="90" r="74"/></g>' +
  '<g fill="#d9822b" stroke="#c8924f" stroke-width="2"><path d="M90 80A42 42 0 0 0 90 164Z"/><path d="M258 90V16A74 74 0 0 1 322.1 127Z"/></g>' +
  '<path d="M90 80V164M258 90V16M258 90L322.1 127M258 90L193.9 127" stroke="#2a2017" stroke-width="2"/>' +
  '<g font-size="15" fill="#1d2a22" text-anchor="middle"><text x="90" y="188" font-weight="700">Sam <tspan font-weight="400">ate 1/2</tspan></text><text x="258" y="188" font-weight="700">Lea <tspan font-weight="400">ate 1/3</tspan></text></g>' +
  '</svg>';

const FIG_BARS_TWELFTHS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 130" width="360" height="130" role="img" aria-label="Bar A is cut into 3 equal parts, and 2 of them are shaded. Bar B is the same length, cut into 12 equal parts, with none shaded.">' +
  '<rect x="50" y="18" width="186.7" height="34" fill="#d9822b"/>' +
  '<g fill="none" stroke="#1d2a22" stroke-width="2"><rect x="50" y="18" width="280" height="34"/><rect x="50" y="78" width="280" height="34"/></g>' +
  '<path d="M143.3 18V52M236.7 18V52" stroke="#1d2a22" stroke-width="2"/>' +
  '<path d="M73.3 78V112M96.7 78V112M120 78V112M143.3 78V112M166.7 78V112M190 78V112M213.3 78V112M236.7 78V112M260 78V112M283.3 78V112M306.7 78V112" stroke="#46564c" stroke-width="1.5"/>' +
  '<g font-size="17" font-weight="700" fill="#1d2a22" text-anchor="middle"><text x="27" y="41">A</text><text x="27" y="101">B</text></g>' +
  '</svg>';

const FIG_NUMBER_LINE_TEN =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 100" width="380" height="100" role="img" aria-label="A number line from 0 to 10 with every whole number marked. Point A is at 4. Point B is between 6 and 7, two-thirds of the way. Point C is at 9.">' +
  '<path d="M25 60H355" stroke="#1d2a22" stroke-width="2"/>' +
  '<path d="M25 51V69M58 51V69M91 51V69M124 51V69M157 51V69M190 51V69M223 51V69M256 51V69M289 51V69M322 51V69M355 51V69" stroke="#1d2a22" stroke-width="1.5"/>' +
  '<g font-size="16" fill="#1d2a22" text-anchor="middle"><text x="25" y="91">0</text><text x="58" y="91">1</text><text x="91" y="91">2</text><text x="124" y="91">3</text><text x="157" y="91">4</text><text x="190" y="91">5</text><text x="223" y="91">6</text><text x="256" y="91">7</text><text x="289" y="91">8</text><text x="322" y="91">9</text><text x="355" y="91">10</text></g>' +
  '<g fill="#d9822b" stroke="#fffdf8" stroke-width="2"><circle cx="157" cy="60" r="7.5"/><circle cx="245" cy="60" r="7.5"/><circle cx="322" cy="60" r="7.5"/></g>' +
  '<g font-size="17" font-weight="700" fill="#1d2a22" text-anchor="middle"><text x="157" y="38">A</text><text x="245" y="38">B</text><text x="322" y="38">C</text></g>' +
  '</svg>';

const GRID_LINES =
  'M10 0V100M20 0V100M30 0V100M40 0V100M50 0V100M60 0V100M70 0V100M80 0V100M90 0V100M0 10H100M0 20H100M0 30H100M0 40H100M0 50H100M0 60H100M0 70H100M0 80H100M0 90H100';

const FIG_DECIMAL_GRIDS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 156" width="300" height="156" role="img" aria-label="Two 10-by-10 grids, each one whole. Grid A has 3 full columns shaded. Grid B has 2 full columns plus 5 more small squares shaded.">' +
  '<g transform="translate(30 12)"><rect width="30" height="100" fill="#d9822b"/><path d="' + GRID_LINES + '" stroke="#e3dccd" stroke-width="1"/><rect width="100" height="100" fill="none" stroke="#1d2a22" stroke-width="2"/></g>' +
  '<g transform="translate(170 12)"><path d="M0 0H20V100H0ZM20 0H30V50H20Z" fill="#d9822b"/><path d="' + GRID_LINES + '" stroke="#e3dccd" stroke-width="1"/><rect width="100" height="100" fill="none" stroke="#1d2a22" stroke-width="2"/></g>' +
  '<g font-size="16" fill="#1d2a22" text-anchor="middle"><text x="80" y="140"><tspan font-weight="700">A</tspan> = 0.3</text><text x="220" y="140"><tspan font-weight="700">B</tspan> = 0.25</text></g>' +
  '</svg>';

const FIG_MR_SHORT_TALL =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 40 340 182" width="340" height="182" role="img" aria-label="Mr Short stands beside a stack of 4 buttons and a stack of 6 paper clips that is just as tall. Mr Tall stands beside a stack of 6 buttons; next to him, an empty dashed column as tall as he is has a question mark above it.">' +
  '<path d="M10 190H330" stroke="#7d8a82" stroke-width="2"/>' +
  '<g fill="#46564c"><circle cx="95" cy="120" r="10"/><rect x="83" y="132" width="24" height="58" rx="7"/><circle cx="245" cy="80" r="10"/><rect x="233" y="92" width="24" height="98" rx="7"/></g>' +
  '<g fill="#d9822b"><circle cx="130" cy="180" r="9"/><circle cx="130" cy="160" r="9"/><circle cx="130" cy="140" r="9"/><circle cx="130" cy="120" r="9"/>' +
  '<circle cx="280" cy="180" r="9"/><circle cx="280" cy="160" r="9"/><circle cx="280" cy="140" r="9"/><circle cx="280" cy="120" r="9"/><circle cx="280" cy="100" r="9"/><circle cx="280" cy="80" r="9"/></g>' +
  '<g fill="#8fd18a" stroke="#3f8f5a" stroke-width="1.5"><rect x="50" y="177.7" width="13" height="11" rx="4"/><rect x="50" y="164.3" width="13" height="11" rx="4"/><rect x="50" y="151" width="13" height="11" rx="4"/><rect x="50" y="137.7" width="13" height="11" rx="4"/><rect x="50" y="124.3" width="13" height="11" rx="4"/><rect x="50" y="111" width="13" height="11" rx="4"/></g>' +
  '<rect x="203" y="71" width="13" height="118" rx="4" fill="none" stroke="#3f8f5a" stroke-width="1.5" stroke-dasharray="5 4"/>' +
  '<text x="209.5" y="63" font-size="22" font-weight="700" fill="#3f8f5a" text-anchor="middle">?</text>' +
  '<g font-size="15" fill="#1d2a22" text-anchor="middle" font-weight="700"><text x="92" y="212">Mr Short</text><text x="245" y="212">Mr Tall</text></g>' +
  '<g font-size="13" fill="#46564c"><circle cx="20" cy="58" r="7" fill="#d9822b"/><text x="33" y="63">button</text><rect x="14" y="75" width="12" height="11" rx="4" fill="#8fd18a" stroke="#3f8f5a" stroke-width="1.5"/><text x="33" y="85">paper clip</text></g>' +
  '</svg>';

/* ------------------------------------------------------------------- domain */

export const math: Domain = {
  id: 'math',
  name: 'Fractions → Algebra',
  subject: 'Mathematics',
  tagline: 'Struggling with algebra? The root is often a fraction idea from 4th grade.',
  whyItMatters:
    "Fifth-graders' fraction knowledge predicts their algebra and overall math achievement in high school, five or six years later, even after accounting for IQ, whole-number arithmetic, working memory and family income and education (Siegler et al., 2012). Much \"algebra trouble\" grows from a few sensible whole-number habits that earn right answers for years, then quietly break once fractions, decimals and letters arrive: bigger numbers mean bigger amounts and multiplying makes bigger (whole-number bias; Ni & Zhou, 2005), and '=' means 'write the answer' (Knuth et al., 2006).",
  gradeBand: 'Grades 4–9 · college readiness',
  color: '#d9822b',
  emoji: '➗',

  /* ---------------------------------------------------------------- concepts */
  concepts: [
    {
      id: 'math.whole-ops',
      name: 'Whole-number operations',
      summary:
        'Knowing what +, −, × and ÷ mean (joining, taking away, equal groups, fair sharing), including that "4 times as many" is a different comparison from "4 more than".',
      prerequisites: [],
      gradeBand: 'Grades 2–4',
    },
    {
      id: 'math.fraction-meaning',
      name: 'Fractions as numbers',
      summary:
        'A fraction a/b is one number with its own spot on the number line: the whole cut into b equal parts, and a of those parts.',
      prerequisites: ['math.whole-ops'],
      gradeBand: 'Grades 3–5',
    },
    {
      id: 'math.fraction-compare',
      name: 'Comparing fractions',
      summary:
        'Deciding which fraction is larger by reasoning about the size and number of the parts (or a common denominator, or a benchmark like 1/2), not by comparing tops and bottoms as separate whole numbers.',
      prerequisites: ['math.fraction-meaning'],
      gradeBand: 'Grades 3–5',
    },
    {
      id: 'math.equivalent-fractions',
      name: 'Equivalent fractions',
      summary:
        'Multiplying or dividing the top and bottom by the same (non-zero) number renames a fraction without changing its size (2/3 = 4/6 = 8/12). Adding the same number to both usually changes its size: 2/3 is not 4/5.',
      prerequisites: ['math.fraction-meaning'],
      gradeBand: 'Grades 4–5',
    },
    {
      id: 'math.fraction-add',
      name: 'Adding & subtracting fractions',
      summary:
        'Adding fractions means combining same-size pieces: rename them with a common denominator, then add the numerators; the denominator names the piece size and is never added.',
      prerequisites: ['math.equivalent-fractions'],
      gradeBand: 'Grades 4–6',
    },
    {
      id: 'math.fraction-multiply',
      name: 'Multiplying by fractions (scaling)',
      summary:
        'Multiplying scales a positive number: by more than 1 it grows, by exactly 1 it stays the same, and by a number between 0 and 1 it shrinks (× 1/2 means "half of").',
      prerequisites: ['math.fraction-meaning'],
      gradeBand: 'Grades 5–6',
    },
    {
      id: 'math.decimal-place-value',
      name: 'Decimal place value',
      summary:
        "Each place after the decimal point is worth one tenth of the place to its left (tenths, hundredths, thousandths…), so 0.5 = 0.50 and a decimal's length says nothing about its size.",
      prerequisites: ['math.fraction-meaning'],
      gradeBand: 'Grades 4–6',
    },
    {
      id: 'math.decimal-compare',
      name: 'Comparing decimals',
      summary:
        'Comparing decimals place by place from the left (tenths first, then hundredths), or after giving both the same number of digits: 0.5 = 0.50 > 0.45.',
      prerequisites: ['math.decimal-place-value'],
      gradeBand: 'Grades 4–6',
    },
    {
      id: 'math.equals-sign',
      name: 'The equals sign as a relationship',
      summary: 'Reading "=" as "both sides have the same value", like a balanced scale, rather than "write the answer next".',
      prerequisites: ['math.whole-ops'],
      gradeBand: 'Grades 1–6',
    },
    {
      id: 'math.variables',
      name: 'Variables as quantities',
      summary:
        'A letter stands for a number (an unknown, or a quantity that can vary), not for an object or a word: in S = 6P, P is the number of professors.',
      prerequisites: ['math.equals-sign'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'math.expressions',
      name: 'Expressions & like terms',
      summary: 'Only like terms combine (2a + 3a = 5a); 2a + 3b is already a finished answer, and ab means a × b.',
      prerequisites: ['math.variables'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'math.linear-equations',
      name: 'Solving linear equations',
      summary:
        'Solving an equation means finding the value that makes both sides equal, keeping the balance by doing the same thing to both sides, and checking by substituting.',
      prerequisites: ['math.expressions', 'math.equals-sign', 'math.fraction-add'],
      gradeBand: 'Grades 7–9',
    },
    {
      id: 'math.proportional',
      name: 'Ratios & proportional reasoning',
      summary:
        "Keeping a ratio the same (a recipe, a photo's shape, a map scale) by multiplying both quantities by the same factor, not by adding the same amount.",
      prerequisites: ['math.fraction-multiply', 'math.equivalent-fractions'],
      gradeBand: 'Grades 6–8',
    },
  ],

  /* ---------------------------------------------------------- misconceptions */
  misconceptions: [
    {
      id: 'math.mc.bigger-denominator',
      name: 'Bigger denominator, bigger fraction',
      studentVoice: '1/8 is bigger than 1/6 because 8 is bigger than 6.',
      explanation:
        'This is whole-number thinking doing exactly what years of practice trained it to do: with whole numbers a bigger number always means a bigger amount, so 8 *feels* bigger than 6 (researchers call this whole-number bias). But inside a fraction, the denominator counts how many equal parts the whole is cut into. When the same pizza is cut into 8 slices instead of 6, every slice gets smaller, so 1/8 is less than 1/6.',
      conceptIds: ['math.fraction-compare', 'math.fraction-meaning'],
      prevalence: 0.4,
      sources: [
        {
          label:
            'Ni, Y., & Zhou, Y.-D. (2005). Teaching and learning fraction and rational numbers: The origins and implications of whole number bias. Educational Psychologist, 40(1), 27–52.',
          url: 'https://doi.org/10.1207/s15326985ep4001_3',
        },
        {
          label:
            'Behr, M. J., Wachsmuth, I., Post, T. R., & Lesh, R. (1984). Order and equivalence of rational numbers: A clinical teaching experiment. Journal for Research in Mathematics Education, 15(5), 323–341.',
        },
        {
          label:
            "Stafylidou, S., & Vosniadou, S. (2004). The development of students' understanding of the numerical value of fractions. Learning and Instruction, 14(5), 503–518.",
        },
      ],
      labId: 'lab.math.fraction-compare',
      bridge:
        'If one pizza is shared fairly by 6 friends and an identical pizza by 8 friends, the party of 8 gets smaller slices, because more people sharing means a smaller share each. That is exactly what a bigger denominator does: it cuts the same whole into more, smaller pieces. So 1/8 of a pizza is less than 1/6 of the same pizza.',
      keyIdeas: [
        {
          id: 'k-parts',
          statement: 'The denominator counts how many equal parts the whole is divided into.',
          patterns: [
            r`(denominat[oe]r|bottom( number)?)\b.{0,40}\b(how many|number of|amount of) (equal )?(parts|pieces|slices|shares|people)`,
            r`\b(cut|split|divided|shared|broken|chopped|sliced)( up)? (in|into|between|among|by) (\d+|two|three|four|five|six|seven|eight|nine|ten|twelve|more|fewer|less)\b`,
            r`\b(how many|number of) (equal )?(parts|pieces|slices|people|shares)\b`,
            r`\bbottom( number)? (is|means|tells|says|shows)\b.{0,30}\b(parts|pieces|slices|cut|split|shares)`,
          ],
        },
        {
          id: 'k-smaller',
          statement: 'More equal parts means each part is smaller, so a bigger denominator makes smaller pieces.',
          patterns: [
            r`\bmore (equal )?(parts|pieces|slices|people|friends|cuts|shares)\b.{0,40}\b(smaller|less|tinier|littler)\b`,
            r`\b(bigg?er|larger|higher|greater) (the )?(denominat[oe]r|bottom( number)?)s?\b.{0,40}\b(smaller|less|tinier|littler)\b`,
            r`\b(smaller|tinier|littler) (parts|pieces|slices|shares)\b`,
            r`\beach (part|piece|slice|share|person)\b.{0,25}\b(smaller|less|tinier)\b`,
            r`\b(fewer|less) (parts|pieces|slices|people|cuts)\b.{0,40}\b(bigg?er|larger|more)\b`,
            r`\b(each|every|the) (one|part|piece|slice|share|bit|person|portion)s?\b.{0,30}\b(smaller|less|tinier|littler)\b`,
            r`\b(everybody|everyone|each person|each friend|you) gets? (a )?(smaller|less|tinier|littler)\b`,
            r`\b(smaller|tinier|littler) (bit|bits|portion|portions|share|piece|slice|part)\b`,
            r`\b(shared|split|cut|divided)( out| up)? (more|between more|among more|into more) (ways|people|friends|pieces|slices|parts)\b`,
          ],
        },
        {
          id: 'k-amount',
          statement: 'Compare fractions as amounts of the same whole, not as separate whole numbers.',
          patterns: [
            r`\bsame (size )?(whole|pizza|bar|cake|thing|shape|track|lap|strip|chocolate|amount)\b`,
            r`\b(amount|size|how much)\b.{0,40}\b(not|isn'?t|instead of)\b.{0,20}\b(numbers?|digits?)\b`,
            r`\bnumber ?line\b`,
            r`\b(not|isn'?t|instead of|don'?t|can'?t) (just )?(compare|comparing|look at|looking at) (the )?(bottom|denominat[oe]r|numbers|digits)`,
            r`\b(actual |real |total )?(amount|how much)\b.{0,25}\b(whole|hole|pizza|cake|bar|chocolate|pie)\b`,
            r`\b(smaller|bigger|larger|greater|less|more) (amount|portion) (of|than)\b`,
          ],
        },
      ],
      flagPatterns: [
        // The rule stated outright: "a bigger denominator means a bigger fraction" / "the bigger the bottom, the bigger".
        r`\b(bigg?er|larger|greater|higher) (denominat[oe]r|bottom( number)?|number on (the )?bottom)s? (means?|makes?|gives?|=) (a |the )?(bigg?er|larger|greater) (fraction|number|amount|one|piece|share)\b(?! of)|\bthe (bigg?er|larger|higher|greater) the (denominat[oe]r|bottom( number)?|number on the bottom),? the (bigg?er|larger|greater|more)\b(?!.{0,20}\b(pieces|parts|slices|cuts|shares|number of)\b)`,
        // "1/8 is bigger … because 8 is bigger": the because-clause compares THAT fraction's denominator (\1),
        // so correct numerator talk ("2/5 > 1/5 because 2 > 1", "4/8 > 3/8 since 4 > 3") never fires.
        r`\b\d+/(\d+)\b.{0,40}?\b(is|are|it'?s|was|were) (?:still |really |actually |definitely |obviously |way |much )?(the )?(bigg?er|larger|greater|more|bigg?est|largest|past|after|further|farther|beyond)\b.{0,40}?\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (the )?\1 (is|has|'s) (a )?(bigg?er|larger|greater|higher|more)\b(?!.{0,50}\b(smaller|tinier|less|more (pieces|parts|people|slices))\b)|\b\d+/\d+ (?:is|are|was) (?:smaller|less|littler) than \d+/(\d+)\b.{0,15}?\b(?:because|becuase|bc|b/c|since|cause|cuz|coz|as) (?:the )?\12 (?:is|has|'s) (?:a )?(?:bigg?er|larger|greater|higher|more)\b(?!.{0,50}\b(?:smaller|tinier|less)\b)`,
        // Same idea with no fraction written ("Lea ate more because 3 is bigger than 2"); skipped when the text has
        // any fraction or decimal, or the comparison is about tenths, groups, clips etc. (correct whole-number talk).
        r`(?<!\d[./]\d.*)\b(is|are|it'?s|ate|has|have|ran|gets?|got) (a lot |much |way |still |really |actually |definitely )?(bigg?er|larger|greater|more|farther|further)\b.{0,30}?\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (the )?(\d{1,2}|three|four|five|six|eight|ten|twelve|denominat[oe]r|bottom( number)?) (is|has|'s) (a )?(bigg?er|larger|greater|higher|more)\b(?!.{0,50}\b(smaller|tinier|less|more (pieces|parts|people|slices)|tenths?|hundredths?|place|digits?|groups?|times|clips|buttons|cm)\b)`,
        // Cause first: "8 is bigger than 6, so 1/8 is bigger" / "5 is a bigger number than 3, so 2/5 is the bigger fraction".
        // A fraction in the conclusion must have the compared number as its denominator (\1).
        r`\b(\d{1,2}|three|four|five|six|eight|ten|twelve) is (a )?(bigg?er|larger|greater|more)( number)? (than|then) (\d{1,2}|two|three|four|five|six|eight|ten),? so (\d+/\1 |the fraction |it |it|that )?('s|is|must be|has to be) (the )?(bigg?er|larger|greater|more)\b(?! ?(pieces|parts|slices|cuts))`,
        // "More pieces means more pizza"; "it has bigger numbers (on the bottom), so it's bigger" (not decimals).
        r`\bmore (pieces|parts|slices) (means?|=|so|gives?) (you )?(more|a bigg?er|bigg?er|a larger|larger) (fraction|amount|pizza|of it|number|share)\b|(?<!\d\.\d.*)\b(has|have|are|got) (a |the )?(bigg?er|larger|higher|greater) (numbers?|digits|denominat[oe]rs?)( on (the )?bottom)?\b.{0,25}\b(so|which means|that means|means)\b.{0,20}\b(bigg?er|larger|greater|more)\b(?! ?(pieces|parts|slices|cuts))`,
      ],
      sproutQuestions: [
        'But 8 is bigger than 6… so how can 1/8 be the smaller one?',
        "If I cut my pizza into more slices, don't I get more pizza?",
        'What does the bottom number of a fraction actually count?',
        'Would you rather share a cake with 3 friends or with 9? Why would that matter for fractions?',
        'So is 1/100 tiny or huge? It has such a big number in it!',
      ],
    },
    {
      id: 'math.mc.add-across',
      name: 'Add the tops, add the bottoms',
      studentVoice: '1/2 + 1/3 = 2/5 — you just add across.',
      explanation:
        "Adding across is a sensible guess: it's how whole numbers work (combine what you see), and it mirrors the rule for *multiplying* fractions, where the tops and the bottoms really are multiplied. But the denominator isn't a count of the pieces being added; it names their *size* (halves, thirds), and piece sizes don't add up. And 1/2 + 1/3 can't be 2/5, because 2/5 is less than the 1/2 it started from, and adding a positive amount never makes things smaller.",
      conceptIds: ['math.fraction-add'],
      prevalence: 0.35,
      sources: [
        { label: "Kerslake, D. (1986). Fractions: Children's strategies and errors. Windsor, UK: NFER-Nelson." },
        {
          label:
            'Siegler, R. S., & Pyke, A. A. (2013). Developmental and individual differences in understanding of fractions. Developmental Psychology, 49(10), 1994–2004.',
        },
        {
          label:
            'Lortie-Forgues, H., Tian, J., & Siegler, R. S. (2015). Why is learning fraction and decimal arithmetic so difficult? Developmental Review, 38, 201–221.',
        },
        {
          label:
            'Carpenter, T. P., Corbitt, M. K., Kepner, H. S., Lindquist, M. M., & Reys, R. E. (1981). Results from the Second Mathematics Assessment of the National Assessment of Educational Progress. Reston, VA: NCTM.',
        },
      ],
      labId: 'lab.math.fraction-add',
      bridge:
        "You can't add 3 dimes and 2 quarters by saying \"5 coins\" and calling it done: to know how much money you have, you turn both into cents first (30¢ + 50¢ = 80¢). Fractions work the same way. Halves and thirds are different-sized pieces, so turn both into sixths first (1/2 = 3/6 and 1/3 = 2/6), and then 3 sixths + 2 sixths = 5 sixths.",
      keyIdeas: [
        {
          id: 'k-size',
          statement: 'The denominator names the size of the pieces, so you add only the numerators and keep the piece size.',
          patterns: [
            r`\b(denominat[oe]r|bottom( number)?)s?\b.{0,40}\b(size|kind|type|name)\b`,
            r`\b(size|kind|type) of (the )?(pieces?|parts?|slices?)\b`,
            r`\bonly add the (tops?|numerat[oe]rs?)|\badd only the (tops?|numerat[oe]rs?)`,
            r`\b(keep|keeps|stays?|leave) (the )?(denominat[oe]r|bottom)`,
            r`\b(denominat[oe]r|bottom)( number)? (stays?|remains?|is kept) (the )?same\b`,
            r`\b(don'?t|do not|never|can'?t|cannot|shouldn'?t) add the (bottoms?|denominat[oe]rs?|bottom numbers?)`,
          ],
        },
        {
          id: 'k-common',
          statement: 'You need a common denominator (same-size pieces) before you can add.',
          patterns: [
            r`\b(common|same|like|matching|equal) (denominat[oe]rs?|bottoms?|bottom numbers?)\b`,
            r`\bsame.?size(d)? (pieces|parts|slices)\b`,
            r`\b(change|changing|turn|turning|rename|renaming|convert|converting|rewrite|rewriting|make|making)\b.{0,30}\b(sixths|twelfths|fourths|quarters|eighths|tenths|same|common)\b`,
            r`\b(lcd|lcm)\b|\b(least|lowest) common\b`,
            r`\b(denominat[oe]rs?|bottoms?|bottom numbers?)\b.{0,15}\b(the same|equal|match)\b`,
          ],
        },
        {
          id: 'k-check',
          statement: 'The total must be bigger than each fraction you add, so 1/2 + 1/3 cannot be 2/5.',
          patterns: [
            r`\b(bigg?er|larger|more|greater) than (each|both|either|1/2|a half|one half|the (first|second|bigg?est|bigg?er) (one|fraction|part))\b`,
            r`\b(smaller|less) than (1/2|a half|one half|what you started|either|each|one of the)\b`,
            r`\bcan'?t (get|be|end up) (smaller|less)\b`,
            r`\b(makes?|made) no sense\b|\bdoesn'?t make sense\b`,
            r`\b(smaller|less) th[ae]n (1/2|(a |one )?half|what you (started|had)|either|each|one of the|the (first|second|bigg?est|bigg?er) (one|fraction|part))\b`,
            r`\b(bigg?er|larger|more|greater) th[ae]n (each|both|either|1/2|(a |one )?half|the (first|second|bigg?est|bigg?er) (one|fraction|part)|what you (started|had))\b`,
            r`\b(can't|cannot) (get|be|end up)( with)? (smaller|less)\b`,
          ],
        },
      ],
      flagPatterns: [
        // "Add across" — but not "if you add across you get 2/9, which is less than 1/3" (a correct rejection).
        r`(?<!\b(if|when|don'?t|not|never|can'?t)\b.{0,10})\badd(ing|ed|s)? (straight |it |them |everything )?across\b(?!.{0,60}\b((smaller|less) than (1/2|1/3|a half|a third|one half|the first|what you (started|had)|either|each|one of)|makes? no sense|doesn'?t make sense|wrong|impossible|can'?t be)\b)`,
        r`\badd(ing|ed)? (the |both )?(tops?|numerat[oe]rs?|top numbers?) and (then )?(add )?(the |both )?(bottoms?|denominat[oe]rs?|bottom numbers?)`,
        r`\badd(ing|ed)? (up )?(the |both )?(bottoms?|denominat[oe]rs?|bottom numbers?)( together| too| as well)?\b`,
        r`\b(bottoms?|denominat[oe]rs?|bottom numbers?) (get|gets|are|is) (added|plussed)\b`,
        // The signature wrong sums from this domain's items.
        r`\b(1/2 ?\+ ?1/3 ?(=|is|equals|makes|gives) ?2/5|1/3 ?\+ ?1/6 ?(=|is|equals|makes|gives) ?2/9|1/4 ?\+ ?1/2 ?(=|is|equals|makes|gives) ?2/6|x/2 ?\+ ?x/3 ?(=|is|equals|makes|gives) ?2x/5)\b`,
      ],
      sproutQuestions: [
        "1 + 1 is 2 and 2 + 3 is 5, so isn't 1/2 + 1/3 just 2/5?",
        "Why can't I add the bottoms when I'm allowed to add the tops?",
        'Is 2/5 more or less than 1/2? Hmm, why would that matter?',
        'We multiply straight across for times, so why not add straight across for plus?',
        'What does a common denominator actually do to the pieces?',
      ],
    },
    {
      id: 'math.mc.longer-decimal-larger',
      name: 'Longer decimals are larger',
      studentVoice: '0.125 is bigger than 0.5 because it has more digits.',
      explanation:
        'This is the whole-number rule, and for whole numbers it is always right: more digits means bigger (125 > 5), so reading the digits after the point as a whole number makes 0.125 look bigger than 0.5. But each place after the point is worth a tenth of the place before it, so the first digit after the point matters most. 0.5 is five tenths, while 0.125 is only one tenth and a bit.',
      conceptIds: ['math.decimal-compare', 'math.decimal-place-value'],
      prevalence: 0.35,
      sources: [
        {
          label:
            'Resnick, L. B., Nesher, P., Leonard, F., Magone, M., Omanson, S., & Peled, I. (1989). Conceptual bases of arithmetic errors: The case of decimal fractions. Journal for Research in Mathematics Education, 20(1), 8–27.',
        },
        {
          label:
            'Sackur-Grisvard, C., & Léonard, F. (1985). Intermediate cognitive organizations in the process of learning a mathematical concept: The order of positive decimal numbers. Cognition and Instruction, 2(2), 157–174.',
        },
        {
          label:
            'Steinle, V., & Stacey, K. (1998). The incidence of misconceptions of decimal notation amongst students in grades 5 to 10. Proceedings of the 21st Annual Conference of the Mathematics Education Research Group of Australasia (MERGA).',
        },
      ],
      labId: 'lab.math.decimal-zoom',
      bridge:
        "On a metre stick, 0.5 m reaches the halfway mark, but 0.125 m only gets an eighth of the way along. The extra digits in 0.125 don't push it further; they zoom in on a tiny stretch near the start, adding smaller and smaller pieces.",
      keyIdeas: [
        {
          id: 'k-tenths',
          statement: 'Look at tenths first: the first place after the point is worth the most.',
          patterns: [
            r`\b(compare|comparing|look at|check|start with|start at) (the )?(tenths|first (digit|number|place))\b`,
            r`\btenths? (place|digit|column|spot)\b`,
            r`\bfirst (digit|number|place) after the (decim[ae]l|point|dot)\b`,
            r`\b(place by place|digit by digit|from the left|left to right)\b`,
            r`\b\d (tenths?)\b`,
          ],
        },
        {
          id: 'k-zeros',
          statement: 'Add zeros to the end and the value stays the same: 0.5 = 0.500.',
          patterns: [
            r`\badd(ing|ed)? (a |some |on |the )?(zero|zeroes|zeros|0s?)\b`,
            r`\b0?\.50{1,3}\b`,
            r`\b(same|equal) (number|amount) of (digits|decim[ae]l places|places|numbers)\b`,
            r`\b(fill|pad|put)\w*\b.{0,20}\b(zero|zeros|zeroes)\b`,
            r`\b(50|500) (hundredths|thousandths)\b`,
          ],
        },
        {
          id: 'k-length',
          statement: 'More digits after the point do not make a decimal bigger; they add smaller and smaller pieces.',
          patterns: [
            r`\b(more|extra|longer|number of|how many) (digits|decim[ae]l places|places|numbers)\b.{0,40}\b(doesn'?t|does not|don'?t|do not|isn'?t|is not|not|never)\b`,
            r`\b(smaller|tinier) and (smaller|tinier)\b`,
            r`\blength (doesn'?t|does not|don'?t|isn'?t|is not|has nothing)\b`,
            r`\b(hundredths|thousandths)\b.{0,30}\b(smaller|tiny|tinier|less|little)\b`,
            r`\b(not|isn'?t) (about|because of) (the )?(length|how long|how many digits)\b`,
          ],
        },
      ],
      flagPatterns: [
        r`\b(more|extra|longer|lots of) (digits|numbers|decim[ae]l places|places)\b(?:(?!\b(not|never|no|but)\b|n't\b).){0,30}\b(bigg?er|larger|greater|more)\b(?! ?(precise|accurate|exact|detail\w*|specific))`,
        r`\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (it'?s|it is|its|it has|it'?s got|there (are|is)|0?\.\d+ (is|has)) (longer|the longest|more (digits|numbers|decim[ae]l places|places)|the most (digits|numbers|decim[ae]l places|places))\b`,
        r`\b(the )?long(er|est) (one|number|decim[ae]l)s? (is|are|=) (the )?(bigg?er|larger|greater|bigg?est|largest)\b|\bthe more (digits|decim[ae]l places|places|numbers)( after the (point|decim[ae]l|dot))?,? the (bigg?er|larger|greater|more)\b(?! ?(precise|accurate|exact))`,
        // Digits after the point read as a whole number ("25 is more than 3", "125 > 25", "75 is the biggest number
        // after the point"), only when a decimal is in the text. "45 > 40" or "30 > 25" (correct hundredths talk) never fires.
        r`(?:(?<=\.\d.*)|(?=.*\.\d))(?<!\b(though|although|but|not because|just because|even if)\b.{0,12})\b(\d{2} (is|are) (a )?(bigg?er|larger|greater|more)( number)? (than|then) \d|\d{3,} (is|are) (a )?(bigg?er|larger|greater|more)( number)? (than|then) \d{1,2}|\d{2,} (is|are) the (bigg?est|largest|most)( number)? after the (point|decim[ae]l|dot))(?!\.?\d)\b`,
        // Plural "digits/numbers after the point … bigger" (the singular "first number after the point is bigger" is correct tenths talk).
        r`\b(digits|numbers) after the (decim[ae]l( point)?|point|dot)\b(?:(?!\b(not|never|no)\b|n't\b).){0,30}\b(bigg?er|larger|greater|more)\b(?! ?(precise|detail|exact|accurate))`,
      ],
      sproutQuestions: [
        "125 is way bigger than 5, so isn't 0.125 bigger than 0.5?",
        "Doesn't adding more digits always make a number bigger?",
        'If I write 0.5 as 0.500, did it just get bigger?',
        'Would you rather have 0.5 of a chocolate bar or 0.125 of it? How can you tell?',
        'What is the first digit after the point actually worth?',
      ],
    },
    {
      id: 'math.mc.shorter-decimal-larger',
      name: 'Shorter decimals are larger',
      studentVoice: '0.3 is bigger than 0.45 because tenths are bigger than hundredths.',
      explanation:
        'This idea grows from a true fact: one tenth really is bigger than one hundredth, just as 1/3 is bigger than 1/4, and students who know their fractions well often carry that over to decimals (Resnick et al., 1989, called it the "fraction rule"). But 0.45 is not "45 tiny pieces": it is 4 tenths *plus* 5 hundredths, and 4 tenths already beats the 3 tenths in 0.3. Extra digits only add smaller pieces on top; they never make a decimal smaller.',
      conceptIds: ['math.decimal-compare', 'math.decimal-place-value'],
      prevalence: 0.2,
      sources: [
        {
          label:
            'Resnick, L. B., Nesher, P., Leonard, F., Magone, M., Omanson, S., & Peled, I. (1989). Conceptual bases of arithmetic errors: The case of decimal fractions. Journal for Research in Mathematics Education, 20(1), 8–27.',
        },
        {
          label:
            "Stacey, K., & Steinle, V. (1998). Refining the classification of students' interpretations of decimal notation. Hiroshima Journal of Mathematics Education, 6, 49–70.",
        },
        {
          label:
            'Sackur-Grisvard, C., & Léonard, F. (1985). Intermediate cognitive organizations in the process of learning a mathematical concept: The order of positive decimal numbers. Cognition and Instruction, 2(2), 157–174.',
        },
      ],
      labId: 'lab.math.decimal-zoom',
      bridge:
        'In money, $0.45 is 45 cents, while $0.3 is the same as $0.30: just 30 cents. Which would you rather have? Writing 0.3 as 0.30 puts both numbers in hundredths, and then it is 30 hundredths against 45 hundredths: 0.45 is more.',
      keyIdeas: [
        {
          id: 'k-pad',
          statement: 'Add a zero to turn 0.3 into 0.30, so both are in hundredths.',
          patterns: [
            r`\b0?\.30\b`,
            r`\badd(ing|ed)? (a |some |on |the )?(zero|zeroes|zeros|0s?)\b`,
            r`\b(same|equal) (number|amount) of (digits|decim[ae]l places|places|numbers)\b`,
            r`\b(30|thirty) (hundredths|cents)\b`,
            r`\b(fill|pad|put)\w*\b.{0,20}\b(zero|zeros|zeroes)\b`,
          ],
        },
        {
          id: 'k-tenths',
          statement: 'Compare tenths first: 0.45 has 4 tenths, which is more than 3 tenths.',
          patterns: [
            r`\b(4|four) tenths\b`,
            r`\b(compare|comparing|look at|check|start with) (the )?(tenths|first (digit|number|place))\b`,
            r`\btenths? (place|digit|column|spot)\b`,
            r`\bfirst (digit|number|place) after the (decim[ae]l|point|dot)\b`,
            r`\b(4|four) dimes\b`,
            r`\bfirst (digit|number|place)\b.{0,30}\b(tenths?|dimes?|worth (the )?most|matters? (the )?most|bigg(er|est))\b`,
          ],
        },
        {
          id: 'k-precise',
          statement: 'The hundredths in 0.45 are extra on top of its 4 tenths: more places add smaller pieces, they never make a number smaller.',
          patterns: [
            r`\b(precise|precision|exact|accurate|detail|detailed)\b`,
            r`\b(45|forty.five) (hundredths|cents)\b`,
            r`\b(4|four) tenths (and|plus|\+) (5|five) hundredths\b`,
            r`\b(extra|on top|in addition)\b.{0,20}\b(hundredths|tenths)\b`,
            r`\b(more|extra) (digits|places)\b.{0,30}\b(doesn'?t|does not|don'?t|do not|not)\b.{0,15}\b(smaller|less)\b`,
            r`\b(hundredths?|thousandths?|5|five)\b.{0,30}\b(extra|on top|added on|in addition|a (little|tiny) bit more|a bit more|bonus)\b`,
            r`\b(don't|doesn't|do not|does not|never|won't|can't)\b.{0,12}\bmake (it|the number|the decimal|them|a number|\d*\.\d+)( any)? (smaller|less)\b`,
            r`\b(more|extra) (decimal )?(digits|places|numbers)\b.{0,30}\b(don't|doesn't|do not|does not|not|never)\b.{0,15}\b(smaller|less)\b`,
            r`\bextra (pennies|cents?)\b`,
          ],
        },
      ],
      flagPatterns: [
        // "because it's in hundredths" / "because it's only tenths" (the length of the decimal decides).
        r`\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (it'?s|it is|its|they'?re|those are|that'?s|0?\.\d+ (is|are|has|goes)( in| to)?) (only |just |all )?(in |made of |the )?(hundredths|thousandths)\b|\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (it'?s|it is|its|0?\.\d (is|has)) (only |just |all )?(in |written in |made of |made up of )?tenths\b(?! (and|plus|\+))`,
        // "0.4 is in tenths, and tenths are bigger than hundredths": a true fact used to rank by length.
        r`\b(in|only|just|all|written in|made of) tenths\b(?:(?!\b(but|plus|not)\b|n't\b).){0,30}\btenths? (are|is) (always )?(bigg?er|larger|greater|more)\b(?! than (the )?\d)`,
        r`\bshort(er|est) (ones? |numbers? |decim[ae]ls? )?(is|are|=|means?) ?(the )?(bigg?er|larger|greater|bigg?est|largest|more)\b|\blong(er|est) (ones? |numbers? |decim[ae]ls? )?(is|are|=|means?) ?(the )?(smaller|smallest|less)\b|\bthe more (digits|decim[ae]l places|places|numbers),? the (smaller|less|littler|tinier)\b`,
        r`\b(is|are) (still |really |actually |definitely |obviously |way |much )?(bigg?er|larger|greater|more)\b.{0,30}\b(because|becuase|bc|b/c|since|cause|cuz|coz|as) (the )?tenths? (is|are|beat|beats) (always )?(bigg?er|larger|greater|more)? ?(than )?(the )?(hundredths?|thousandths?)\b|\btenths? (are|is) (always )?(bigg?er|larger|greater)( than (the )?(hundredths?|thousandths?))?,? (so|which means|that means)\b(?:(?!\b(but|not)\b|n't\b).){0,15}\b(0?\.\d|the shorter( one| decimal)?|the one with (fewer|less) digits)(?![\d.]) (is |must be |has to be )?(still |really |actually |obviously |definitely |way )?(bigg?er|larger|greater|wins|more)\b`,
        // "More digits make it smaller" (but not "more digits add smaller and smaller pieces").
        r`\b(more|extra|longer) (digits|decim[ae]l places|places)\b(?:(?!\b(not|never|no|but)\b|n't\b).){0,25}\b(means?|makes?|=) (it'?s |it is |it |the number |the decim[ae]l |a )?(smaller|less|littler|tinier)( number)?\b(?! and (smaller|tinier)| (pieces|parts|bits|amounts))`,
        r`\b(hundredths|thousandths) (are|is) (smaller|tinier|less)( pieces)?( than (tenths|hundredths))?\b(?:(?!\b(but|not|plus)\b|n't\b).){0,30}\b(so|that'?s why|which means)\b(?:(?!\b(not|never|but)\b|n't\b).){0,40}\b(is|are|'s) (the )?(smaller|smallest|less)\b`,
      ],
      sproutQuestions: [
        "Tenths are bigger than hundredths, so isn't 0.3 bigger than 0.45?",
        '0.45 is in hundredths, and hundredths are tiny… so it must be small, right?',
        'Is 0.3 really the same as 0.30? It looks so different!',
        'If I could have 30 cents or 45 cents, which should I pick, and why is that the same question?',
        'Which number has more tenths, 0.3 or 0.45? Does that settle it?',
      ],
    },
    {
      id: 'math.mc.mult-makes-bigger',
      name: 'Multiplying always makes bigger',
      studentVoice: 'If you multiply, the answer has to be bigger than what you started with.',
      explanation:
        'For years this rule never failed: every whole-number multiplication (except by 0 or 1) gave a bigger answer, so "multiplying makes bigger, dividing makes smaller" became an unspoken model that even guides which operation people choose (Fischbein et al., 1985). But 12 × 1/2 means "half of 12", which is only 6. Multiplying by a number between 0 and 1 shrinks, and dividing by one stretches (6 ÷ 1/2 = 12).',
      conceptIds: ['math.fraction-multiply', 'math.proportional'],
      prevalence: 0.5,
      sources: [
        {
          label:
            'Fischbein, E., Deri, M., Nello, M. S., & Marino, M. S. (1985). The role of implicit models in solving verbal problems in multiplication and division. Journal for Research in Mathematics Education, 16(1), 3–17.',
        },
        {
          label:
            'Bell, A., Fischbein, E., & Greer, B. (1984). Choice of operation in verbal arithmetic problems: The effects of number size, problem structure and context. Educational Studies in Mathematics, 15(2), 129–147.',
        },
        {
          label:
            'Greer, B. (1994). Extending the meaning of multiplication and division. In G. Harel & J. Confrey (Eds.), The Development of Multiplicative Reasoning in the Learning of Mathematics (pp. 61–85). Albany, NY: SUNY Press.',
        },
      ],
      labId: 'lab.math.scaling',
      bridge:
        "A photocopier's zoom button multiplies: 200% makes a picture twice as big, 100% keeps it the same, and 50% makes it half the size. Every one of those settings is multiplying, and multiplying by 1/2 is just pressing 50%.",
      keyIdeas: [
        {
          id: 'k-less-than-one',
          statement: 'Multiplying by a number less than 1 makes the answer smaller.',
          patterns: [
            r`\b(less|smaller) than (1|one)\b.{0,50}\b(smaller|less|shrinks?|decreases?|go(es)? down)\b`,
            r`\b(between|from) (0|zero) and (1|one)\b`,
            r`\b(times( by)?|multipl(y|ying|ied) by|×|\*|x) ?(a |any )?(fraction|decim[ae]l|0?\.\d+|\d/\d+|half|½|quarter)\b.{0,40}\b(smaller|less|shrinks?|decreases?|go(es)? down)\b`,
            r`\bshr(i|u)nks?\b`,
          ],
        },
        {
          id: 'k-of',
          statement: 'Multiplying by a fraction means taking that part of the number: × 1/2 means half of it.',
          patterns: [
            r`\bhalf of\b`,
            r`\b(part|fraction|portion|piece|bit|percent|%) of (the |a |that |this )?(number|amount|it|\d+)`,
            r`\b(three.quarters|two.thirds|\d/\d+|0?\.\d+) of\b`,
            r`\bof\b.{0,15}\bmeans?\b.{0,10}\b(times|multiply)`,
          ],
        },
        {
          id: 'k-scale',
          statement: 'Multiplying scales: by more than 1 it stretches, by exactly 1 it stays the same, by less than 1 it shrinks.',
          patterns: [
            r`\bscal(e|es|ed|ing)\b`,
            r`\b(bigg?er|greater|more) than (1|one)\b.{0,50}\b(bigg?er|grows?|stretch\w*|increases?|larger)\b`,
            r`\b(times|multiply(ing)? by) (1|one)\b.{0,30}\bsame\b`,
            r`\bstretch`,
            r`\b(zoom|photocopier|copier|resize|enlarge)`,
          ],
        },
      ],
      flagPatterns: [
        r`\bmultipl(y|ying|ication|ied)\b(?:(?!\b(not|never|by|than)\b|n't\b).){0,25}\b(always|has to|have to|must|will always|should always)\b.{0,20}\b(bigg?er|larger|more|greater|increase|grow)`,
        // "Multiplication makes bigger" — but not "multiplying makes it bigger only if / when the number is more than 1".
        r`\b(multiplication|multiplying|multiply|times|timesing)\b (always )?(makes?|means?|gives?|is) (it |things |numbers |the (answer|number) |you )?(bigg?er|larger|more|greater)\b(?!.{0,30}\b(only|if|when|unless)\b)|\bwhen(ever)? you (multiply|times)\b(?:(?!\b(by|not|than)\b|n't\b).){0,20}\b(it|the (answer|number)|things|numbers) (gets?|goes|becomes|is) (always )?(bigg?er|larger|greater|up)\b(?!.{0,25}\b(only|if|unless)\b)`,
        // "Dividing makes smaller / dividing shrinks" — but not "dividing 48 into 4 groups / by 4 / in half makes it smaller".
        r`\b(divid(e|ing|es)|division)\b(?:(?!\b(not|never|by|than|into|among|between|in|up)\b|n't\b).){0,20}\b((always )?(makes?|means?|gives?|has to|must)( be)? (it |things |numbers |the (answer|number) |them |everything )?(smaller|less)|(always )?shrinks)\b(?!.{0,25}\b(only|if|when|unless)\b)|\bless than (1|one)( (kg|kilo\w*|litre|liter|whole|pound))?\b.{0,30}\b(so|means)\b.{0,25}\b(divide|division|use ÷)\b`,
        r`\b(answer|product|result)s? (has to|have to|must|should|will always|is always|always has to) be (bigg?er|larger|greater|more)\b(?! than (1|one)\b)(?!.{0,40}\b(than (1|one)|by a number|than (each|both|either|the fractions?|what you add\w*)|sum|total|plus|add\w*)\b)`,
        r`\b(can'?t|cannot) (get|be|end up|become) (smaller|less)\b.{0,25}\bmultipl|\bmultipl\w*\b.{0,30}\b(can'?t|cannot) (get|be|end up|become) (smaller|less)\b`,
      ],
      sproutQuestions: [
        'Multiplying always made my numbers bigger before. Why would it stop now?',
        "How can 12 × 1/2 be only 6? Isn't \"times\" supposed to make things grow?",
        'If multiplying can make things smaller, then what does dividing do?',
        'What does "times one half" even mean in words?',
        'Does it matter whether I multiply by a number bigger or smaller than 1?',
      ],
    },
    {
      id: 'math.mc.additive-proportion',
      name: 'Ratios grow by adding',
      studentVoice: 'To keep a 4-by-6 picture the same shape at width 6, make it 8 tall — add 2 to both.',
      explanation:
        "Adding the same amount to both feels fair, and in additive situations it's exactly right: two friends aged 4 and 6 will be 6 and 8 in two years (many students use this strategy before multiplicative reasoning develops; Hart, 1984). But for shapes, recipes, maps and speeds the *ratio* must stay the same: 4 → 6 is × 1.5, so 6 must become 9, not 8. A 4-by-6 photo stretched to 6-by-8 comes out squatter than the original.",
      conceptIds: ['math.proportional'],
      prevalence: 0.4,
      sources: [
        { label: "Hart, K. M. (1984). Ratio: Children's strategies and errors. Windsor, UK: NFER-Nelson." },
        {
          label:
            "Karplus, R., Pulos, S., & Stage, E. K. (1983). Early adolescents' proportional reasoning on 'rate' problems. Educational Studies in Mathematics, 14(3), 219–233.",
        },
        {
          label:
            'Tourniaire, F., & Pulos, S. (1985). Proportional reasoning: A review of the literature. Educational Studies in Mathematics, 16(2), 181–204.',
        },
      ],
      labId: 'lab.math.stretch',
      bridge:
        "If pancake batter uses 2 cups of flour for every 1 cup of milk, a bigger batch needs both amounts doubled or tripled, not 3 extra cups of each. Adding 3 to both gives 5 flour to 4 milk, and the batter turns runny. Multiplying both is what keeps the taste the same, and it's also what keeps a photo the same shape.",
      keyIdeas: [
        {
          id: 'k-multiply',
          statement: 'To keep the same ratio, multiply (or divide) both amounts by the same number.',
          patterns: [
            r`\b(multipl\w*|times|scal\w*)\b.{0,30}\b(both|each|everything|the same (number|factor|amount))\b`,
            r`\b(same|common) (scale )?factor\b`,
            r`\b(both|each|everything)\b.{0,20}\b(multipl\w*|times|scaled|doubled|tripled|halved)\b`,
            r`\b(double|triple|halve|quadruple)[sd]? (both|everything|each|all)\b`,
            r`\b(doubl|tripl|halv)\w*\b.{0,40}\b(doubl|tripl|halv)\w*\b`,
          ],
        },
        {
          id: 'k-ratio',
          statement: 'What must stay the same is how many times bigger one amount is than the other, not the difference.',
          patterns: [
            r`\btimes (as )?(big|long|tall|much|many|bigg?er|longer|taller|wide|wider)\b`,
            r`\bratio\b`,
            r`\b(not|isn'?t) the (difference|gap)\b`,
            r`\b(difference|gap) (changes|doesn'?t stay|does not stay|isn'?t what)\b`,
            r`\b(1\.5|one and a half|1½|half again|3/2) times\b`,
            r`\b(for every|for each|per) (\d+|one|button|cup|cm|centimet\w*|inch)\b`,
            r`\b(times|x|×|\*) ?(1\.5|one and a half|1½|3/2)\b`,
          ],
        },
        {
          id: 'k-check',
          statement: 'Adding equal amounts changes the shape: 4-by-6 becomes a squatter 6-by-8, while × 1.5 gives 6-by-9.',
          patterns: [
            r`\badd\w*\b.{0,40}\b(changes?|distorts?|squish\w*|stretch\w*|squash\w*|warps?|ruins?|messes up)\b.{0,15}\b(the )?(shape|picture|photo|taste|recipe|ratio)\b`,
            r`\b(squish|squash|squat|distort|warp)\w*|\bout of proportion\b|\bstretched out\b`,
            r`\b(6|six)[ -]by[ -](9|nine)\b|\b(9|nine) (paper ?clips|clips|cm|tall|high)\b`,
            r`\b(check|test|try)\b.{0,20}\b(small|tiny|simple|extreme|easy)\b`,
          ],
        },
      ],
      flagPatterns: [
        // "Add 2 to both" — unless the sentence goes on to reject it ("…changes the shape", "…doesn't work").
        r`\badd(ed|ing|s)? (the same|\d+|two|three|four|five|six|nine) (amount |number |cm |cups? |inches )?(to|on(to)?) (both|each|the other|everything|the (height|width|other side|top and bottom|shaded( parts)?|milk|flour))\b(?!.{0,50}\b(squish|squash|squat|distort|ruin|warp|wrong|runny|out of proportion|different|mess(es|ed)? (it |things )?up|weird|wonky|looks? off|fatter|skinn|chang\w* (it|the (shape|taste|ratio|fraction|value|size|amount))|doesn'?t work|won'?t work|isn'?t right|fails?)\w*)`,
        // "Both went up by 2" / "the height has to grow by 2 too" (a lone "the width went up by 2" is just a fact).
        r`\b(both|they|each|the other( one| side)?)( each)? (went|go(es)?|grew|grows?|increas(e|es|ed)|gets?|got) (up )?by (the same|\d+(?:\.\d+)?|two|three|four|five|six)(?!\.?\d)\b(?! ?(times|x\b|×|factor|scale|multipl|ratio|percent|%))|\bthe (height|width|milk|flour|other|clips|paper ?clips|shaded parts)\b.{0,15}\b(go(es)?|grows?|increases?|gets?|has to|must|should)\b.{0,12}\bby (\d+|two|three|four|five|six)(?!\.?\d)\b.{0,10}\b(too|as well|also)\b`,
        // "It went up by 6, so the milk goes up by 6": the SAME amount (\3) is carried over.
        r`\b(went|goes|go|grew|grows|increased|increases|adds?) (up )?(?:by )?(\d+|two|three|four|five|six|nine)\b.{0,40}\b(so|then|since)\b.{0,40}\b(add|plus|up by|goes up|go up|grows?|increases?)\b.{0,15}?\b\3(?!\.?\d)\b(?! ?(times|x\b|×))|\b(add|adding) (\d+|two|three|four|five|six|nine) (to )?(the )?\w+ (too|as well)\b.{0,15}\b(since|because|as)\b.{0,30}\b(went|goes|grew) up (by )?\8\b`,
        r`\b(keep|keeps|same) (the )?(difference|gap)\b|\b(difference|gap) (stays?|remains?) (the )?same\b|\btimes (as )?(many|much)\W{0,2} means? (\d+|two|three|four|five) more\b`,
        r`\b(\d+|two|three|four) (buttons? |cm |cups? |clips? |paper ?clips? |inches )?(more|extra|wider|taller|longer|bigg?er|higher)\b.{0,40}\b(so|then|means)\b.{0,40}\b\1 (buttons? |cm |cups? |clips? |paper ?clips? |inches )?(more|extra|wider|taller|longer|bigg?er|higher)\b`,
      ],
      sproutQuestions: [
        "If the width grew by 2, why shouldn't the height grow by 2 too?",
        "If I can't add the same amount to both sides, what should I do to both instead?",
        'Would a 1-by-3 picture look the same shape as a 6-by-8 picture?',
        'When a photo keeps its shape, what stays the same: the gap between the sides, or something else?',
        'When does adding the same amount actually work?',
      ],
    },
    {
      id: 'math.mc.equals-do-something',
      name: "'=' means 'write the answer'",
      studentVoice: 'In 8 + 4 = □ + 5, the box is 12 because 8 + 4 is 12.',
      explanation:
        "Years of worksheets like 3 + 4 = __ teach that '=' means \"now write the answer\", and on those problems that reading works every time (McNeil & Alibali, 2005). But '=' really says *the two sides have the same value*, like a balanced scale, and that reading predicts which students succeed at solving equations (Knuth et al., 2006). In 8 + 4 = □ + 5 both sides must equal 12, so the box holds 7, not 12.",
      conceptIds: ['math.equals-sign', 'math.linear-equations'],
      prevalence: 0.45,
      sources: [
        {
          label:
            "Falkner, K. P., Levi, L., & Carpenter, T. P. (1999). Children's understanding of equality: A foundation for algebra. Teaching Children Mathematics, 6(4), 232–236.",
        },
        {
          label:
            'Knuth, E. J., Stephens, A. C., McNeil, N. M., & Alibali, M. W. (2006). Does understanding the equal sign matter? Evidence from solving equations. Journal for Research in Mathematics Education, 37(4), 297–312.',
        },
        {
          label:
            "Knuth, E. J., Alibali, M. W., McNeil, N. M., Weinberg, A., & Stephens, A. C. (2005). Middle school students' understanding of core algebraic concepts: Equivalence & variable. ZDM, 37(1), 68–76.",
        },
        {
          label: 'Kieran, C. (1981). Concepts associated with the equality symbol. Educational Studies in Mathematics, 12(3), 317–326.',
        },
        {
          label:
            "McNeil, N. M., & Alibali, M. W. (2005). Why won't you change your mind? Knowledge of operational patterns hinders learning and performance on equations. Child Development, 76(4), 883–899.",
        },
      ],
      labId: 'lab.math.balance',
      bridge:
        "A balance scale with 8 + 4 blocks on the left and a mystery bag plus 5 blocks on the right only balances if the bag holds 7, because both sides must weigh the same. The '=' sign is that balance point: it doesn't announce \"here comes the answer\", it says \"these two sides are worth the same\".",
      keyIdeas: [
        {
          id: 'k-same',
          statement: 'The equals sign means both sides have the same value.',
          patterns: [
            r`\b(both|two|each) sides?\b.{0,40}\b(same|equal|balance\w*|worth)\b`,
            r`\bsame (value|amount|number|total|thing)\b.{0,20}\b(both|each|the other)\b`,
            r`\b(left|one) side\b.{0,40}\b(equals?|same as|is the same|worth the same)\b.{0,20}\b(right|other) side\b`,
            r`\b(is|means|equals|=) (the )?same (as|value)\b`,
            r`\bworth the same\b`,
            r`\b(left|one) side\b.{0,30}\b(right|other) side\b.{0,30}\b(same|equal|balance\w*|worth)\b`,
            r`\b(sides?|they) (have|has|are|is) (got )?(the same|equal) (value|amount|number|total|worth)\b`,
          ],
        },
        {
          id: 'k-balance',
          statement: 'Like a balanced scale, the left side must weigh the same as the right side.',
          patterns: [r`\bbalanc`, r`\bscales?\b`, r`\bsee.?saw\b`, r`\bweigh`],
        },
        {
          id: 'k-check',
          statement: 'Check by calculating each side: 8 + 4 = 12 and 7 + 5 = 12.',
          patterns: [
            r`\b7 ?\+ ?5\b`,
            r`\b12 ?= ?12\b`,
            r`\b(both|each) (sides?|equations?|parts?)\b.{0,20}\b(is|are|=|equals?|make|makes|come to|comes to|give|gives) \d+`,
            r`\b(work(ing)? out|calculat\w*|check\w*|figure out|add(ing)? up|find) (both|each|the other|the right|the left) sides?\b`,
            r`\b(plug|put|substitute|try) (it |\d+ )?(back )?in\b`,
          ],
        },
      ],
      flagPatterns: [
        r`(equals?( sign)?|=( sign)?|the equal sign)\s(just\s)?(means?|is( where)?|tells? you( to)?|shows?)\s(to\s)?(you\s)?(write\s|put\s|give\s|find\s|get\s|that\s|where\s)?(the|your|an)\s(answer|result|total)\b|(\bequals|=)( sign)? (just )?means? ["']?(and then|and the next|the next|next|then|gives|makes|comes out to|is the result)\b`,
        r`\b(the )?answer (comes|goes|is|should be|has to be|has to come|must come|always comes) (right )?(next|after|on the right|at the end)\b|\bonly the (final )?answer (matters|counts)\b|\b(box|blank|missing number) (is|holds|gets) (just )?the (answer|total|result)\b(?! ?[,:]? ?\d)`,
        // "Add up all the numbers" — but not "add up everything on the left / on each side".
        r`\badd(ed|ing)? (up )?(all|every|all of|everything|up the numbers)\b(?!.{0,25}\b(on|of|for|in) (one|each|the left|the right|both|either|every|the other|that|this)\b)`,
        r`\b(box|blank|it|missing number|answer) (?:still |really |actually |obviously |definitely )?(is|=|equals|would be|should be|has to be|must be) (?:still |really |actually |obviously |definitely |just )?(\d+) (because|since|cause|as) (\d+) ?(\+|plus|and) ?(\d+) (is|=|equals|makes|gives)\b(?!.{0,50}(\+|plus|both|other side|same|right side))|\b(do|work out|calculate|solve|figure out) (the )?(left|first) (side|part|bit)\b.{0,30}\b(that'?s|is|gives|=) (the|your) answer\b`,
        // A bare "12 because 8 + 4 = 12": the answer is just the sum on one side (\1 repeats).
        r`^\W*(?:it'?s |the box is |box ?= ?|the answer is )?(\d+),? (?:because|since|cause|as) \d+ ?(?:\+|plus|and) ?\d+ (?:is|=|equals|makes|gives)(?: equal to)? ?\1\b(?!.{0,50}(\+|plus|both|other side|same|right side))`,
        // Knuth's equivalent-equations task: "31 − 9 gives a new answer, so m has to change".
        r`\b(new|different) (answer|number|total|result)s?\b.{0,40}\b(so|then)\b.{0,30}\b(m|x|it|the (box|answer|value))\b.{0,15}\b(changes?|has to change|must change|is different|different)\b`,
      ],
      sproutQuestions: [
        "Isn't the equals sign just where you write the answer?",
        "So in 8 + 4 = □ + 5, why isn't the box simply 12? What would each side add up to?",
        'Can the answer come before the equals sign, like in 7 = 3 + 4?',
        'If an equals sign were a see-saw, what would have to be true about the two sides?',
        'Is an equals sign more like "makes" or more like "is the same as"?',
      ],
    },
    {
      id: 'math.mc.variable-as-label',
      name: 'Letters are labels, not numbers',
      studentVoice: '"Six students for every professor" is 6S = P. S means students and P means professors.',
      explanation:
        'Letters really are used as labels all the time (5 m means 5 metres, and P marks a parking spot), so reading 6S = P as "6 students go with each professor" sounds exactly right (Clement, 1982). But in algebra a letter stands for a *number*: P is the number of professors, not a label for them. With 10 professors, S = 6P gives 60 = 6 × 10, while 6S = P would claim that 6 × 60 = 10.',
      conceptIds: ['math.variables', 'math.linear-equations'],
      prevalence: 0.4,
      sources: [
        {
          label:
            'Clement, J. (1982). Algebra word problem solutions: Thought processes underlying a common misconception. Journal for Research in Mathematics Education, 13(1), 16–30.',
        },
        {
          label:
            'Clement, J., Lochhead, J., & Monk, G. S. (1981). Translation difficulties in learning mathematics. The American Mathematical Monthly, 88(4), 286–290.',
        },
        {
          label:
            "Küchemann, D. (1981). Algebra. In K. M. Hart (Ed.), Children's Understanding of Mathematics: 11–16 (pp. 102–119). London: John Murray.",
        },
        {
          label:
            "MacGregor, M., & Stacey, K. (1997). Students' understanding of algebraic notation: 11–15. Educational Studies in Mathematics, 33(1), 1–19.",
        },
      ],
      bridge:
        'Before trusting an equation, test it like a scientist, with real numbers. With 10 professors there are 60 students: 6S = P claims 6 × 60 = 10 (no way), while S = 6P gives 60 = 6 × 10 (yes!). The letters are boxes that hold the *number of* students and the *number of* professors.',
      keyIdeas: [
        {
          id: 'k-number',
          statement: 'A letter is a placeholder for a number: S is the number of students, not a label.',
          patterns: [
            r`\b(number|amount|count|how many|total) of (students|professors|people|cats|dogs|sheep|farmers|pens|notebooks|things|items)\b`,
            r`\b(letters?|variables?|s|p|it)\b (stands? for|is|are|represents?|means?) (a |the |some |an )?(unknown )?(number|amount|value|quantity|price|cost)\b`,
            r`\bunknown (number|value|amount|quantity)\b`,
            r`\bstands? for (a |the )?(number|value|amount)\b|\bstands? for how many\b`,
            r`\b(letters?|variables?|s|p|it)\b (stands? for|is for|are for|is|are|represents?|means?) (a |the |some |an )?(unknown )?(numbers?|amounts?|values?|quantit(y|ies))\b`,
            r`\b(s|p|letters?|variables?)\b (is|means|=|stands for|represents|tells you) how many\b`,
            r`\b(letter|variable)s?\b.{0,30}\b(box|placeholder|container|slot|blank|spot|space)\b.{0,30}\bnumbers?\b`,
            r`\bplaceholders?\b`,
          ],
        },
        {
          id: 'k-test',
          statement: 'Test an equation by putting in real numbers: 10 professors means 60 students.',
          patterns: [
            r`\b(plug|put|substitute|try|test|sub|use)\w* (in |it with )?(some |real |actual |example |made.up )?(numbers?|values?|10|ten|\d+)\b`,
            r`\b(if|say|suppose|imagine|pretend) there (are|is|were|was) (\d+|ten|two|three|five)\b`,
            r`\b(6|six) ?(×|x|\*|times) ?(10|ten)\b|\b60 ?= ?60\b|\b(60|sixty) students\b`,
            r`\bcheck\w*\b.{0,20}\b(numbers?|values?|example)\b`,
          ],
        },
        {
          id: 'k-direction',
          statement: 'There are more students, so the number of professors must be multiplied by 6 to match: S = 6P.',
          patterns: [
            r`\bs ?= ?6 ?p\b|\bs ?= ?6 ?(×|x|\*) ?p\b`,
            r`\b(multipl\w*|times)\b.{0,15}\b(the )?(professors?|p)\b.{0,20}\b(by )?(6|six)\b`,
            r`\b(professors?|p)\b.{0,10}\b(times|×|x|\*) ?(6|six)\b`,
            r`\b(more|bigg?er|larger) (number of )?students\b.{0,60}\b(6|six)\b`,
            r`\bc ?= ?4 ?d\b|\bs ?= ?8 ?f\b`,
          ],
        },
      ],
      flagPatterns: [
        r`\b(s|p|c|d|f|a|b|n|the letters?|letters?|the variable|the s|the p)\b (still |just |really |obviously |clearly |only )?(stands? for|is short for|means|is for|=|represents?) (the word |for )?["']?(students|professors|cats|dogs|apples|bananas|pens|notebooks|people|sheep|farmers)\b`,
        // The reversed equations themselves — not when the learner is testing or rejecting them.
        r`(?<!\b(if you (write|wrote|put|use|say)|not|instead of|rather than|than|why)\b.{0,6})(\b6 ?s ?= ?p\b|\b4 ?c ?= ?d\b|\b8 ?s ?= ?f\b)(?!.{0,40}\b(wrong|impossible|backwards?|no way|would (mean|say|give)|gives? \d+ ?(×|x|times)|claims?|isn'?t|doesn'?t|can'?t)\b)`,
        r`\bletters? (are|is) (just )?(labels?|names?|short for|abbreviations?|objects?|initials?|things)\b`,
        // Word-order matching: "the 6 goes with the S" (the bigger group's letter).
        r`\bthe (\d+|six|four|eight) (goes|belongs|should go|has to go|is) (with|next to|in front of|by|beside) (the )?(s|c)\b|\b(\d+|six|four|eight) (students|cats|sheep)\b (for|per|to|go with|with) (every |each |one |1 |a )?(professor|dog|farmer)\b.{0,40}\b(so|means|is|=|which is|gives)\b.{0,10}\b\d+ ?[a-z] ?= ?[a-z]\b`,
        r`\b([a-z]|letters?|variables?)('?s)? (is|are|=|means?) (just )?(like )?(an? |\d+ )?(apples?|bananas?|fruit|objects?|things?)\b`,
      ],
      sproutQuestions: [
        'There are way more students than professors, so which letter should the 6 go with?',
        "If S doesn't mean 'students', then what is it?",
        'How can I check whether my equation is the right way round?',
        'If there are 10 professors, how many students are there? Does 6S = P agree?',
        'Is a letter in algebra a thing, or a number?',
      ],
    },
    {
      id: 'math.mc.conjoin',
      name: 'Join everything into one term',
      studentVoice: "2a + 3b isn't finished — the answer is 5ab.",
      explanation:
        'In arithmetic every answer is a single number (2 + 3 becomes 5), so an expression that still has a plus sign looks unfinished, and joining it into one term feels like completing the job (Booth, 1988). But 2a + 3b holds two quantities that can be different numbers, so there is nothing to merge. And 5ab means 5 × a × b, a different number altogether: with a = 1 and b = 10, 2a + 3b = 32 but 5ab = 50.',
      conceptIds: ['math.expressions'],
      prevalence: 0.35,
      sources: [
        {
          label:
            "Booth, L. R. (1988). Children's difficulties in beginning algebra. In A. F. Coxford & A. P. Shulte (Eds.), The Ideas of Algebra, K–12 (1988 Yearbook, pp. 20–32). Reston, VA: NCTM.",
        },
        {
          label:
            "Küchemann, D. (1981). Algebra. In K. M. Hart (Ed.), Children's Understanding of Mathematics: 11–16 (pp. 102–119). London: John Murray.",
        },
        {
          label:
            'Tirosh, D., Even, R., & Robinson, N. (1998). Simplifying algebraic expressions: Teacher awareness and teaching approaches. Educational Studies in Mathematics, 35(1), 51–64.',
        },
      ],
      bridge:
        "On a shopping receipt, 2 notebooks at *a* dollars each and 3 pens at *b* dollars each come to 2a + 3b, a finished total even though it has two parts. It can't be squashed further, because notebooks and pens can cost different amounts. Writing \"5ab\" would mean multiplying the two prices together, a number that has nothing to do with the bill.",
      keyIdeas: [
        {
          id: 'k-like',
          statement: 'Only like terms (same letter, same power) can be combined: 2a + 3a = 5a.',
          patterns: [
            r`\blike terms?\b`,
            r`\bsame (letter|variable|kind of term|unknown)s?\b`,
            r`\b(different|unlike) (letters|variables|terms|things|unknowns|numbers)\b`,
            r`\b\d+ ?([a-z]) ?\+ ?\d+ ?\1 ?(=|is|makes|equals) ?\d+ ?\1\b`,
            r`\bsame (type|kind)s?\b`,
            r`\b\d+ ([a-z]{3,}) ?\+ ?\d+ \1\b`,
          ],
        },
        {
          id: 'k-finished',
          statement: 'An expression like 2a + 3b is already finished: an answer can have a plus sign in it.',
          patterns: [
            r`\b(already|is|it'?s|its) (finished|done|simplified|complete|simplest|as simple as)\b`,
            r`\b(can'?t|cannot|can not|no way to|unable to)\s(be\s)?(combine|combined|simplif\w*|add(ed)? (them|together)|put (them )?together|join\w*)`,
            r`\b(leave|keep|stays?) (it |them |that )?(as it is|like that|the same|as is)\b`,
            r`\bplus sign\b`,
          ],
        },
        {
          id: 'k-ab',
          statement: 'ab means a × b, so 5ab is a different number: with a = 1 and b = 10, 2a + 3b = 32 but 5ab = 50.',
          patterns: [
            r`\bab (means|is|=|stands for) a ?(×|x|\*|times) ?b\b`,
            r`\ba times b\b`,
            r`\b\d*ab\b.{0,30}\b(multipl\w*|times)\b`,
            r`\b(plug|try|substitute|put|test|sub)\w* (in )?(some |real |actual )?(numbers|values|a ?=|\d)`,
          ],
        },
      ],
      flagPatterns: [
        r`(=|\bis|\bequals|\bwould be|\bbecomes|\bmakes|\bgives|\bget|\bit'?s) ?\d+ ?(ab|ba|xy|yx|pn|np)\b(?!.{0,25}\b(only|if|when)\b)`,
        r`\b(isn'?t|is not|not) (finished|done|simplified|complete|the final answer|simplest)\b`,
        // "2x + 3 = 5x" — but not "4x + 3 = 7x only when x = 1" (a correct, conditional statement).
        r`\b\d+ ?([a-z]) ?\+ ?\d+ ?(=|is|equals|makes|becomes) ?\d+ ?\1\b(?!.{0,25}\b(only|when|if|unless)\b)`,
        // Unlike terms merged: "2a + 3b = 5ab", "2x and 3 combine into 5x", "4x and 3 combine into one term, 7x".
        r`\b\d+ ?([a-z]) ?\+ ?\d+ ?([a-z]) ?(=|is|equals|makes|becomes) ?\d+ ?(\1\2|\2\1)\b|\b\d+ ?([a-z]) and \d+ (?:combine|join|go together|make|become)s? (?:in)?to (?:one term,? )?\d+ ?\5\b|\b\d+ ?([a-z]) and \d+ ?(?!\6)([a-z]) (?:combine|join|go together|make|become)s? (?:in)?to (?:one term,? )?\d+ ?(?:\6\7|\7\6)\b`,
        r`\b(add|put|combine|join|squash|smoosh|stick|mash)\w* (them|it|everything|the terms|all|it all|them all|the letters)\b.{0,10}\b(together|into one|in one)\b(?!.{0,30}\b(if|when|only|like terms?|same letter)\b)`,
        r`\b(answers?|it)\b.{0,15}\b(has to|must|should|always)\b.{0,10}\bbe\b.{0,6}\b(one|a single|1|just one) (term|thing)\b`,
      ],
      sproutQuestions: [
        "2a + 3b still has a plus sign in it. Doesn't that mean I'm not done?",
        'Why is 2a + 3a = 5a allowed, but not 2a + 3b?',
        'What does 5ab actually mean? Is it the same as 2a + 3b?',
        'If a = 1 and b = 10, what would 2a + 3b and 5ab each be?',
        'Can an answer really have a plus sign in it?',
      ],
    },
  ],

  /* ------------------------------------------------------------------- items */
  items: [
    /* ---- Whole-number operations ---- */
    {
      id: 'math.q.divide-48-by-4',
      conceptId: 'math.whole-ops',
      alsoTests: ['math.fraction-multiply'],
      representation: 'numeric',
      stem: 'Without calculating: is **48 ÷ 4** bigger or smaller than **48**?',
      answers: [
        { id: 'a', text: 'Smaller than 48', correct: true },
        { id: 'b', text: 'Bigger than 48', correct: false },
        { id: 'c', text: 'Exactly 48', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Splitting 48 into 4 equal groups puts fewer than 48 in each group.', correct: true },
        { id: 'b', text: 'Dividing always makes the answer smaller than the number you start with.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'c', text: 'Division is the opposite of multiplying, so the answer is 48 × 4.', correct: false },
      ],
      explanation:
        '48 ÷ 4 = 12, which is smaller than 48, but not because division *always* shrinks. Dividing by a number bigger than 1 splits the amount into more than one share, so each share is smaller. Divide by a number less than 1 and the answer grows: 48 ÷ 1/2 = 96, because 48 holds 96 halves.',
    },
    {
      id: 'math.q.times-as-many-stickers',
      conceptId: 'math.whole-ops',
      alsoTests: ['math.proportional'],
      representation: 'real-world',
      stem: 'Lena has **20** stickers. Tom has **4 times as many** stickers as Lena. How many stickers does Tom have?',
      answers: [
        { id: 'a', text: '24', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: '16', correct: false },
        { id: 'c', text: '5', correct: false },
        { id: 'd', text: '80', correct: true },
      ],
      reasons: [
        { id: 'a', text: "Tom's stickers make 4 groups the size of Lena's 20.", correct: true },
        { id: 'b', text: '"4 times as many" means 4 more than Lena, so add 4.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'c', text: '"Times as many" means sharing Lena\'s 20 into 4 groups.', correct: false },
      ],
      explanation:
        '"4 times as many" compares by multiplying: Tom has 4 groups of 20, which is 80. "4 more than" would be 24, an additive comparison. Mixing up the two is the same slip that later makes people add instead of multiply when they scale a recipe or a photo.',
    },

    /* ---- Fractions as numbers ---- */
    {
      id: 'math.q.number-line-three-quarters',
      conceptId: 'math.fraction-meaning',
      alsoTests: ['math.fraction-compare'],
      representation: 'visual',
      stem: 'Which point on the number line is at **3/4**?',
      figureSvg: FIG_NUMBER_LINE_QUARTERS,
      answers: [
        { id: 'a', text: 'Point B', correct: false },
        { id: 'b', text: 'Point A', correct: true },
        { id: 'c', text: 'Neither: 3/4 is a piece of a shape, not a point on a line', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'The whole line is the whole, so 3/4 is three-quarters of the way to 2.', correct: false },
        { id: 'b', text: 'From 0 to 1 is cut into 4 equal parts, and 3/4 is 3 of those parts.', correct: true },
        { id: 'c', text: '3/4 is past the 1/2 mark, because 4 is a bigger number than 2.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'd', text: 'Fractions are parts of pizzas and shapes; they are not numbers on a line.', correct: false },
      ],
      explanation:
        "A fraction is a number with its own spot on the number line. The whole is the distance from 0 to 1: cut it into 4 equal parts and count 3, and you reach Point A. Point B is 3/4 of the *whole line* (which is 2 units long), so it shows 1 1/2, not 3/4.",
    },
    {
      id: 'math.q.two-pizzas',
      conceptId: 'math.fraction-meaning',
      alsoTests: ['math.fraction-compare'],
      representation: 'visual',
      stem: 'Sam ate **1/2** of his pizza. Lea ate **1/3** of hers. The picture shows both pizzas. Who ate more pizza?',
      figureSvg: FIG_TWO_PIZZAS,
      answers: [
        { id: 'a', text: 'Sam', correct: false },
        { id: 'b', text: 'They ate the same amount', correct: false },
        { id: 'c', text: 'Lea', correct: true },
      ],
      reasons: [
        { id: 'a', text: "Lea's pizza is much bigger, so a third of it beats half of Sam's.", correct: true },
        { id: 'b', text: 'A half is always more than a third, no matter how big the pizza is.', correct: false },
        { id: 'c', text: 'A third is more than a half, because 3 is a bigger number than 2.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'd', text: 'Each of them ate one slice, so they ate the same.', correct: false },
      ],
      explanation:
        "A fraction is always a fraction *of something*. Half of a small pizza can be less than a third of a big one, and the picture shows Lea's third is clearly larger. \"A third is more because 3 is bigger than 2\" also lands on Lea, but for the wrong reason: for two same-size pizzas, a half beats a third.",
    },

    /* ---- Comparing fractions ---- */
    {
      id: 'math.q.two-thirds-two-fifths',
      conceptId: 'math.fraction-compare',
      representation: 'real-world',
      stem: 'Aya has run **2/3** of a lap. Ben has run **2/5** of the same lap. Who has run farther?',
      answers: [
        { id: 'a', text: 'Aya', correct: true },
        { id: 'b', text: 'Ben', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'c', text: 'They have run the same distance', correct: false },
      ],
      reasons: [
        { id: 'a', text: '5 is a bigger number than 3, so 2/5 is the bigger fraction.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'b', text: 'Both fractions have a 2 on top, so the distances are equal.', correct: false },
        { id: 'c', text: 'Fifths are smaller pieces than thirds, and both ran 2 pieces.', correct: true },
        { id: 'd', text: 'The fraction with the bigger bottom number is always the smaller one.', correct: false },
      ],
      explanation:
        "Fifths of a lap are shorter than thirds, and each runner has covered 2 pieces, so Aya (2/3) is ahead. The shortcut \"bigger bottom number means smaller fraction\" gets this one right, but only because both tops are 2; for 3/4 vs 2/3 it gives the wrong answer.",
    },
    {
      id: 'math.q.three-quarters-two-thirds',
      conceptId: 'math.fraction-compare',
      representation: 'numeric',
      stem: 'Which fraction is larger: **3/4** or **2/3**?',
      answers: [
        { id: 'a', text: '2/3', correct: false },
        { id: 'b', text: 'They are equal', correct: false },
        { id: 'c', text: '3/4', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Fourths are smaller pieces than thirds, so 2/3 must be bigger.', correct: false },
        { id: 'b', text: '4 is a bigger number than 3, so 3/4 is the bigger fraction.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'c', text: 'In twelfths, 3/4 is 9/12 and 2/3 is 8/12.', correct: true },
        { id: 'd', text: 'Each is one piece short of a whole, so they are the same size.', correct: false },
      ],
      explanation:
        'Rename with same-size pieces: 3/4 = 9/12 and 2/3 = 8/12, so 3/4 is larger. "4 is bigger than 3" lands on the right answer here by luck; the same rule says 1/8 beats 1/6. And "both are one piece short" misses that a missing quarter is smaller than a missing third.',
    },

    /* ---- Equivalent fractions ---- */
    {
      id: 'math.q.equal-to-two-thirds',
      conceptId: 'math.equivalent-fractions',
      representation: 'numeric',
      stem: 'Which fraction is **equal to 2/3**?',
      answers: [
        { id: 'a', text: '4/5', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: '4/6', correct: true },
        { id: 'c', text: '3/4', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'd', text: '2/6', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Adding the same number to the top and bottom keeps the fraction the same.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: 'Equal fractions keep the same top number and change the bottom.', correct: false },
        { id: 'c', text: 'Cutting each third into 2 equal pieces doubles the top and the bottom.', correct: true },
      ],
      explanation:
        'Multiplying the top and bottom by the same number renames a fraction without changing its size: 2/3 = 4/6, because each third is cut into 2 sixths. Adding the same number does change the size: 2/3 → 4/5 grows from about 0.67 to 0.8. Equivalence is multiplicative, the same idea that keeps a photo the same shape when you resize it.',
    },
    {
      id: 'math.q.shade-twelfths',
      conceptId: 'math.equivalent-fractions',
      alsoTests: ['math.fraction-meaning'],
      representation: 'visual',
      stem: 'Bar A shows **2/3**. Bar B is the same size, cut into **12** equal parts. How many parts of Bar B must be shaded so it shows the same amount as Bar A?',
      figureSvg: FIG_BARS_TWELFTHS,
      answers: [
        { id: 'a', text: '8', correct: true },
        { id: 'b', text: '11', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'c', text: '2', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Going from 3 parts to 12 adds 9, so add 9 to the shaded parts too.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: 'Each third is cut into 4 twelfths, so 2 thirds make 8 twelfths.', correct: true },
        { id: 'c', text: 'Cutting the bar into more parts does not change the 2 shaded parts.', correct: false },
      ],
      explanation:
        'Going from thirds to twelfths cuts every piece into 4, so the 2 shaded thirds become 8 shaded twelfths: 2/3 = 8/12. Adding 9 to the top and bottom gives 11/12, which is nearly the whole bar. Equivalent fractions come from multiplying, not adding.',
    },

    /* ---- Adding fractions ---- */
    {
      id: 'math.q.estimate-sum',
      conceptId: 'math.fraction-add',
      alsoTests: ['math.fraction-meaning'],
      representation: 'numeric',
      stem: '**Estimate** the answer to **12/13 + 7/8**. There is no time to work it out exactly. Which is closest?',
      answers: [
        { id: 'a', text: '1', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: '19', correct: false },
        { id: 'c', text: '21', correct: false },
        { id: 'd', text: '2', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Add the top numbers, 12 + 7, because the tops count the pieces.', correct: false },
        { id: 'b', text: 'Each fraction is a bit less than 1, so the sum is nearly 2.', correct: true },
        { id: 'c', text: 'Add the tops and add the bottoms: 19/21 is about 1.', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'd', text: 'Add the bottom numbers, 13 + 8, because the bottoms are the wholes.', correct: false },
      ],
      explanation:
        '12/13 and 7/8 are each just under 1, so their sum is just under 2. When this item appeared on a U.S. national assessment (NAEP; Carpenter et al., 1981), more 13-year-olds chose 19 or 21 than chose 2: they treated the tops and bottoms as separate whole numbers instead of seeing each fraction as one number.',
    },
    {
      id: 'math.q.third-plus-sixth',
      conceptId: 'math.fraction-add',
      alsoTests: ['math.equivalent-fractions'],
      representation: 'real-world',
      stem: 'A salad dressing uses **1/3 cup** of oil and **1/6 cup** of vinegar. How much liquid is that altogether?',
      answers: [
        { id: 'a', text: '2/9 cup', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: '1/2 cup', correct: true },
        { id: 'c', text: '2/6 cup', correct: false },
      ],
      reasons: [
        { id: 'a', text: '1/3 is the same as 2/6, and 2/6 + 1/6 makes 3/6.', correct: true },
        { id: 'b', text: 'Add the numerators and add the denominators: 1 + 1 over 3 + 6.', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'c', text: 'Keep the bigger denominator and add the two numerators.', correct: false },
      ],
      explanation:
        'Thirds and sixths are different-sized pieces, so rename first: 1/3 = 2/6, and 2/6 + 1/6 = 3/6 = 1/2. Adding across gives 2/9, which is *less* than the 1/3 you started with, and adding a positive amount can never make something smaller.',
    },
    {
      id: 'math.q.half-plus-third-vs-one',
      conceptId: 'math.fraction-add',
      alsoTests: ['math.fraction-compare'],
      representation: 'verbal',
      stem: 'Without working it out exactly: is **1/2 + 1/3** more than 1, less than 1, or exactly 1?',
      answers: [
        { id: 'a', text: 'More than 1', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'b', text: 'Exactly 1', correct: false },
        { id: 'c', text: 'Less than 1', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Two fractions added together always make one whole.', correct: false },
        { id: 'b', text: 'Add across: 1/2 + 1/3 = 2/5, and 2/5 is less than 1.', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'c', text: '1/3 is more than 1/2 because 3 is more than 2, so it goes past 1.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'd', text: 'To make 1 you need another 1/2, and 1/3 is less than 1/2.', correct: true },
      ],
      explanation:
        '1/2 + 1/2 would make exactly 1, and 1/3 is less than 1/2, so 1/2 + 1/3 is less than 1 (it is 5/6). The add-across route also says "less than 1" (right answer, wrong reason), but its 2/5 is even less than the 1/2 you started with, which is impossible when you add.',
    },

    /* ---- Multiplying by fractions ---- */
    {
      id: 'math.q.times-point-75',
      conceptId: 'math.fraction-multiply',
      representation: 'numeric',
      stem: 'Without calculating: is **36 × 0.75** greater than, less than, or equal to **36**?',
      answers: [
        { id: 'a', text: 'Less than 36', correct: true },
        { id: 'b', text: 'Greater than 36', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'c', text: 'Equal to 36', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Multiplying by a decimal keeps the number about the same size.', correct: false },
        { id: 'b', text: '0.75 is less than 1, so the answer is only three-quarters of 36.', correct: true },
        { id: 'c', text: 'Multiplying always gives an answer bigger than the number you start with.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
      ],
      explanation:
        '× 0.75 means "three-quarters of", and three-quarters of 36 is 27, which is less than 36. Multiplying by a number greater than 1 enlarges, by exactly 1 keeps the same, and by a number between 0 and 1 shrinks.',
    },
    {
      id: 'math.q.cheese-price',
      conceptId: 'math.fraction-multiply',
      alsoTests: ['math.whole-ops'],
      representation: 'real-world',
      stem: 'Cheese costs **$8 per kilogram**. Ana buys **0.4 kg**. Which calculation gives the price she pays?',
      answers: [
        { id: 'a', text: '8 ÷ 0.4', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'b', text: '0.4 ÷ 8', correct: false },
        { id: 'c', text: '8 × 0.4', correct: true },
        { id: 'd', text: '8 − 0.4', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'She buys less than a whole kilogram, so subtract from the $8.', correct: false },
        { id: 'b', text: 'She buys less than 1 kg, so the price must shrink, and dividing shrinks.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'c', text: 'Divide the smaller number by the bigger one to get a price.', correct: false },
        { id: 'd', text: 'Price = cost per kg × number of kg, even for less than 1 kg.', correct: true },
      ],
      explanation:
        'Whatever the amount, price = price per kilogram × kilograms: 3 kg costs 8 × 3, so 0.4 kg costs 8 × 0.4 = $3.20. Many people reach for division here because they expect multiplying to make the price bigger (Bell, Fischbein & Greer, 1984), yet 8 ÷ 0.4 would be $20!',
    },
    {
      id: 'math.q.number-line-times-two-thirds',
      conceptId: 'math.fraction-multiply',
      representation: 'visual',
      stem: 'Which point on the number line shows **6 × 2/3**?',
      figureSvg: FIG_NUMBER_LINE_TEN,
      answers: [
        { id: 'a', text: 'Point C', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'b', text: 'Point A', correct: true },
        { id: 'c', text: 'Point B', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Multiplying makes bigger, so the answer must be to the right of 6.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'b', text: 'Multiply by the bottom and divide by the top: 6 × 3 ÷ 2 = 9.', correct: false },
        { id: 'c', text: '× 2/3 means two-thirds of 6, and two-thirds of 6 is 4.', correct: true },
        { id: 'd', text: 'You just add the 2/3 on, so it lands a little past 6.', correct: false },
      ],
      explanation:
        'Multiplying by 2/3 means taking two-thirds of 6: split 6 into 3 equal parts of 2 and keep 2 of them. That is 4, Point A. Because 2/3 is less than 1, the answer lands to the *left* of 6. Point C (9) is 6 ÷ 2/3, the opposite operation.',
    },

    /* ---- Decimal place value ---- */
    {
      id: 'math.q.equal-to-point-five',
      conceptId: 'math.decimal-place-value',
      representation: 'numeric',
      stem: 'Which statement is **true**?',
      answers: [
        { id: 'a', text: '0.05 is equal to 0.5', correct: false },
        { id: 'b', text: '0.50 is larger than 0.5', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'c', text: '0.50 is smaller than 0.5', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'd', text: '0.50 is equal to 0.5', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'More digits after the point always make a decimal a bigger number.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'b', text: 'A zero on the end adds no hundredths: 5 tenths = 50 hundredths.', correct: true },
        { id: 'c', text: 'Hundredths are smaller than tenths, so 0.50 is the smaller one.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'd', text: 'A zero never changes a number, so 0.05 is the same as 0.5.', correct: false },
      ],
      explanation:
        '0.5 means 5 tenths; 0.50 means 5 tenths and 0 hundredths, the same amount (like $0.50 and half a dollar). A zero at the *end* of a decimal never changes its value, but a zero *between* the point and the 5 does: 0.05 is only 5 hundredths.',
    },
    {
      id: 'math.q.grids-point-3-vs-point-25',
      conceptId: 'math.decimal-place-value',
      alsoTests: ['math.decimal-compare'],
      representation: 'visual',
      stem: 'Each large square is **1 whole**. Grid A shows **0.3** and Grid B shows **0.25**. Which number is larger?',
      figureSvg: FIG_DECIMAL_GRIDS,
      answers: [
        { id: 'a', text: '0.3', correct: true },
        { id: 'b', text: '0.25', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'c', text: 'They are equal', correct: false },
      ],
      reasons: [
        { id: 'a', text: '25 is more than 3, so 0.25 must be the larger of the two numbers.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'b', text: '0.3 is written in tenths, and tenths are bigger pieces than hundredths.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'c', text: '3 tenths is 30 hundredths, and 30 hundredths beats 25 hundredths.', correct: true },
      ],
      explanation:
        'Grid A has 3 full columns (3 tenths = 30 hundredths); Grid B has 2 columns and 5 small squares (25 hundredths). 30 hundredths > 25 hundredths. "Tenths beat hundredths" gets this one right by luck: the same rule says 0.3 > 0.45, which is wrong.',
    },

    /* ---- Comparing decimals ---- */
    {
      id: 'math.q.juice-bottles',
      conceptId: 'math.decimal-compare',
      representation: 'real-world',
      stem: 'One bottle holds **0.45 L** of juice. Another holds **0.4 L**. Which bottle holds more?',
      answers: [
        { id: 'a', text: 'The 0.4 L bottle', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'b', text: 'They hold the same amount', correct: false },
        { id: 'c', text: 'The 0.45 L bottle', correct: true },
      ],
      reasons: [
        { id: 'a', text: '0.4 is in tenths, and tenths are bigger than hundredths.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'b', text: '0.45 has more digits, so it is the bigger amount.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'c', text: 'Both have 4 tenths, and the extra 5 is too small to matter.', correct: false },
        { id: 'd', text: '0.4 is 40 hundredths, and 45 hundredths is more than that.', correct: true },
      ],
      explanation:
        'Write 0.4 as 0.40: it is 40 hundredths against 45 hundredths, so the 0.45 L bottle holds more. "Longer is larger" happens to work here but fails for 0.5 vs 0.125. "Tenths beat hundredths" fails here, because 0.45 has 4 tenths *plus* 5 hundredths.',
    },
    {
      id: 'math.q.order-decimals',
      conceptId: 'math.decimal-compare',
      alsoTests: ['math.decimal-place-value'],
      representation: 'numeric',
      stem: 'Which list is in order from **smallest to largest**?',
      answers: [
        { id: 'a', text: '0.3, 0.25, 0.125', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'b', text: '0.125, 0.25, 0.3', correct: true },
        { id: 'c', text: '0.25, 0.3, 0.125', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Thousandths are smaller than hundredths, so the longest decimal is the smallest.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'b', text: 'Compare tenths first: 1 tenth, then 2 tenths, then 3 tenths.', correct: true },
        { id: 'c', text: '125 is bigger than 25, and 25 is bigger than 3, so 0.125 is largest.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
      ],
      explanation:
        "Compare place by place from the left: 0.125 has 1 tenth, 0.25 has 2 tenths, 0.3 has 3 tenths. The \"shorter is larger\" rule happens to give the right order here, but it also claims 0.3 > 0.45. A decimal's length tells you how precise it is, not how big.",
    },

    /* ---- The equals sign ---- */
    {
      id: 'math.q.equals-box',
      conceptId: 'math.equals-sign',
      representation: 'numeric',
      stem: 'What number goes in the box?\n\n**8 + 4 = □ + 5**',
      answers: [
        { id: 'a', text: '12', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: '17', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'c', text: '7', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Add up all the numbers you can see: 8 + 4 + 5 makes 17.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: 'Both sides must be worth the same: 12 = 7 + 5.', correct: true },
        { id: 'c', text: 'The = sign means the answer comes next, and 8 + 4 is 12.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
      ],
      explanation:
        'The equals sign says both sides have the same value. The left side is 12, so the right side must be 12 too: □ + 5 = 12, so □ = 7. This exact problem comes from research by Falkner, Levi and Carpenter (1999), where most elementary students wrote 12 or 17.',
    },
    {
      id: 'math.q.run-on-equals',
      conceptId: 'math.equals-sign',
      representation: 'verbal',
      stem: 'To work out "add 3 and 5, then add 2", Jamal writes:\n\n**3 + 5 = 8 + 2 = 10**\n\nIs what he wrote correct?',
      answers: [
        { id: 'a', text: 'No: 3 + 5 is not equal to 8 + 2', correct: true },
        { id: 'b', text: 'Yes: each step is right, and 10 is the answer', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'c', text: 'No: the answer should be 11', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Only the final answer matters, so steps can be written any way.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: 'Every = must join two things of equal value, and 8 is not 10.', correct: true },
        { id: 'c', text: 'An = sign just means "and the next result is".', correct: false, misconceptionId: 'math.mc.equals-do-something' },
      ],
      explanation:
        'Each equals sign makes a claim: "3 + 5 = 8 + 2" says 8 equals 10, which is false. Chaining steps with = comes from reading it as "and the next result is" (Kieran, 1981). A correct record is 3 + 5 = 8, then 8 + 2 = 10, or simply 3 + 5 + 2 = 10.',
    },
    {
      id: 'math.q.missing-addend-meaning',
      conceptId: 'math.equals-sign',
      representation: 'verbal',
      stem: 'What number goes in the box?\n\n**6 + □ = 10**',
      answers: [
        { id: 'a', text: '16', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: '4', correct: true },
        { id: 'c', text: '10', correct: false },
      ],
      reasonPrompt: 'What does the = sign tell you here?',
      reasons: [
        { id: 'a', text: 'That both sides are worth the same: 6 + 4 is worth 10.', correct: true },
        { id: 'b', text: 'That the answer comes next: 6 plus something gives the answer 10.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'c', text: 'To add up the numbers: 6 and 10 make 16.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'd', text: 'That the box should copy the number after it.', correct: false },
      ],
      explanation:
        'The box is 4. Here "the answer comes next" and "both sides are worth the same" both work, but only "same value" works for 8 + 4 = □ + 5 or 2x + 3 = x + 7. Students who read = as "the same as" do much better at solving equations (Knuth et al., 2006).',
    },

    /* ---- Variables ---- */
    {
      id: 'math.q.students-professors',
      conceptId: 'math.variables',
      alsoTests: ['math.whole-ops'],
      representation: 'verbal',
      stem: 'At a university there are **six times as many students as professors**. Using **S** for the number of students and **P** for the number of professors, which equation is correct?',
      answers: [
        { id: 'a', text: '6S = P', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'S = P + 6', correct: false },
        { id: 'c', text: 'S + P = 6', correct: false },
        { id: 'd', text: 'S = 6P', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'S is for students and P is for professors: 6 students to 1 professor.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'The 6 goes with the S, because it says "six times as many students".', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'c', text: 'Six times as many means 6 more students than professors.', correct: false },
        { id: 'd', text: 'With 10 professors there are 60 students, and 60 = 6 × 10.', correct: true },
      ],
      explanation:
        'Test with numbers: 10 professors means 60 students, and only S = 6P gives 60 = 6 × 10. "6S = P" reads naturally as "6 students per professor", but it actually says six times the number of students equals the number of professors. Clement (1982) found this reversal even among university engineering students.',
    },
    {
      id: 'math.q.pens-notebooks',
      conceptId: 'math.variables',
      alsoTests: ['math.expressions'],
      representation: 'real-world',
      stem: 'Pens cost **p** dollars each and notebooks cost **n** dollars each. What does **3p + 2n** stand for?',
      answers: [
        { id: 'a', text: 'The 3 pens and the 2 notebooks themselves', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: '5pn, since 3p + 2n simplifies to one term', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'c', text: 'The cost of 3 pens and 2 notebooks', correct: true },
        { id: 'd', text: 'The price of one pen plus one notebook', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'The letter p is short for pens and n is short for notebooks.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'You cannot say what it means until you know p and n.', correct: false },
        { id: 'c', text: 'p and n are prices, so 3p + 2n is an amount of money.', correct: true },
        { id: 'd', text: 'An answer should be one term, so 3p + 2n becomes 5pn.', correct: false, misconceptionId: 'math.mc.conjoin' },
      ],
      explanation:
        "p is a *number*, the price of one pen, so 3p is the cost of 3 pens and 3p + 2n is the total cost in dollars. Reading p as \"pens\" is natural, since letters are often abbreviations (5 m = 5 metres), but it hides what algebra does: if pens cost $2 and notebooks $4, then 3p + 2n = $14.",
    },

    /* ---- Expressions ---- */
    {
      id: 'math.q.simplify-2a-3b',
      conceptId: 'math.expressions',
      alsoTests: ['math.variables'],
      representation: 'numeric',
      stem: 'Simplify **2a + 3b** as far as possible.',
      answers: [
        { id: 'a', text: '2a + 3b (it is already simplest)', correct: true },
        { id: 'b', text: '5ab (add the numbers, join the letters)', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'c', text: '6ab (multiply the numbers)', correct: false },
        { id: 'd', text: '5 (the letters cancel out)', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'a and b can be different numbers, so 2a and 3b cannot combine.', correct: true },
        { id: 'b', text: 'An answer should be a single term, so everything gets joined.', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'c', text: "a is apples and b is bananas, and you can't add apples and bananas.", correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'd', text: 'In a sum, letters cancel out and leave just the numbers.', correct: false },
      ],
      explanation:
        '2a + 3b is already finished: a and b can be different numbers, so 2a and 3b are unlike terms, and 5ab (5 × a × b) is a different number altogether (try a = 1, b = 10: 32 versus 50). Wanting a one-term answer is a habit from arithmetic, where every answer is a single number (Booth, 1988). "You can\'t add apples and bananas" also lands on 2a + 3b, but for the wrong reason: a and b are numbers, not fruit, and that habit is what turns "six times as many students" into 6S = P.',
    },
    {
      id: 'math.q.combine-3x-4x',
      conceptId: 'math.expressions',
      representation: 'verbal',
      stem: 'Four classmates simplified **3x + 4x** and got four different answers. Whose answer is right?',
      answers: [
        { id: 'a', text: "Ana's: 7x²", correct: false },
        { id: 'b', text: "Ben's: 7x", correct: true },
        { id: 'c', text: "Caz's: 12x", correct: false },
        { id: 'd', text: "Dev's: 7", correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Always join everything into one term: 3 + 4 = 7, then put the x on the end.', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'b', text: '3 lots of a number plus 4 lots of the same number is 7 lots.', correct: true },
        { id: 'c', text: "3 x's and 4 x's are like 3 apples and 4 apples: 7 apples.", correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'd', text: 'x times x makes x², and 3 + 4 makes 7.', correct: false },
      ],
      explanation:
        '3x + 4x = 7x because x stands for the same number in both terms: 3 lots of it plus 4 lots of it is 7 lots (try x = 10: 30 + 40 = 70). "Always join into one term" and "x is like an apple" both give 7x here, but the first turns 2a + 3b into 5ab, and the second leads to 6S = P.',
    },

    /* ---- Linear equations ---- */
    {
      id: 'math.q.same-solution',
      conceptId: 'math.linear-equations',
      alsoTests: ['math.equals-sign'],
      representation: 'verbal',
      stem: 'Look at these two equations:\n\n**2m + 15 = 31** and **2m + 15 − 9 = 31 − 9**\n\nIs the value of **m** the same in both?',
      answers: [
        { id: 'a', text: 'Yes: m has the same value in both', correct: true },
        { id: 'b', text: 'No: the second one has different numbers', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'c', text: 'You can only tell by solving both', correct: false },
      ],
      reasons: [
        { id: 'a', text: '31 − 9 gives a new answer, 22, so m has to change too.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: 'Taking 9 from both sides keeps them equal, so the same m works.', correct: true },
        { id: 'c', text: 'You always have to solve an equation to know anything about it.', correct: false },
      ],
      explanation:
        'Subtracting 9 from both sides keeps them balanced, so the same m (m = 8) makes both equations true, with no solving needed. This task comes from equals-sign research (Knuth et al., 2005): students who read = as "the same value as" were more likely to see, without solving, that m stays the same.',
    },
    {
      id: 'math.q.half-plus-third-of-x',
      conceptId: 'math.linear-equations',
      alsoTests: ['math.fraction-add'],
      representation: 'numeric',
      stem: 'What value of **x** makes this true?\n\n**x/2 + x/3 = 10**',
      answers: [
        { id: 'a', text: '25', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: '2', correct: false },
        { id: 'c', text: '12', correct: true },
        { id: 'd', text: '60', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Add the tops and bottoms: x/2 + x/3 = 2x/5, so 2x = 50 and x = 25.', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: 'Multiply 10 by both bottoms: 10 × 2 × 3 = 60.', correct: false },
        { id: 'c', text: 'Half of x plus a third of x is 5/6 of x, and 5/6 of 12 is 10.', correct: true },
        { id: 'd', text: 'The bottoms make 2 + 3 = 5, and 10 ÷ 5 = 2.', correct: false },
      ],
      explanation:
        'Check by substituting: 12/2 + 12/3 = 6 + 4 = 10. Half of something plus a third of it is 3/6 + 2/6 = 5/6 of it. Adding across (2x/5) treats halves and thirds as if they were the same size, and x = 25 gives 12.5 + 8.33…, far more than 10.',
    },
    {
      id: 'math.q.solve-2x-plus-3',
      conceptId: 'math.linear-equations',
      alsoTests: ['math.expressions'],
      representation: 'numeric',
      stem: 'Solve: **2x + 3 = 15**',
      answers: [
        { id: 'a', text: 'x = 3', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'b', text: 'x = 9', correct: false },
        { id: 'c', text: 'x = 7.5', correct: false },
        { id: 'd', text: 'x = 6', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Move the 3 to the other side: 2x = 15 + 3 = 18, so x = 9.', correct: false },
        { id: 'b', text: '2x and 3 combine into 5x, so 5x = 15 and x = 3.', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'c', text: 'Subtract 3 from both sides (2x = 12), then halve: x = 6.', correct: true },
        { id: 'd', text: 'Divide the 15 by the 2 in front of x: 15 ÷ 2 = 7.5.', correct: false },
      ],
      explanation:
        'Undo the steps while keeping the balance: 2x + 3 = 15 → 2x = 12 → x = 6 (check: 2 × 6 + 3 = 15). Turning 2x + 3 into 5x joins a term with x to a plain number, but they are unlike terms. With x = 3, the left side is only 9.',
    },

    /* ---- Proportional reasoning ---- */
    {
      id: 'math.q.mr-short-mr-tall',
      conceptId: 'math.proportional',
      alsoTests: ['math.fraction-multiply'],
      representation: 'visual',
      stem: '**Mr Short** is 4 buttons tall, the same height as 6 paper clips. **Mr Tall** is 6 buttons tall. How many paper clips tall is Mr Tall?',
      figureSvg: FIG_MR_SHORT_TALL,
      answers: [
        { id: 'a', text: '8 paper clips', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: '9 paper clips', correct: true },
        { id: 'c', text: '12 paper clips', correct: false },
        { id: 'd', text: '10 paper clips', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Every 2 buttons match 3 clips, so 6 buttons match 9 clips.', correct: true },
        { id: 'b', text: 'Mr Tall is 2 buttons taller, so he must be 2 paper clips taller too.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'c', text: 'Mr Tall is about twice as tall, so double the 6 clips.', correct: false },
        { id: 'd', text: "Add his 6 buttons to Mr Short's 4 to get 10.", correct: false },
      ],
      explanation:
        '4 buttons = 6 clips, so 2 buttons = 3 clips and 6 buttons = 9 clips. Answering 8 (add 2 to both) is the classic additive strategy researchers have found in many young teenagers (Hart, 1984; Karplus et al., 1983): it keeps the *difference* the same, but here the *ratio* must stay the same.',
    },
    {
      id: 'math.q.square-photo',
      conceptId: 'math.proportional',
      alsoTests: ['math.equivalent-fractions'],
      representation: 'real-world',
      stem: 'A **square** photo is 3 cm wide and 3 cm tall. Jo enlarges it to **5 cm wide**, keeping exactly the same shape. How tall is it now?',
      answers: [
        { id: 'a', text: '5 cm', correct: true },
        { id: 'b', text: '6 cm', correct: false },
        { id: 'c', text: '3 cm', correct: false },
        { id: 'd', text: '7.5 cm', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Enlarging means doubling, so 3 cm becomes 6 cm.', correct: false },
        { id: 'b', text: 'The width grew by 2 cm, so the height has to grow by 2 cm too.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'c', text: 'Both sides are multiplied by 5/3, so 3 cm becomes 5 cm.', correct: true },
        { id: 'd', text: 'Only the width was changed, so the height stays 3 cm.', correct: false },
      ],
      explanation:
        "It is still a square, so it is 5 cm tall. Adding 2 cm to both sides happens to work here, but only because a square's height is 1 × its width. Try \"add 2\" on a 3-by-6 photo: you get 5-by-8, which is squatter than the original. The multiplicative rule (× 5/3) gives 5-by-10 and keeps the shape.",
    },

    /* =================================================== transfer-only items */
    {
      id: 'math.q.t-sugar',
      conceptId: 'math.fraction-compare',
      representation: 'real-world',
      transferOnly: true,
      stem: 'Ravi needs **3/8** of a cup of sugar. He has **1/2** a cup. Does he have enough?',
      answers: [
        { id: 'a', text: 'Yes: 1/2 cup is more than 3/8 cup', correct: true },
        { id: 'b', text: 'No: 3/8 cup is more than 1/2 cup', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'c', text: 'It is exactly the same amount', correct: false },
      ],
      reasons: [
        { id: 'a', text: '3 and 8 are bigger numbers than 1 and 2, so 3/8 is more.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
        { id: 'b', text: '1/2 is the same as 4/8, and 4/8 is more than 3/8.', correct: true },
        { id: 'c', text: 'Both are less than a whole cup, so they are about the same.', correct: false },
      ],
      explanation:
        '1/2 = 4/8, and 4 eighths is more than 3 eighths, so Ravi has enough, with 1/8 cup to spare. Comparing 3 and 8 against 1 and 2 as whole numbers treats a fraction as two separate numbers instead of one amount.',
    },
    {
      id: 'math.q.t-walk',
      conceptId: 'math.fraction-add',
      representation: 'real-world',
      transferOnly: true,
      stem: 'Mia walks **1/4 mile** to the park, then **1/2 mile** to school. How far does she walk in total?',
      answers: [
        { id: 'a', text: '2/6 mile', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: '1/8 mile', correct: false },
        { id: 'c', text: '3/4 mile', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'Add the tops and the bottoms: 1 + 1 over 4 + 2.', correct: false, misconceptionId: 'math.mc.add-across' },
        { id: 'b', text: '1/2 mile is 2/4 mile, so 1/4 + 2/4 = 3/4.', correct: true },
        { id: 'c', text: 'Two fractions combine by multiplying: 1/4 × 1/2.', correct: false },
      ],
      explanation:
        "Halves and quarters are different sizes, so rename: 1/2 = 2/4, and 1/4 + 2/4 = 3/4 mile. Adding across gives 2/6 = 1/3 mile, less than the 1/2-mile second part alone, which can't be right for a total.",
    },
    {
      id: 'math.q.t-parcels',
      conceptId: 'math.decimal-compare',
      representation: 'real-world',
      transferOnly: true,
      stem: 'Three parcels weigh **1.08 kg**, **1.8 kg** and **1.75 kg**. Which parcel is heaviest?',
      answers: [
        { id: 'a', text: '1.75 kg', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'b', text: '1.8 kg', correct: true },
        { id: 'c', text: '1.08 kg', correct: false },
      ],
      reasons: [
        { id: 'a', text: '1.8 is 1.80, and 80 hundredths beats 75 and 8 hundredths.', correct: true },
        { id: 'b', text: '75 is the biggest number after the point, so 1.75 kg wins.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'c', text: '1.8 has the fewest digits, and shorter decimals are bigger.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'd', text: 'The zero in 1.08 makes the 8 count for more.', correct: false },
      ],
      explanation:
        "Line up the places: 1.08, 1.80, 1.75. Compare tenths (0, 8 and 7): 1.8 kg is heaviest. Reading the digits after the point as whole numbers (8, 8, 75) makes 1.75 look biggest, but those digits are tenths and hundredths, not ones. \"Shorter is bigger\" also picks 1.8, by luck.",
    },
    {
      id: 'math.q.t-milk',
      conceptId: 'math.decimal-compare',
      representation: 'real-world',
      transferOnly: true,
      stem: 'A recipe needs **0.6 L** of milk. Your carton holds **0.75 L**. Do you have enough?',
      answers: [
        { id: 'a', text: 'No: 0.6 L is more than 0.75 L', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'b', text: 'It is exactly the right amount', correct: false },
        { id: 'c', text: 'Yes: 0.75 L is more than 0.6 L', correct: true },
      ],
      reasons: [
        { id: 'a', text: '75 is a bigger number than 6, so 0.75 is the bigger amount.', correct: false, misconceptionId: 'math.mc.longer-decimal-larger' },
        { id: 'b', text: '0.6 is in tenths, and tenths are bigger than hundredths.', correct: false, misconceptionId: 'math.mc.shorter-decimal-larger' },
        { id: 'c', text: '0.6 = 0.60, and 75 hundredths is more than 60 hundredths.', correct: true },
        { id: 'd', text: 'Both are less than 1 litre, so they are about the same.', correct: false },
      ],
      explanation:
        'Write 0.6 as 0.60: it is 60 hundredths against 75 hundredths, so you have enough. "Tenths beat hundredths" forgets that 0.75 has 7 tenths, more than the 6 tenths in 0.6. And "75 is bigger than 6" gets the right answer by luck: it would also say 0.125 > 0.5.',
    },
    {
      id: 'math.q.t-times-or-divide',
      conceptId: 'math.fraction-multiply',
      representation: 'numeric',
      transferOnly: true,
      stem: 'Which is greater: **50 × 0.9** or **50 ÷ 0.9**?',
      answers: [
        { id: 'a', text: '50 ÷ 0.9', correct: true },
        { id: 'b', text: '50 × 0.9', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'c', text: 'They are equal', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'Multiplying makes numbers bigger and dividing makes them smaller.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
        { id: 'b', text: '0.9 is almost 1, so both answers are basically 50.', correct: false },
        { id: 'c', text: '0.9 is less than 1: × 0.9 shrinks 50, and ÷ 0.9 stretches it.', correct: true },
      ],
      explanation:
        '50 × 0.9 = 45 (90% of 50) and 50 ÷ 0.9 ≈ 55.6. With a number less than 1, multiplying shrinks and dividing stretches, the opposite of what whole numbers taught us.',
    },
    {
      id: 'math.q.t-pancakes',
      conceptId: 'math.proportional',
      representation: 'real-world',
      transferOnly: true,
      stem: 'A pancake recipe uses **3 cups of flour** for **2 cups of milk**. Sam uses **9 cups of flour**. How much milk keeps the pancakes the same?',
      answers: [
        { id: 'a', text: '8 cups', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: '6 cups', correct: true },
        { id: 'c', text: '4.5 cups', correct: false },
        { id: 'd', text: '18 cups', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'The flour went up by 6 cups, so the milk goes up by 6 cups too.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
        { id: 'b', text: 'Use half as much milk as flour: half of 9 is 4.5.', correct: false },
        { id: 'c', text: 'The flour was tripled, so the milk is tripled too: 3 × 2 = 6.', correct: true },
      ],
      explanation:
        '3 cups → 9 cups of flour is × 3, so the milk must also be × 3: 2 → 6 cups. Adding 6 to both gives 9 flour to 8 milk, almost 1 to 1, a much runnier batter than 3 to 2.',
    },
    {
      id: 'math.q.t-box-left',
      conceptId: 'math.equals-sign',
      representation: 'numeric',
      transferOnly: true,
      stem: 'What number goes in the box?\n\n**□ + 4 = 5 + 9**',
      answers: [
        { id: 'a', text: '14', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: '18', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'c', text: '5', correct: false },
        { id: 'd', text: '10', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'The box is the answer to the sum, and 5 + 9 is 14.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'b', text: 'Both sides must be worth the same, and 10 + 4 is 14.', correct: true },
        { id: 'c', text: 'Add every number you can see: 4 + 5 + 9.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
        { id: 'd', text: 'The box matches the number in the same spot on the other side.', correct: false },
      ],
      explanation:
        'The right side is worth 14, so the left side must be worth 14 too: □ + 4 = 14, so □ = 10. Putting 14 in the box would make the left side 18, and the scale would tip.',
    },
    {
      id: 'math.q.t-cats-dogs',
      conceptId: 'math.variables',
      representation: 'verbal',
      transferOnly: true,
      stem: 'Write an equation for: **"The number of cats is 4 times the number of dogs."** Use **C** for the number of cats and **D** for the number of dogs.',
      answers: [
        { id: 'a', text: '4C = D', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'C = D + 4', correct: false },
        { id: 'c', text: 'C = 4D', correct: true },
      ],
      reasons: [
        { id: 'a', text: 'C stands for cats and D for dogs; write the words as letters in order.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'If there are 3 dogs there are 12 cats, and 12 = 4 × 3.', correct: true },
        { id: 'c', text: '4 cats go with each dog, so the 4 belongs next to the C.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'd', text: '"Times" means more than, so add 4 to the number of dogs.', correct: false },
      ],
      explanation:
        'Test it: 3 dogs means 12 cats, and C = 4D gives 12 = 4 × 3. Translating word by word ("cats is 4 times dogs") happens to work for this sentence, but the same habit turns "six times as many students as professors" into the reversed 6S = P.',
    },
    {
      id: 'math.q.t-sheep-farmers',
      conceptId: 'math.variables',
      representation: 'verbal',
      transferOnly: true,
      stem: 'On a farm there are **8 times as many sheep as farmers**. Using **S** for the number of sheep and **F** for the number of farmers, which equation is correct?',
      answers: [
        { id: 'a', text: 'S = 8F', correct: true },
        { id: 'b', text: '8S = F', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'c', text: 'S = F + 8', correct: false },
      ],
      reasons: [
        { id: 'a', text: 'S is for sheep and F is for farmers: 8 sheep go with 1 farmer.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
        { id: 'b', text: 'With 2 farmers there are 16 sheep, and 16 = 8 × 2.', correct: true },
        { id: 'c', text: 'There are 8 more sheep than farmers, so add 8.', correct: false },
      ],
      explanation:
        'Test it with numbers: 2 farmers means 16 sheep, and only S = 8F gives 16 = 8 × 2. 8S = F would mean 8 × 16 = 2. S and F are the *numbers* of sheep and farmers, not labels for them.',
    },
    {
      id: 'math.q.t-4x-plus-3',
      conceptId: 'math.expressions',
      representation: 'numeric',
      transferOnly: true,
      stem: 'For which values of **x** is **4x + 3** equal to **7x**?',
      answers: [
        { id: 'a', text: 'Every value of x, because 4 + 3 = 7', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'b', text: 'Only x = 1', correct: true },
        { id: 'c', text: 'No value of x at all', correct: false },
      ],
      reasons: [
        { id: 'a', text: '4x and 3 combine into one term, 7x, so they are the same.', correct: false, misconceptionId: 'math.mc.conjoin' },
        { id: 'b', text: '3 has no x, so 4x + 3 and 7x can never be equal.', correct: false },
        { id: 'c', text: 'Try values: x = 2 gives 11 and 14, but x = 1 gives 7 and 7.', correct: true },
        { id: 'd', text: 'x is a thing, like an apple, and you cannot add a plain number to it.', correct: false, misconceptionId: 'math.mc.variable-as-label' },
      ],
      explanation:
        'Substitute to check: x = 2 gives 4 × 2 + 3 = 11 but 7 × 2 = 14, so they are not the same expression. They are equal only when 3 = 3x, that is x = 1. 4x and 3 are unlike terms, so 4x + 3 is already as simple as it gets.',
    },
  ],

  /* -------------------------------------------------------------- references */
  references: [
    {
      label:
        'Siegler, R. S., Duncan, G. J., Davis-Kean, P. E., et al. (2012). Early predictors of high school mathematics achievement. Psychological Science, 23(7), 691–697.',
      url: 'https://doi.org/10.1177/0956797612440101',
    },
    {
      label:
        'Ni, Y., & Zhou, Y.-D. (2005). Teaching and learning fraction and rational numbers: The origins and implications of whole number bias. Educational Psychologist, 40(1), 27–52.',
      url: 'https://doi.org/10.1207/s15326985ep4001_3',
    },
    {
      label:
        'National Mathematics Advisory Panel (2008). Foundations for Success: The Final Report of the National Mathematics Advisory Panel. Washington, DC: U.S. Department of Education.',
    },
    {
      label:
        "Hart, K. M. (Ed.). (1981). Children's Understanding of Mathematics: 11–16 (Concepts in Secondary Mathematics and Science project). London: John Murray.",
    },
    {
      label:
        'Steinle, V., & Stacey, K. (1998). The incidence of misconceptions of decimal notation amongst students in grades 5 to 10. Proceedings of the 21st Annual Conference of the Mathematics Education Research Group of Australasia (MERGA).',
    },
    {
      label:
        'Knuth, E. J., Stephens, A. C., McNeil, N. M., & Alibali, M. W. (2006). Does understanding the equal sign matter? Evidence from solving equations. Journal for Research in Mathematics Education, 37(4), 297–312.',
    },
  ],
};
