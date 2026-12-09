/**
 * Taproot — Biology domain: Evolution by Natural Selection.
 *
 * Hand-authored by content-biology. Design notes, the misconception → item map and the
 * full source list live in docs/content-biology.md.
 *
 * Content rules followed here:
 *  - Populations evolve; individuals do not. Mutations are random *with respect to need*
 *    (mutagens change how often, not which); selection is non-random; fitness = reproductive
 *    success; humans and chimpanzees share a common ancestor ~6–7 million years ago.
 *  - Distractors use the words students actually use in the research literature.
 *  - Several items are deliberate FALSE-POSITIVE traps: the right answer is reachable with
 *    misconception reasoning, and only the reason tier exposes it.
 *  - Option ids are a–d; the UI shuffles display order.
 */
import type { Domain, Item } from './schema';

/* ------------------------------------------------------------------ figures */
/* Inline SVGs: viewBox-based, palette colours from CONTRACTS §4, no scripts/ids/external refs. */

const FIG_FINCH_BEAKS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 215" width="400" height="215" role="img" aria-label="Bar graph of beak depth in one finch population before a drought. Depths range from about 7.5 to 11.5 millimetres. Most birds have beaks 9 to 10 millimetres deep, with fewer birds at the shallow and deep ends.">' +
  '<text x="215" y="16" text-anchor="middle" font-size="13" font-weight="600" fill="#1d2a22">Finch beak depth before the drought</text>' +
  '<g fill="#2a9d8f"><rect x="57" y="160" width="36" height="10"/><rect x="97" y="135" width="36" height="35"/><rect x="137" y="95" width="36" height="75"/><rect x="177" y="50" width="36" height="120"/><rect x="217" y="40" width="36" height="130"/><rect x="257" y="90" width="36" height="80"/><rect x="297" y="130" width="36" height="40"/><rect x="337" y="160" width="36" height="10"/></g>' +
  '<path d="M50 170H380M50 30V170M95 170v5M175 170v5M255 170v5M335 170v5" stroke="#46564c" stroke-width="1.5" fill="none"/>' +
  '<g font-size="13" fill="#46564c" text-anchor="middle"><text x="95" y="189">8</text><text x="175" y="189">9</text><text x="255" y="189">10</text><text x="335" y="189">11</text><text x="215" y="208">Beak depth (mm)</text><text transform="translate(22 100) rotate(-90)">Number of birds</text></g></svg>';

const FIG_REPLICA_PLATING =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200" role="img" aria-label="Replica plating. Left: an original plate with no antibiotic holding ten bacterial colonies, three of them circled. A velvet pad copies the pattern onto a plate with antibiotic on the right. Only three colonies grow there, in the same positions as the three circled colonies on the original plate.">' +
  '<g stroke="#46564c" stroke-width="2"><circle cx="85" cy="95" r="62" fill="#f6f1e7"/><circle cx="315" cy="95" r="62" fill="#dff1ee"/></g>' +
  '<g fill="#c8924f"><circle cx="55" cy="67" r="6"/><circle cx="89" cy="55" r="6"/><circle cx="115" cy="81" r="6"/><circle cx="43" cy="103" r="6"/><circle cx="77" cy="91" r="6"/><circle cx="107" cy="117" r="6"/><circle cx="123" cy="61" r="6"/><circle cx="61" cy="131" r="6"/><circle cx="93" cy="139" r="6"/><circle cx="41" cy="81" r="6"/><circle cx="345" cy="81" r="6"/><circle cx="273" cy="103" r="6"/><circle cx="323" cy="139" r="6"/></g>' +
  '<g fill="none" stroke="#2a9d8f" stroke-width="2"><circle cx="115" cy="81" r="10"/><circle cx="43" cy="103" r="10"/><circle cx="93" cy="139" r="10"/></g>' +
  '<g fill="none" stroke="#7d8a82" stroke-dasharray="2 2"><circle cx="285" cy="67" r="6"/><circle cx="319" cy="55" r="6"/><circle cx="307" cy="91" r="6"/><circle cx="337" cy="117" r="6"/><circle cx="353" cy="61" r="6"/><circle cx="291" cy="131" r="6"/><circle cx="271" cy="81" r="6"/></g>' +
  '<rect x="176" y="84" width="48" height="22" rx="4" fill="#7a8a99"/><path d="M152 95H174M226 95H240" stroke="#46564c" stroke-width="2"/><path d="M248 95l-9-5v10z" fill="#46564c"/>' +
  '<g font-size="13" fill="#46564c" text-anchor="middle"><text x="200" y="76">velvet pad</text><text x="200" y="124">copies pattern</text><text x="85" y="176" font-weight="600" fill="#1d2a22">Original plate</text><text x="85" y="192">no antibiotic</text><text x="315" y="176" font-weight="600" fill="#1d2a22">Copy plate</text><text x="315" y="192">with antibiotic</text></g></svg>';

const FIG_FLUCTUATION =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 215" width="400" height="215" role="img" aria-label="Bar graph of resistant colonies on plates from ten separate cultures (illustrative). Counts: 0, 1, 0, 0, 3, 0, 58, 0, 2 and 11. Most plates have none or a few; one plate has a jackpot of 58.">' +
  '<text x="215" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="#1d2a22">Resistant colonies per plate (illustrative)</text>' +
  '<g fill="#2a9d8f"><rect x="94" y="168" width="24" height="2"/><rect x="190" y="164" width="24" height="6"/><rect x="254" y="54" width="24" height="116"/><rect x="318" y="166" width="24" height="4"/><rect x="350" y="148" width="24" height="22"/></g>' +
  '<path d="M50 170H380M50 40V170M46 130h4M46 90h4M46 50h4" stroke="#46564c" stroke-width="1.5" fill="none"/>' +
  '<g font-size="12" fill="#1d2a22" text-anchor="middle"><text x="74" y="165">0</text><text x="106" y="163">1</text><text x="138" y="165">0</text><text x="170" y="165">0</text><text x="202" y="159">3</text><text x="234" y="165">0</text><text x="266" y="49">58</text><text x="298" y="165">0</text><text x="330" y="161">2</text><text x="362" y="143">11</text></g>' +
  '<g font-size="12" fill="#46564c" text-anchor="middle"><text x="74" y="186">1</text><text x="106" y="186">2</text><text x="138" y="186">3</text><text x="170" y="186">4</text><text x="202" y="186">5</text><text x="234" y="186">6</text><text x="266" y="186">7</text><text x="298" y="186">8</text><text x="330" y="186">9</text><text x="362" y="186">10</text><text x="215" y="206" font-size="13">Culture number</text></g>' +
  '<g font-size="12" fill="#46564c" text-anchor="end"><text x="42" y="174">0</text><text x="42" y="134">20</text><text x="42" y="94">40</text><text x="42" y="54">60</text></g></svg>';

const FIG_DEER_TABLE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 172" width="400" height="172" role="img" aria-label="Table of four male deer. Deer A: won 14 fights, 190 kilograms, lived 9 years, 3 offspring reached adulthood. Deer B: 4 fights, 150 kilograms, 7 years, 8 offspring. Deer C: 9 fights, 170 kilograms, 15 years, 2 offspring. Deer D: 11 fights, 210 kilograms, 5 years, 1 offspring.">' +
  '<g fill="#f6f1e7"><rect x="4" y="50" width="392" height="30"/><rect x="4" y="110" width="392" height="30"/></g>' +
  '<path d="M4 44H396" stroke="#46564c" stroke-width="1.5"/>' +
  '<g font-size="12" font-weight="600" fill="#46564c" text-anchor="middle"><text x="30" y="34">Deer</text><text x="100" y="20">Fights</text><text x="100" y="34">won</text><text x="170" y="20">Body</text><text x="170" y="34">mass (kg)</text><text x="240" y="20">Lived</text><text x="240" y="34">(years)</text><text x="330" y="20">Offspring that</text><text x="330" y="34">reached adulthood</text></g>' +
  '<g font-size="14" fill="#1d2a22" text-anchor="middle"><g font-weight="700"><text x="30" y="70">A</text><text x="30" y="100">B</text><text x="30" y="130">C</text><text x="30" y="160">D</text></g>' +
  '<text x="100" y="70">14</text><text x="170" y="70">190</text><text x="240" y="70">9</text><text x="330" y="70">3</text>' +
  '<text x="100" y="100">4</text><text x="170" y="100">150</text><text x="240" y="100">7</text><text x="330" y="100">8</text>' +
  '<text x="100" y="130">9</text><text x="170" y="130">170</text><text x="240" y="130">15</text><text x="330" y="130">2</text>' +
  '<text x="100" y="160">11</text><text x="170" y="160">210</text><text x="240" y="160">5</text><text x="330" y="160">1</text></g></svg>';

const FIG_MICE_GENERATIONS =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 215" width="400" height="215" role="img" aria-label="Stacked bar graph of a mouse population on dark lava rock. Percentage of mice with dark fur: generation 1, 5 percent; generation 10, 20 percent; generation 20, 50 percent; generation 30, 80 percent; generation 40, 95 percent. The rest have sandy fur.">' +
  '<rect x="70" y="8" width="12" height="12" fill="#2a2017"/><text x="88" y="18" font-size="13" fill="#46564c">dark fur</text><rect x="160" y="8" width="12" height="12" fill="#e8c48a" stroke="#c8924f"/><text x="178" y="18" font-size="13" fill="#46564c">sandy fur</text>' +
  '<g fill="#e8c48a" stroke="#c8924f"><rect x="70" y="40" width="44" height="130"/><rect x="140" y="40" width="44" height="130"/><rect x="210" y="40" width="44" height="130"/><rect x="280" y="40" width="44" height="130"/><rect x="350" y="40" width="44" height="130"/></g>' +
  '<g fill="#2a2017"><rect x="70" y="163.5" width="44" height="6.5"/><rect x="140" y="144" width="44" height="26"/><rect x="210" y="105" width="44" height="65"/><rect x="280" y="66" width="44" height="104"/><rect x="350" y="46.5" width="44" height="123.5"/></g>' +
  '<path d="M60 170H398" stroke="#46564c" stroke-width="1.5"/>' +
  '<g font-size="13" fill="#1d2a22" text-anchor="middle" font-weight="600"><text x="92" y="35">5%</text><text x="162" y="35">20%</text><text x="232" y="35">50%</text><text x="302" y="35">80%</text><text x="372" y="35">95%</text></g>' +
  '<g font-size="13" fill="#46564c" text-anchor="middle"><text x="92" y="187">1</text><text x="162" y="187">10</text><text x="232" y="187">20</text><text x="302" y="187">30</text><text x="372" y="187">40</text><text x="232" y="207">Generation</text></g><text x="64" y="35" font-size="12" fill="#46564c" text-anchor="end">% dark</text></svg>';

const FIG_COMPOUNDING =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 215" width="400" height="215" role="img" aria-label="Line graph from a simple model. The share of the population carrying the variant starts at 1 percent, rises slowly for about 200 generations, reaches 50 percent at about 460 generations, and passes 99 percent by about 920 generations.">' +
  '<text x="54" y="20" font-size="13" font-weight="600" fill="#1d2a22">Share of population with the variant</text>' +
  '<path d="M50 100H370" stroke="#e3dccd" stroke-width="1.5" stroke-dasharray="4 4"/>' +
  '<path d="M50 30V170H370M130 170v5M210 170v5M290 170v5M370 170v5" stroke="#46564c" stroke-width="1.5" fill="none"/>' +
  '<polyline points="50,168.6 66,167.7 82,166.3 98,164 114,160.4 130,154.8 146,146.7 162,135.4 178,120.9 194,104.1 210,86.9 226,71.1 242,58.3 258,48.7 274,42 290,37.5 306,34.7 322,32.9 338,31.8 354,31.1 370,30.7" fill="none" stroke="#2a9d8f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
  '<g font-size="12" fill="#46564c" text-anchor="end"><text x="44" y="174">0%</text><text x="44" y="104">50%</text><text x="44" y="34">100%</text></g>' +
  '<g font-size="12" fill="#46564c" text-anchor="middle"><text x="50" y="188">0</text><text x="130" y="188">250</text><text x="210" y="188">500</text><text x="290" y="188">750</text><text x="370" y="188">1000</text><text x="210" y="207" font-size="13">Generations</text></g></svg>';

const FIG_HOMINID_TREE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 210" width="400" height="210" role="img" aria-label="Evolutionary tree of four living apes: human, chimpanzee, gorilla and orangutan, with time running upward from past to now. Human and chimpanzee branches join at a common ancestor about 6 to 7 million years ago. That branch joins gorilla further back, and orangutan joins at the base.">' +
  '<path d="M70 40L115 105L160 40M115 105L182 130L250 40M182 130L261 165L340 40M261 165V192" fill="none" stroke="#2a9d8f" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M64 124L108 108" stroke="#7d8a82" stroke-width="1.2"/><circle cx="115" cy="105" r="6" fill="#c8924f" stroke="#fffdf8" stroke-width="2"/>' +
  '<g font-size="13" font-weight="600" fill="#1d2a22" text-anchor="middle"><text x="70" y="28">Human</text><text x="160" y="28">Chimpanzee</text><text x="250" y="28">Gorilla</text><text x="335" y="28">Orangutan</text></g>' +
  '<g font-size="12" fill="#46564c"><text x="8" y="136">Common ancestor of</text><text x="8" y="151">humans and chimps,</text><text x="8" y="166">about 6–7 million years ago</text></g>' +
  '<path d="M388 188V58" stroke="#7d8a82" stroke-width="1.5"/><path d="M388 48l-5 10h10z" fill="#7d8a82"/>' +
  '<g font-size="12" fill="#7d8a82" text-anchor="middle"><text x="388" y="44" dy="-4">now</text><text x="388" y="202">past</text></g></svg>';

const FIG_VERTEBRATE_TREE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 205" width="400" height="205" role="img" aria-label="Evolutionary tree with four animals at the tips, in this order: mouse, bird, lizard, frog. Bird and lizard join at the most recent branch point. That branch then joins mouse. Frog joins at the base of the tree.">' +
  '<path d="M160 40L205 105L250 40M70 40L137 140L205 105M137 140L238 175L340 40M238 175V198" fill="none" stroke="#2a9d8f" stroke-width="3" stroke-linejoin="round"/>' +
  '<g fill="#c8924f"><circle cx="205" cy="105" r="4.5"/><circle cx="137" cy="140" r="4.5"/><circle cx="238" cy="175" r="4.5"/></g>' +
  '<g font-size="13" font-weight="600" fill="#1d2a22" text-anchor="middle"><text x="70" y="28">Mouse</text><text x="160" y="28">Bird</text><text x="250" y="28">Lizard</text><text x="340" y="28">Frog</text></g></svg>';

/* -------------------------------------------------------------------- items */

const PROBE_ITEMS: Item[] = [
  /* ---------------------------------------------------------- traits */
  {
    id: 'bio.q.snail-shells',
    conceptId: 'bio.traits',
    alsoTests: ['bio.inheritance'],
    representation: 'real-world',
    stem: 'A biologist collects 100 grove snails of the same species from one meadow and lines up their shells. What is she most likely to see?',
    answers: [
      { id: 'a', text: 'All 100 shells look the same, because they belong to the same species.', correct: false },
      { id: 'b', text: 'Shells vary in colour and banding, even side by side.', correct: true },
      { id: 'c', text: 'Shells differ because each snail changed its shell to match the ground it sat on.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'Shells look alike until the meadow changes; then new patterns appear as needed.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    reasons: [
      { id: 'a', text: 'Members of one species share the same genes, so they are built the same way.', correct: false },
      { id: 'b', text: "Each snail's shell slowly shifts colour over its life to blend in with its spot.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'A population only produces new variety when it needs it to survive.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Variation is normal within a species, and much of it is inherited from parents.', correct: true },
    ],
    explanation:
      'Grove snails (*Cepaea nemoralis*) are a classic example: one meadow holds yellow, pink and brown shells with different numbers of dark bands, and these differences are largely inherited. Variation is the normal state of a population and exists *before* any change in the environment — which is exactly what natural selection needs to work on. A snail cannot repaint its own shell to match the ground.',
  },
  {
    id: 'bio.q.finch-beaks',
    conceptId: 'bio.traits',
    alsoTests: ['bio.inheritance', 'bio.selection'],
    representation: 'visual',
    stem: 'The graph shows beak depth in a population of medium ground finches on a Galápagos island, measured **before** a severe drought. During the drought, mostly large, hard seeds were left to eat.\n\nWhat made it possible for natural selection to change this population during the drought?',
    figureSvg: FIG_FINCH_BEAKS,
    answers: [
      { id: 'a', text: 'The birds already differed in beak depth, and beak depth is largely inherited.', correct: true },
      { id: 'b', text: 'The drought caused the birds to grow deeper beaks because they needed them.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Cracking hard seeds made beaks deeper, and chicks inherited those deeper beaks.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'The birds had identical beaks, so a brand-new mutation was needed to change it.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'Animals develop the body parts they need when their food supply changes.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'Beaks get stronger with use, and that strength is handed down to chicks.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'c', text: 'Birds of one species are basically identical, so change needs a new mutation.', correct: false },
      { id: 'd', text: 'Selection can only sort variation that already exists and is passed on.', correct: true },
    ],
    explanation:
      "In Peter and Rosemary Grant's studies on Daphne Major, finches with deeper beaks survived the 1977 drought better because they could crack the large, tough seeds that remained, and the next generation had deeper beaks on average. That only worked because beak depth already varied (the spread in the graph) and is strongly inherited. Using a beak does not change the genes a bird passes on.",
  },

  /* ----------------------------------------------------- inheritance */
  {
    id: 'bio.q.weismann-mice',
    conceptId: 'bio.inheritance',
    representation: 'real-world',
    stem: 'In the 1880s, the biologist August Weismann cut off the tails of mice, let them breed, then cut off the tails of their pups too — for five generations in a row.\n\nWhat were the tails of the pups born in the fifth generation like?',
    answers: [
      { id: 'a', text: 'Noticeably shorter, because their parents and grandparents had their tails cut.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: 'A mix: some pups had short tails and some had normal ones.', correct: false },
      { id: 'c', text: 'Normal length, just like the tails of mice whose parents were never cut.', correct: true },
      { id: 'd', text: "Longer than normal, because the mice's bodies made up for the loss.", correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    reasons: [
      { id: 'a', text: 'Passed-down changes start small, so five generations is too few to show them.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: 'Mice need tails for balance, so their young are born with what they need.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Cutting a tail changes the body, not the DNA in the eggs and sperm that make pups.', correct: true },
      { id: 'd', text: "A mouse's tail grows back after it is cut, so there is no loss to pass on.", correct: false },
    ],
    explanation:
      'Weismann reported that not one of the 901 pups born over five generations had a missing or even shortened tail. Cutting changes the parent’s body, but offspring develop from the DNA in egg and sperm cells, which the cut never touched. Weismann himself noted that cutting is not the same as use and disuse, yet later work agrees: changes to the body during life are not written into the genes. Watch the trap: "normal tails, because five generations is too few" gets the answer right while still assuming that cut tails can be inherited.',
  },
  {
    id: 'bio.q.weightlifter',
    conceptId: 'bio.inheritance',
    representation: 'real-world',
    stem: "Maya trains as a weightlifter for ten years and builds very large, strong muscles. Later she has a baby.\n\nWill the baby be born with larger muscles because of Maya's training?",
    answers: [
      { id: 'a', text: 'Yes — the baby will be born with bigger muscles than other babies.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: "There's no way to know until the baby has grown up.", correct: false },
      { id: 'c', text: 'No — her training will not give the baby bigger muscles at birth.', correct: true },
    ],
    reasons: [
      { id: 'a', text: "Babies don't need big muscles, so their bodies won't make them.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: "A parent's hard work gets passed on, but it takes many generations to show.", correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'c', text: 'Genes play no part in muscle size, so it is not inherited.', correct: false },
      { id: 'd', text: 'Training changed her muscles, not the genes in her eggs.', correct: true },
    ],
    explanation:
      'Exercise changes muscle cells, but a baby develops from an egg and sperm whose DNA the training did not rewrite — so trained muscles are not inherited. Genes do influence how muscular a person *can* become, which is why "muscles have nothing to do with genes" is also off. This is a false-positive trap: "babies don\'t need muscles" and "it takes many generations" both reach "No" while still assuming body changes can be handed down.',
  },

  /* -------------------------------------------------------- mutation */
  {
    id: 'bio.q.mutation-origin',
    conceptId: 'bio.mutation',
    representation: 'verbal',
    stem: 'Which statement best describes how new mutations arise in a population?',
    answers: [
      { id: 'a', text: "They arise when an organism's cells sense that a new trait is needed.", correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'They happen mainly in old or sick organisms, so they rarely matter.', correct: false },
      { id: 'c', text: 'They are harmful, so they play no real role in evolution.', correct: false },
      { id: 'd', text: 'They arise all the time as random copying errors, whether or not they help.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Evolution is random, so mutations — and who survives — are all down to luck.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'Mutations happen whether or not they would be useful.', correct: true },
      { id: 'c', text: 'Cells can detect danger and change the right genes to deal with it.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: 'Mutations damage DNA, and damage makes things work worse, not better.', correct: false },
    ],
    explanation:
      'Mutations come from copying errors and DNA damage, and *which* mutations occur has nothing to do with whether they would help — that is the sense in which they are random. It does not follow that evolution is all luck: selection then sorts those variants non-randomly. Most mutations are neutral or harmful, but a few happen to be helpful in a particular environment. Choosing the right answer because "it\'s all luck" is a false positive.',
  },
  {
    id: 'bio.q.replica-plating',
    conceptId: 'bio.mutation',
    alsoTests: ['bio.resistance'],
    representation: 'visual',
    stem: 'In 1952, Joshua and Esther Lederberg grew bacteria on a plate with **no antibiotic**. They pressed a velvet pad onto it and stamped the exact pattern of colonies onto a plate **with** antibiotic. Only three colonies grew there — in the same spots as three colonies on the original plate.\n\nWhen they tested those three original colonies, which had never touched the antibiotic, what did they find?',
    figureSvg: FIG_REPLICA_PLATING,
    answers: [
      { id: 'a', text: 'They were already resistant, even though they had never met the antibiotic.', correct: true },
      { id: 'b', text: 'They were slightly resistant, since resistance builds up slowly over time.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'They became resistant only after being placed on the antibiotic.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: 'They were resistant by luck, so a retest would likely come out different.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    reasons: [
      { id: 'a', text: 'Bacteria mutate after they sense the drug they need to resist.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Bacteria slowly get used to a drug, the way people build up a tolerance.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'Resistance arose by chance before any exposure; the drug only revealed it.', correct: true },
      { id: 'd', text: "It's random which bacteria survive, so the matching spots are a coincidence.", correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'The circled colonies on the original plate were already resistant. They had never touched the drug, so the drug could not have caused their mutations: resistance arose at random while the bacteria were multiplying, and the antibiotic simply revealed (selected) the few cells that already had it. Replica plating, together with Luria and Delbrück’s 1943 fluctuation test, is the classic evidence that mutations are not produced on demand.',
  },
  {
    id: 'bio.q.uv-mutagen',
    conceptId: 'bio.mutation',
    representation: 'real-world',
    stem: 'Ultraviolet (UV) light damages DNA and **raises the mutation rate** in bacteria. A student shines UV light on a dish of bacteria, hoping to make them resistant to one particular antibiotic. What is the most likely result?',
    answers: [
      { id: 'a', text: 'UV mutates genes at random; only a rare cell happens to gain resistance.', correct: true },
      { id: 'b', text: 'UV causes exactly the resistance mutations needed, so most cells become resistant.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'c', text: 'Nobody can say what will happen, because evolution is random.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'UV light simply kills the bacteria, so no new mutations appear.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'Mutations are produced to match whatever challenge a cell is facing.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Mutagens raise how often mutations happen, not which genes they hit.', correct: true },
      { id: 'c', text: 'Most mutations are helpful, so more mutations make a stronger population.', correct: false },
      { id: 'd', text: 'Evolution is down to luck, so what UV does to a population is unpredictable.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'A mutagen like UV changes *how often* mutations happen, but not *which* genes are hit or whether the change helps — that is what biologists mean when they say mutations are random with respect to need. Most UV-induced mutations are neutral or harmful; only a rare cell might, by chance, gain resistance. Even bacterial stress responses that speed up mutation work this way: more mutations, not targeted ones.',
  },
  {
    id: 'bio.q.fluctuation-test',
    conceptId: 'bio.mutation',
    alsoTests: ['bio.resistance'],
    representation: 'visual',
    stem: 'Luria and Delbrück (1943) grew 10 separate cultures of bacteria, each started from a small number of cells. They spread each culture on a plate covered with a virus that kills bacteria, then counted the resistant colonies that grew. The graph shows a pattern like the one they found.\n\nWhat does this pattern show?',
    figureSvg: FIG_FLUCTUATION,
    answers: [
      { id: 'a', text: 'The virus caused resistance mutations in the cells it touched.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Resistance mutations arose by chance while the cultures grew, before the virus.', correct: true },
      { id: 'c', text: 'Resistance is a matter of luck, so selection plays no part in it.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'The bacteria gradually got used to the virus on each plate.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    reasons: [
      { id: 'a', text: 'Plates had very different counts, which shows that survival is down to chance.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'Bacteria that touch a virus mutate to defend themselves against it.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'c', text: 'If the virus caused it, plate counts would be similar; a jackpot means an early mutation.', correct: true },
      { id: 'd', text: 'Some cultures simply had more time to adjust to the virus than others.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    explanation:
      'If the virus *caused* resistance, every culture would meet it at the same moment and show similar, small counts. Instead, most plates had few or none and one had a "jackpot" — the signature of a mutation that happened by chance early in growth and was copied into many descendants before the virus ever arrived. The virus then selected those resistant cells; it did not create them.',
  },

  /* -------------------------------------------------- overproduction */
  {
    id: 'bio.q.frog-eggs',
    conceptId: 'bio.overproduction',
    alsoTests: ['bio.fitness'],
    representation: 'numeric',
    stem: 'A female frog lays about **2,000 eggs** each spring for two springs, then dies. Year after year, the number of frogs in her pond stays about the same.\n\nOn average, about how many of her 4,000 eggs survive to become adults that breed?',
    answers: [
      { id: 'a', text: 'About 2', correct: true },
      { id: 'b', text: 'About 200', correct: false },
      { id: 'c', text: 'About 1,000', correct: false },
      { id: 'd', text: 'About 2,000', correct: false },
    ],
    reasonPrompt: 'Which reasoning did you use?',
    reasons: [
      { id: 'a', text: 'Only the strongest tadpoles survive, and very few tadpoles are truly strong.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Frogs lay the number of eggs their species needs, as nature intends.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'In a stable population, each pair leaves about two offspring that breed.', correct: true },
      { id: 'd', text: 'About half the eggs are female, so roughly half of them make it.', correct: false },
    ],
    explanation:
      'If the population stays the same size, each pair of frogs must, on average, leave about two offspring that survive to breed — roughly 2 of her 4,000 eggs, so more than 99.9% die before reproducing. That is overproduction. Which few make it is not just about strength: camouflage, timing, disease resistance and plain luck all play a part.',
  },
  {
    id: 'bio.q.darwin-elephants',
    conceptId: 'bio.overproduction',
    alsoTests: ['bio.selection'],
    representation: 'real-world',
    stem: 'Darwin calculated that elephants — among the slowest-breeding animals — would grow from a single pair to about **19 million** elephants in roughly 750 years, if every calf survived and bred. Why doesn’t this happen?',
    answers: [
      { id: 'a', text: 'Elephants stop breeding once their species has enough members.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'The biggest, strongest elephants win, and nature lets the weaker ones die off.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'c', text: "It's random which elephants live, so the numbers rise and fall by luck.", correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'Food, space, disease and predators limit how many calves survive to breed.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Nature gives each species the number of young it needs.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'In the struggle for life, the strongest win and the weaker ones die.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'c', text: 'Survival is a lottery, so nothing about an individual affects its chances.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'Populations can outgrow their resources, so most offspring never breed.', correct: true },
    ],
    explanation:
      'Every population can produce far more offspring than its environment can support — Darwin took this idea from Malthus. Limited food, water and space, plus disease and (for calves) predators, mean most offspring die before breeding, and that sets up the competition selection acts on. Who survives depends on many traits, not only size or strength, and not only luck.',
  },

  /* --------------------------------------------------------- fitness */
  {
    id: 'bio.q.deer-fitness',
    conceptId: 'bio.fitness',
    representation: 'visual',
    stem: 'A biologist followed four male deer in the same forest for their whole lives (table).\n\nWhich deer had the highest **biological fitness**?',
    figureSvg: FIG_DEER_TABLE,
    answers: [
      { id: 'a', text: 'Deer A, who won the most fights', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Deer B, who left the most adult offspring', correct: true },
      { id: 'c', text: 'Deer C, who lived the longest life', correct: false },
      { id: 'd', text: 'Deer D, the heaviest and most muscular deer', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
    ],
    reasons: [
      { id: 'a', text: "The strongest animal is the fittest — 'survival of the fittest' means the strong win.", correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Living the longest shows that an animal is the best adapted.', correct: false },
      { id: 'c', text: "It's luck which deer leaves offspring, so fitness can't really be measured.", correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'Fitness counts offspring that survive to reproduce, not strength or lifespan.', correct: true },
    ],
    explanation:
      'Biological fitness is reproductive success: how many offspring an individual leaves that survive to reproduce, compared with others in the same population. Deer B won fewer fights and was lighter, but left 8 adult offspring — far more than the rest — so B is the fittest. Strength, size and a long life only raise fitness when they translate into surviving offspring.',
  },
  {
    id: 'bio.q.elephant-seals',
    conceptId: 'bio.fitness',
    alsoTests: ['bio.selection'],
    representation: 'real-world',
    stem: 'On a breeding beach, a huge male elephant seal fights off rivals and mates with dozens of females. A smaller male mates with only one or two. Which male most likely has higher biological fitness this season?',
    answers: [
      { id: 'a', text: 'The huge male, who mates with dozens of females.', correct: true },
      { id: 'b', text: 'The smaller male, who wastes less energy fighting.', correct: false },
      { id: 'c', text: 'Both are equal, since they belong to the same species.', correct: false },
      { id: 'd', text: 'Neither; fitness depends on how long each one lives.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'He is the strongest one there, and the strongest animal is the fittest.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'He needed to be big to win, so his body grew bigger than the others.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Mating with dozens means many more surviving pups — that is what fitness counts.', correct: true },
      { id: 'd', text: 'He got stronger by fighting, so his pups will be born strong too.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
    ],
    explanation:
      'Fitness is measured in surviving offspring. Here the big male scores high *because* winning fights lets him father many more pups — strength counts only through reproduction. That is the right answer for the right reason; "the strongest animal is the fittest" reaches the same answer by a rule that fails elsewhere (where big, conspicuous animals are hunted first, being big could lower fitness).',
  },
  {
    id: 'bio.q.mule-fitness',
    conceptId: 'bio.fitness',
    representation: 'verbal',
    stem: 'A mule is strong, healthy and can live for 30 years or more, but mules are almost always **sterile** (they cannot have offspring). In biological terms, what is a typical mule’s fitness?',
    answers: [
      { id: 'a', text: 'Very high, because it is strong and lives a long time.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Medium: a strong body, but no offspring.', correct: false },
      { id: 'c', text: 'Essentially zero, because it leaves no offspring.', correct: true },
      { id: 'd', text: 'Impossible to say without measuring its strength.', correct: false },
    ],
    reasons: [
      { id: 'a', text: "'Fit' means strong and healthy, and mules are both of those things for years.", correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Surviving for a long time is what fitness really means.', correct: false },
      { id: 'c', text: "Fitness is counted in offspring; strength and long life don't add to it.", correct: true },
    ],
    explanation:
      'Fitness is reproductive success. A mule may be strong and long-lived, but with no offspring it passes on no genes, so its biological fitness is essentially zero. In everyday English "fit" means strong and healthy; in biology it means leaving offspring that survive.',
  },

  /* ------------------------------------------------------- selection */
  {
    id: 'bio.q.giraffe-necks',
    conceptId: 'bio.selection',
    alsoTests: ['bio.inheritance'],
    representation: 'real-world',
    stem: "Today's giraffes have very long necks. Their ancestors, millions of years ago, had much shorter necks. Which explanation best fits how long necks evolved?",
    answers: [
      { id: 'a', text: 'Giraffes stretched up to reach leaves, and their calves inherited the stretched necks.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: 'Giraffes needed to reach high leaves, so their bodies began growing longer necks.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Giraffes born with longer necks tended to leave more calves, over many generations.', correct: true },
      { id: 'd', text: "Each giraffe's neck grew a bit longer during its life as it kept reaching upward.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    reasons: [
      { id: 'a', text: 'Living things develop the features they need to survive.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'Inherited differences affected how many offspring each giraffe left.', correct: true },
      { id: 'c', text: 'Stretching changes the body, and those changes are passed to the young.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'Individual animals slowly adjust their bodies to fit their environment.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    explanation:
      'Ancestral giraffes varied in neck length because of inherited differences. Those born with longer necks tended to survive and reproduce more — perhaps by reaching food others could not, or because males with longer necks won more neck-fights for mates (biologists still debate the balance). Over many generations the average neck grew longer. Stretching during life changes only the body, not the genes passed on.',
  },
  {
    id: 'bio.q.peppered-moths',
    conceptId: 'bio.selection',
    alsoTests: ['bio.population-change'],
    representation: 'real-world',
    stem: 'Before the Industrial Revolution, almost all peppered moths near Manchester, England, were pale. By 1895, about 98% were dark — after soot had blackened the trees where the moths rest by day. Which explanation is best?',
    answers: [
      { id: 'a', text: 'The moths turned dark because they needed to hide on the sooty bark.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: "Soot settled on the moths' wings, and their offspring inherited the dark colour.", correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'c', text: 'Each moth darkened gradually as soot built up on the trees around it.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'A few moths were dark; birds ate more pale ones, so dark moths bred more.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Living things change to get what they need to survive.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'Inherited differences in survival change a population over generations.', correct: true },
      { id: 'c', text: 'Marks an animal picks up during its life are passed on to its offspring.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'Which moths the birds happen to catch is luck, so the shift was chance.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'The dark (*carbonaria*) form comes from a chance mutation in a single gene (DNA evidence dates it to around 1819); soot did not cause it, and dark moths were rare at first. On soot-blackened bark, pale moths were easier for birds to spot, so dark moths survived and reproduced more, and their share climbed over generations. When clean-air laws reduced soot, the trend reversed — and a six-year predation experiment (Cook et al. 2012) confirmed that birds eat the more conspicuous form more often.',
  },
  {
    id: 'bio.q.hurricane-lizards',
    conceptId: 'bio.selection',
    alsoTests: ['bio.traits'],
    representation: 'real-world',
    stem: 'In 2017, two hurricanes struck small islands in the Turks and Caicos where scientists had just measured anole lizards. When they returned after the storms, the surviving lizards had, on average, **larger toe pads** (which grip branches) than the lizards measured before. What best explains this?',
    answers: [
      { id: 'a', text: 'Lizards that already had larger toe pads were less likely to be blown away.', correct: true },
      { id: 'b', text: "Clinging hard during the storm made each lizard's toe pads grow larger.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'The lizards developed bigger toe pads because they needed to hold on.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'It was luck: the storm killed lizards at random, and the difference is chance.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    reasons: [
      { id: 'a', text: 'Living things grow the features they need when danger comes.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'Gripping hard for hours made toe pads grow, like muscles with exercise.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: "A storm is chaos, so which lizards survive doesn't depend on their traits.", correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'd', text: 'The storm removed individuals non-randomly, based on a trait they already had.', correct: true },
    ],
    explanation:
      'Donihue and colleagues (2018) had measured the lizards just before Hurricanes Irma and Maria. Survivors had larger toe pads (and longer front legs): the storm acted as a selective event, removing lizards non-randomly according to traits they already had. Toe pads cannot grow in a few hours of clinging — and a follow-up study found that lizards hatched after the storms had toe pads as large as the survivors’, a sign that the shift was inherited.',
  },
  {
    id: 'bio.q.beetle-math',
    conceptId: 'bio.selection',
    alsoTests: ['bio.population-change'],
    representation: 'numeric',
    stem: 'A beetle population on brown bark has **50 green** and **50 brown** beetles. This season, birds eat **40%** of the green beetles but only **10%** of the brown ones, because brown is harder to spot. Colour is inherited.\n\nAfter the birds feed, about what percentage of the surviving beetles are brown?',
    answers: [
      { id: 'a', text: '50%', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: '55%', correct: false },
      { id: 'c', text: '60%', correct: true },
      { id: 'd', text: '90%', correct: false },
    ],
    reasonPrompt: 'Which reasoning did you use?',
    reasons: [
      { id: 'a', text: 'Brown beetles are eaten less, so they make up a bigger share of the survivors.', correct: true },
      { id: 'b', text: 'Which beetles get eaten is down to luck, so the colour mix stays about the same.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'c', text: 'Green beetles that survive slowly turn brown to blend in with the bark.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'The beetles need to be brown, so the population starts making more brown ones.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'Green survivors: 50 − 20 = 30. Brown survivors: 50 − 5 = 45. Brown share = 45 ÷ 75 = **60%**. Selection is non-random: a trait that changes the odds of being eaten changes who is left to breed, so the next generation starts out browner. No beetle changes colour — the *mix* changes.',
  },

  /* ---------------------------------------------- population change */
  {
    id: 'bio.q.pocket-mice',
    conceptId: 'bio.population-change',
    representation: 'real-world',
    stem: 'Rock pocket mice in the Arizona desert are mostly sandy-coloured, but on dark lava flows most of them have dark fur. Owls hunt mice in both places. What has actually **evolved** in the lava-flow population?',
    answers: [
      { id: 'a', text: 'Each mouse: its fur darkened while it lived on the black rock.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'b', text: 'The population: a larger share of mice are born dark.', correct: true },
      { id: 'c', text: 'The pups: they are born dark because their parents lived on lava.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'Their DNA: the dark rock caused new dark-fur mutations in each mouse.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
    ],
    reasons: [
      { id: 'a', text: 'Animals slowly adjust their bodies so they blend in with their surroundings.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'b', text: 'Each mouse keeps its colour; dark mice left more pups, shifting the mix.', correct: true },
      { id: 'c', text: 'Changes that parents pick up during life are passed on to their young.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'The mice needed to hide from owls, so dark fur appeared.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'Fur colour in rock pocket mice is set by genes (one lava population carries mutations in the *Mc1r* gene, for example). A mouse does not change its fur to match the rock; instead, dark mice on dark rock were caught less often by owls and left more pups, so over generations the proportion of dark mice rose. Evolution is that change in the population’s mix.',
  },
  {
    id: 'bio.q.mice-generations',
    conceptId: 'bio.population-change',
    alsoTests: ['bio.selection'],
    representation: 'visual',
    stem: 'The graph shows the percentage of dark-furred mice in a population living on dark lava rock, across 40 generations. Which statement best describes what changed between generation 1 and generation 40?',
    figureSvg: FIG_MICE_GENERATIONS,
    answers: [
      { id: 'a', text: 'Most individual mice gradually darkened as they grew older.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'b', text: 'Mice produced more dark pups as their need to hide grew.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'The rock caused more dark-fur mutations in each generation.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: 'The proportion of mice born with dark fur increased.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Each mouse keeps the colour it was born with; dark ones left more pups.', correct: true },
      { id: 'b', text: "A mouse's fur slowly changes to match the ground it lives on.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: "Mutations happen more often when they're needed, like when mice need to hide.", correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: 'Over 40 generations, chance alone would turn almost any group dark.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'Each bar is a different generation of mice. No mouse changes colour during its life; the share of dark mice rises because, on dark rock, dark mice are caught by predators less often and leave more offspring. Chance alone does not produce a steady climb in the same direction generation after generation — that consistent push is selection.',
  },
  {
    id: 'bio.q.insecticide',
    conceptId: 'bio.population-change',
    alsoTests: ['bio.resistance'],
    representation: 'real-world',
    stem: 'A farmer sprays the same insecticide on her fields every year. At first it kills almost all the beetles; ten years later, it kills only a few. Which statement is correct?',
    answers: [
      { id: 'a', text: 'The beetle population has become more resistant to the spray.', correct: true },
      { id: 'b', text: 'Each beetle grew a little more resistant each time it got sprayed.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'The insecticide itself has slowly lost its strength over ten years.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'The spray made the beetles mutate so they could survive it.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Survivors built up a tolerance and then passed it on to their young.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'c', text: 'Beetles with resistance genes survived each spraying and left more offspring.', correct: true },
      { id: 'd', text: 'The beetles needed to resist the poison, so they evolved resistance.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'The population did become more resistant — but not because the spray caused mutations or because survivors "toughened up". A few beetles already carried resistance genes; each spraying killed the others, so resistant beetles left most of the offspring, and over many generations resistance became common. This is the classic right-answer, wrong-reason trap: "they mutated in response to the spray" gets the outcome right and the cause wrong.',
  },

  /* ------------------------------------------------------- deep time */
  {
    id: 'bio.q.compounding-edge',
    conceptId: 'bio.deep-time',
    alsoTests: ['bio.selection'],
    representation: 'numeric',
    stem: 'In a large population, a gene variant is carried by **1%** of individuals. Carriers leave, on average, **101** surviving offspring for every **100** left by non-carriers — a 1% advantage. The graph shows what a simple model predicts.\n\nWhich conclusion does the model support?',
    figureSvg: FIG_COMPOUNDING,
    answers: [
      { id: 'a', text: 'A 1% edge is far too small to matter; luck alone decides which variants spread.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'The variant spreads once the animals start to really need it to survive.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Repeated every generation, a tiny edge spreads it to almost all within 1,000 generations.', correct: true },
      { id: 'd', text: "It spreads because each carrier's advantage keeps growing larger during its life.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    reasons: [
      { id: 'a', text: 'A small, steady edge compounds over generations, like interest in a bank.', correct: true },
      { id: 'b', text: 'Survival is mostly luck, so a 1% difference gets lost in the noise.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'c', text: 'Once a population needs a trait, more individuals begin to produce that trait.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'The graph shows the variant doubling each generation.', correct: false },
    ],
    explanation:
      "Each generation, carriers out-reproduce non-carriers by just 1%, but the advantage compounds: the model goes from 1% to about 50% in roughly 460 generations and past 99% in about 920. For mice, with several generations a year, that is a few centuries — an instant in geological time. Chance still matters (a brand-new single copy is easily lost by luck), but once a variant is in many individuals, a consistent edge wins out.",
  },
  {
    id: 'bio.q.eye-steps',
    conceptId: 'bio.deep-time',
    alsoTests: ['bio.selection'],
    representation: 'verbal',
    stem: 'The camera-like eye of a fish has many parts that work together. Which explanation best fits how such an eye could evolve?',
    answers: [
      { id: 'a', text: 'In one huge, lucky mutation that built the whole working eye all at once.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'Because the animals needed to see, so their bodies started building eyes.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: "It couldn't have evolved, because a part-finished eye would be useless.", correct: false },
      { id: 'd', text: 'Through many small changes, each one kept because it helped, over vast time.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Given enough time, random chance alone can put together any structure.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'Selection keeps each small improvement, so later changes build on it.', correct: true },
      { id: 'c', text: 'Organisms grow the organs they need for their way of life.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Complex parts can only work if they all appear at the same moment.', correct: false },
    ],
    explanation:
      'A light-sensitive patch is already useful; a cupped patch tells direction; a narrower opening sharpens the image; a lens sharpens it more. Selection keeps each small improvement, so changes accumulate instead of being re-rolled from scratch — Nilsson and Pelger (1994) estimated only a few hundred thousand generations for a patch to become a camera eye. "Chance alone, given time" pairs the right timescale with the wrong mechanism: without non-random selection, the parts would never add up.',
  },

  /* ------------------------------------------------------ speciation */
  {
    id: 'bio.q.canyon-squirrels',
    conceptId: 'bio.speciation',
    alsoTests: ['bio.population-change'],
    representation: 'real-world',
    stem: 'Long ago, a deep canyon split one squirrel population into a north-rim group and a south-rim group that can no longer meet. Over thousands of years, the two groups have become noticeably different. What is the best explanation?',
    answers: [
      { id: 'a', text: 'Cut off from each other, the groups got different mutations and pressures.', correct: true },
      { id: 'b', text: 'Each squirrel changed its own body to suit its rim, and then passed that on.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'c', text: 'One of the two groups is climbing up toward being a more advanced squirrel.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'd', text: 'Each group grew the new features it needed for life on its own rim.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    reasons: [
      { id: 'a', text: 'Evolution moves species up toward more complex, higher forms.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'With no interbreeding, each group builds up its own changes.', correct: true },
      { id: 'c', text: 'Changes an animal makes to fit its home are inherited by its young.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'Animals adapt by developing the features their surroundings demand.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'When populations are separated, gene flow between them stops. Each side then accumulates its own random mutations, its own selection (different plants, predators, climate) and its own chance events, so differences build up. Given enough time, the two may no longer be able to interbreed — new species. Neither side is "more advanced"; each is adapting to its own conditions.',
  },
  {
    id: 'bio.q.island-lizards',
    conceptId: 'bio.speciation',
    alsoTests: ['bio.common-ancestry'],
    representation: 'verbal',
    stem: 'A small group of lizards drifts on a log to a distant island. Over a very long time, the island group becomes a new species. What happens to the original mainland species?',
    answers: [
      { id: 'a', text: 'It must die out, because the newer species always replaces the older one.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'It stays the same from then on, because it already fits its home perfectly.', correct: false },
      { id: 'c', text: 'It can carry on and keep evolving; the lineage has simply split.', correct: true },
      { id: 'd', text: 'It stops evolving, because it no longer needs to change.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    reasons: [
      { id: 'a', text: 'Newer species are more evolved, so they push out the older, lower ones.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'Species only change when their surroundings make them need something new.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Each lizard on the island changed during its life until it became a new species.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'Speciation is a split: one population branches off while the other continues.', correct: true },
    ],
    explanation:
      'Speciation splits a lineage into branches. The mainland population keeps living and evolving under its own conditions while the island population diverges. Neither is "higher" — both are present-day tips of the same branching tree, which is why a parent species and its daughter species can be alive at the same time.',
  },

  /* ------------------------------------------------ common ancestry */
  {
    id: 'bio.q.human-chimp-tree',
    conceptId: 'bio.common-ancestry',
    representation: 'visual',
    stem: 'Use the evolutionary tree. Which statement about humans and chimpanzees is correct?',
    figureSvg: FIG_HOMINID_TREE,
    answers: [
      { id: 'a', text: 'Humans evolved from chimpanzees about 6–7 million years ago.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'They share an ancestor that was neither one.', correct: true },
      { id: 'c', text: 'Humans and chimpanzees are not really related; they just look alike.', correct: false },
      { id: 'd', text: "Chimpanzees stopped evolving, because they didn't need to change.", correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    reasons: [
      { id: 'a', text: "Humans sit at the end of the line, so they're the most evolved.", correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: "Chimps didn't need to change much, so they stopped evolving.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'The branch point is their shared ancestor, and both lines kept evolving.', correct: true },
      { id: 'd', text: 'Trees show which animals look the most alike, not who is related.', correct: false },
    ],
    explanation:
      'The marked branch point is the common ancestor of humans and chimpanzees. It lived about 6–7 million years ago and was neither a human nor a chimpanzee. Since that split, both lineages have evolved for exactly the same amount of time: chimps are our evolutionary cousins, not our ancestors, and no living species is "more evolved".',
  },
  {
    id: 'bio.q.tree-reading',
    conceptId: 'bio.common-ancestry',
    representation: 'visual',
    stem: 'Use the evolutionary tree. Which animal is the **bird** most closely related to?',
    figureSvg: FIG_VERTEBRATE_TREE,
    answers: [
      { id: 'a', text: 'The mouse', correct: false },
      { id: 'b', text: 'The frog', correct: false },
      { id: 'c', text: 'The lizard', correct: true },
      { id: 'd', text: 'The mouse and lizard equally', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'Bird and mouse sit right next to each other at the tips of the tree.', correct: false },
      { id: 'b', text: 'Bird and lizard share the most recent common ancestor.', correct: true },
      { id: 'c', text: 'The tree reads left to right, so each animal evolved from the one before it.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'd', text: 'Birds and mice are both warm-blooded, which makes them closest relatives.', correct: false },
    ],
    explanation:
      'Relatedness on a tree is read from the branch points, not from the order of names along the tips — branches can swivel like a mobile without changing anything. Bird and lizard meet at a more recent branch point than bird and mouse, so they share a more recent common ancestor. Reading the tips as a left-to-right sequence ("each evolved from the one before") is the ladder idea sneaking into tree diagrams.',
  },
  {
    id: 'bio.q.most-evolved',
    conceptId: 'bio.common-ancestry',
    representation: 'verbal',
    stem: 'Which of these living organisms is the **most evolved**: a human, a chimpanzee, a shark, or the bacterium *E. coli*?',
    answers: [
      { id: 'a', text: 'The human, because humans have the most complex brains.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'The shark, because it is a near-perfect ocean hunter.', correct: false },
      { id: 'c', text: 'E. coli, because bacteria were the first kind of life.', correct: false },
      { id: 'd', text: 'None of them; all have been evolving for equally long.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Every living species descends from the same ancestors, so each line is equally old.', correct: true },
      { id: 'b', text: 'Evolution leads toward complexity, so the most complex species is the most advanced.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'c', text: "Sharks and bacteria haven't needed to change, so they stopped evolving.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Evolution is random, so no species can ever be better adapted than another.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'All living species descend from the same ancestors, so every lineage has been evolving for the same immense span of time — about as long as life has existed. Each is adapted to its own way of life: complexity is not the goal of evolution, and simple bacteria are spectacularly successful. Bacteria did appear first in the history of life, but today’s *E. coli* is a modern organism, not an ancestor. Sharks and bacteria have kept evolving too; "more evolved" is not a meaningful ranking.',
  },

  /* ------------------------------------------------------ resistance */
  {
    id: 'bio.q.antibiotic-return',
    conceptId: 'bio.resistance',
    alsoTests: ['bio.population-change'],
    representation: 'real-world',
    stem: 'Sam takes an antibiotic for a bacterial infection. Weeks later the infection comes back, and now the same antibiotic barely works. Which statement is correct?',
    answers: [
      { id: 'a', text: 'The bacteria in the infection are now mostly resistant to the antibiotic.', correct: true },
      { id: 'b', text: "Sam's body has become resistant to the antibiotic, so now it stops working.", correct: false },
      { id: 'c', text: 'The antibiotic got weaker because Sam took it too many times.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'The antibiotic caused the bacteria to mutate into a resistant form.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Each bacterium slowly got used to the drug, like a person building up a tolerance.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'Human bodies learn to fight off medicines they take too often.', correct: false },
      { id: 'd', text: 'A few were already resistant; the drug killed the rest, and they multiplied.', correct: true },
    ],
    explanation:
      'It is the bacteria, not Sam’s body, that became resistant. Resistant variants arose by random mutation (or arrived by gene transfer from other bacteria) independently of the drug; the antibiotic killed the susceptible cells and the survivors multiplied. Picking the right answer because "the antibiotic made them mutate" is a false positive: the drug selects resistance, it does not create it.',
  },
  {
    id: 'bio.q.resistance-counts',
    conceptId: 'bio.resistance',
    alsoTests: ['bio.population-change'],
    representation: 'numeric',
    stem: "Lab tests on a patient's bacteria during antibiotic treatment:\n\n**Day 0:** about 1 in every 1,000 bacteria is resistant.\n**Day 6:** about 950 in every 1,000 bacteria are resistant — and there are far fewer bacteria overall.\n\nWhat best explains the change?",
    answers: [
      { id: 'a', text: 'The drug turned many of the non-resistant bacteria into resistant ones.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Each bacterium built up its resistance gradually over the days of treatment.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'The drug killed the non-resistant cells; the resistant few survived and divided.', correct: true },
      { id: 'd', text: 'Chance: different bacteria happened to die each day, so the numbers jumped.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    reasons: [
      { id: 'a', text: 'The drug removes susceptible cells, so the share of resistant ones rises.', correct: true },
      { id: 'b', text: 'Bacteria mutate when they are under attack, to protect themselves.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'c', text: 'Bacteria get used to a drug the same way people get used to coffee.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'Which bacteria die is a matter of luck, so the share could have gone either way.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'The resistant share jumped from 0.1% to 95% while the total population crashed — exactly what happens when a drug removes susceptible cells and spares resistant ones. If the drug were converting cells into resistant ones, the total would not need to crash. Selection changes the *mix*, which is why the resistant share rises even as overall numbers drop.',
  },
];

const TRANSFER_ITEMS: Item[] = [
  {
    id: 'bio.q.t-silent-crickets',
    conceptId: 'bio.selection',
    alsoTests: ['bio.mutation'],
    representation: 'real-world',
    transferOnly: true,
    stem: "On the Hawaiian island of Kauai, a parasitic fly finds male field crickets by homing in on their song. In fewer than 20 generations, more than 90% of the island's males had 'flatwing' wings that cannot make sound. What best explains this change?",
    answers: [
      { id: 'a', text: 'The crickets needed to hide from the fly, so their wings became silent.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'b', text: 'A chance flatwing mutation spread because silent males were attacked less.', correct: true },
      { id: 'c', text: 'Each male stopped singing, and its wings flattened from disuse during its life.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'The fly attacks triggered the flatwing mutation in the crickets they targeted.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
    ],
    reasons: [
      { id: 'a', text: "Silent males weren't found by flies, so they lived to father more young.", correct: true },
      { id: 'b', text: 'Animals develop the features they need when a new danger appears.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: "Body parts that aren't used shrink, and the change is passed to offspring.", correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: 'An attack causes the exact mutations an animal needs to defend itself.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
    ],
    explanation:
      'The flatwing mutation was not produced by the flies or by need; it arose by chance. Silent males were far less likely to be found and parasitized, so they survived to mate more often (by hanging around the few remaining singers), and the mutation spread from rare to common in under 20 generations (Zuk, Rotenberry & Tinghitella 2006). Selection can be fast when the pressure is strong.',
  },
  {
    id: 'bio.q.t-killifish',
    conceptId: 'bio.population-change',
    representation: 'real-world',
    transferOnly: true,
    stem: 'Atlantic killifish living in some of the most polluted harbours on the US East Coast now survive levels of toxic chemicals that kill killifish from clean water. Which statement best describes what happened?',
    answers: [
      { id: 'a', text: 'Each fish slowly toughened up as it spent its life in the dirty water.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'b', text: 'The fish needed to survive the pollution, so they developed tolerance.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'The pollution itself caused the exact mutations the fish needed.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: 'Over many generations, fish with inherited tolerance became the majority.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Each fish keeps its genes; tolerant fish survived and bred more.', correct: true },
      { id: 'b', text: 'Animals gradually adjust their bodies to the surroundings they live in.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'Toxins trigger mutations in exactly the genes that protect against them.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'd', text: "It's luck which fish live in dirty water, so tolerance appeared by chance.", correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'Killifish populations carry a lot of genetic variation. In polluted harbours, fish with variants that blunted the toxins’ effects survived and reproduced, so over a few dozen generations those variants became common (Reid et al. 2016). No individual fish rewrote its genes; the change happened in the population, across generations.',
  },
  {
    id: 'bio.q.t-cavefish',
    conceptId: 'bio.inheritance',
    alsoTests: ['bio.selection'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'Mexican cavefish live in pitch-dark caves and have tiny, non-working eyes, while river-living fish of the same species have normal eyes. Which explanation fits best?',
    answers: [
      { id: 'a', text: 'Unused eyes shrank in each fish, and the young were born with the smaller eyes.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: 'Fish born with smaller eyes did as well or better in the dark, and they spread.', correct: true },
      { id: 'c', text: 'The fish no longer needed eyes, so their bodies started to get rid of them.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: "Each fish's eyes shrank during its own life from living in total darkness.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    reasons: [
      { id: 'a', text: 'Body parts that go unused shrink, and that change is inherited.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'b', text: "Organisms lose the parts they don't need anymore.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'c', text: 'Eyes are costly, so inherited small-eye variants were favoured or not removed.', correct: true },
      { id: 'd', text: "Each animal's body adapts during its lifetime to the place it lives in.", correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
    ],
    explanation:
      'Disuse within a lifetime is not inherited. Eyes and the brain tissue that runs them are energetically expensive, so in total darkness fish carrying inherited variants for smaller eyes were favoured (or at least not weeded out), and over many generations reduced eyes became common. Biologists still study how much of this is selection versus the chance loss of genes no longer under selection — either way, it happened through inheritance across generations, not use and disuse.',
  },
  {
    id: 'bio.q.t-weedkiller',
    conceptId: 'bio.resistance',
    alsoTests: ['bio.mutation'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'Farmers sprayed the same weedkiller on their fields for years. Now some fields are overrun by weeds that the weedkiller no longer harms. Where did the resistance most likely come from?',
    answers: [
      { id: 'a', text: 'The weedkiller caused the weeds to mutate into new, resistant forms.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Each weed built up resistance a little more each time it was sprayed.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'c', text: 'The weeds needed to survive, so they began producing resistant seeds instead.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Rare resistant weeds already existed, and the spray cleared away the rest.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Spraying triggers exactly the mutations a plant needs to survive the chemical.', correct: false, misconceptionId: 'bio.mc.mutation-on-demand' },
      { id: 'b', text: 'Resistance mutations arise by chance; spraying kills plants without them.', correct: true },
      { id: 'c', text: 'Plants get used to a chemical the way people get used to spicy food.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'd', text: 'Which plants survive is luck, so resistance happened to show up by chance.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
    explanation:
      'Herbicide resistance follows the same logic as antibiotic resistance. Mutations (and extra gene copies) that happen to give resistance arise at random in huge weed populations whether or not anyone sprays. The weedkiller does not create them; it kills the susceptible plants, so the resistant ones and their seeds take over the field.',
  },
  {
    id: 'bio.q.t-sticklebacks',
    conceptId: 'bio.selection',
    alsoTests: ['bio.deep-time'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'Ocean-dwelling stickleback fish have heavy bony armour plates. In dozens of separate freshwater lakes, stickleback populations that came from the ocean independently evolved **much less armour**. What does the repeated outcome suggest?',
    answers: [
      { id: 'a', text: 'Pure coincidence: evolution is random, so it all happened by luck.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'b', text: 'Similar conditions in each lake favoured the same trait again and again.', correct: true },
      { id: 'c', text: 'The fish no longer needed armour, so each lake’s fish shed it.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'The fish stopped using their armour, so it shrank and that was passed on.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
    ],
    reasons: [
      { id: 'a', text: "Selection isn't random: similar lakes favour the same variants.", correct: true },
      { id: 'b', text: 'When something happens many times, it is chance repeating itself.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'c', text: 'Fish change their bodies to suit each new lake and pass the change on.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'd', text: "Animals stop growing the body parts that they don't need anymore.", correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'Chance alone would give different results in different lakes. Instead the same reduction in armour appeared again and again — usually from the same low-armour gene variant, already present at low frequency in ocean sticklebacks (Colosimo et al. 2005). Mutation supplies variation by chance, but selection in similar environments is consistent, so the outcome repeats.',
  },
  {
    id: 'bio.q.t-bighorn',
    conceptId: 'bio.fitness',
    alsoTests: ['bio.selection'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'On Ram Mountain in Canada, trophy hunters for decades shot the bighorn rams with the biggest horns, often before those rams had fathered many lambs. Over about 30 years, average horn size in the population **decreased**. In that population, which rams had the highest fitness?',
    answers: [
      { id: 'a', text: 'The big-horned rams, because they were the strongest.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'The rams that lived longest, since survival is what counts.', correct: false },
      { id: 'c', text: 'None of them; hunting makes the idea of fitness meaningless.', correct: false },
      { id: 'd', text: 'Rams with smaller horns, because they fathered more lambs.', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'The strongest animal is the fittest, whatever the situation.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'Fitness is reproductive success, which depends on the environment.', correct: true },
      { id: 'c', text: 'Rams that needed smaller horns to hide from the hunters grew them over time.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Big horns are passed on only if a ram uses them in fights.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
    ],
    explanation:
      'When hunters removed big-horned rams before they bred much, rams with smaller horns fathered more of the next generation — so in that environment they were the fitter ones, and average horn size fell (Coltman et al. 2003). Fitness is not strength; it is reproductive success, and it depends on what the environment (hunters included) does to different traits.',
  },
  {
    id: 'bio.q.t-moth-fitness',
    conceptId: 'bio.fitness',
    representation: 'numeric',
    transferOnly: true,
    stem: 'In a forest with soot-darkened trees, two female peppered moths are tracked:\n\n**Small dark moth:** weak flier, lays 300 eggs → 40 offspring survive to breed.\n**Large pale moth:** strong flier, lays 400 eggs → 5 offspring survive to breed.\n\nWhich moth has the higher biological fitness?',
    answers: [
      { id: 'a', text: 'The large pale moth, the stronger flier', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'b', text: 'The large pale moth, which laid more eggs', correct: false },
      { id: 'c', text: 'Both equally, since both of them lived to lay eggs', correct: false },
      { id: 'd', text: 'The small dark moth, with 40 breeding young', correct: true },
    ],
    reasons: [
      { id: 'a', text: 'Fitness counts offspring that live to breed, not eggs or strength.', correct: true },
      { id: 'b', text: 'The strongest, biggest animal is the one that is most fit.', correct: false, misconceptionId: 'bio.mc.fittest-strongest' },
      { id: 'c', text: 'Laying more eggs means having more fitness.', correct: false },
      { id: 'd', text: 'The dark moth needed fewer eggs because its colour already protected it.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
    explanation:
      'Fitness is measured in offspring that survive to reproduce: 40 versus 5, so the small dark moth is far fitter in this forest. Strength and egg count only matter if they turn into surviving, breeding offspring — and on dark bark, camouflage beats flying power.',
  },
  {
    id: 'bio.q.t-whale-hippo',
    conceptId: 'bio.common-ancestry',
    alsoTests: ['bio.speciation'],
    representation: 'real-world',
    transferOnly: true,
    stem: 'DNA and fossil evidence show that the closest living relatives of whales are hippos. Which statement is correct?',
    answers: [
      { id: 'a', text: 'Whales evolved from hippos that slowly moved into the sea.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'b', text: 'They share an ancestor that was neither of them.', correct: true },
      { id: 'c', text: "Hippos stopped evolving because they didn't need to change.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'They are not really related; both just happen to like water.', correct: false },
    ],
    reasons: [
      { id: 'a', text: 'Living species are cousins: their lineages split from a shared ancestor.', correct: true },
      { id: 'b', text: 'Simpler living species are earlier steps on the way to more advanced ones.', correct: false, misconceptionId: 'bio.mc.progress-ladder' },
      { id: 'c', text: "Hippos didn't need to swim, so they stopped evolving partway.", correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'd', text: 'Animals that look and live alike are the closest relatives.', correct: false },
    ],
    explanation:
      'Whales and hippos are cousins: their lineages split from a common ancestor — a land-living, hoofed mammal — more than 50 million years ago, and both have been evolving ever since. Neither modern hippos nor modern whales are an "earlier stage" of the other; each is the present-day tip of its own branch.',
  },
];

/* ------------------------------------------------------------------- domain */

export const biology: Domain = {
  id: 'biology',
  name: 'Evolution by Natural Selection',
  subject: 'Biology',
  tagline: "Giraffes didn't stretch their necks. So how did they get long ones?",
  whyItMatters:
    "Natural selection is biology's central idea and one of the most misunderstood in all of science: on the Conceptual Inventory of Natural Selection, students reach for \"they needed it\" and \"use it or lose it\" explanations before and after instruction (Anderson, Fisher & Norman 2002). Bishop and Anderson (1990) found that most college students explained evolution as need-driven change happening gradually in every member of a population, and Nehm and Reilly (2007) found most biology majors still held at least one major misconception after introductory biology. Many of these students choose the right answer for the wrong reason — exactly what a three-tier probe is built to catch.",
  gradeBand: 'Grades 7–12 · intro college',
  color: '#2a9d8f',
  emoji: '🧬',
  concepts: [
    {
      id: 'bio.traits',
      name: 'Traits & variation',
      summary:
        'Individuals in a population differ in their traits — colour, size, beak shape, resistance to a drug — and much of that variation is already there before the environment changes.',
      prerequisites: [],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'bio.inheritance',
      name: 'Inheritance of traits',
      summary:
        'Offspring inherit traits through genes (DNA) passed on in egg and sperm cells; changes to a body during life, like bigger muscles or a cut tail, are not passed on.',
      prerequisites: ['bio.traits'],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'bio.mutation',
      name: 'Mutation: random new variation',
      summary:
        'Mutations are changes in DNA from copying errors and damage; they are random with respect to need — mutagens can change how often they happen, but nothing aims them at the genes that would help.',
      prerequisites: ['bio.inheritance'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'bio.overproduction',
      name: 'Overproduction & limited resources',
      summary:
        'Populations produce far more offspring than the environment can support, so most individuals die before they get the chance to reproduce.',
      prerequisites: [],
      gradeBand: 'Grades 6–8',
    },
    {
      id: 'bio.fitness',
      name: 'Fitness: survival & reproduction',
      summary:
        'Biological fitness is reproductive success — how many surviving, breeding offspring an individual leaves compared with others in the same environment — not strength, speed or size.',
      prerequisites: ['bio.traits', 'bio.overproduction'],
      gradeBand: 'Grades 7–9',
    },
    {
      id: 'bio.selection',
      name: 'Natural selection',
      summary:
        'When an inherited trait affects survival and reproduction, individuals with the helpful version leave more offspring, so that version becomes more common: random variation, non-random selection.',
      prerequisites: ['bio.fitness', 'bio.inheritance', 'bio.mutation'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'bio.population-change',
      name: 'Populations evolve, not individuals',
      summary:
        'Evolution is a change in the proportions of inherited traits in a population across generations; each individual keeps the genes it was born with.',
      prerequisites: ['bio.selection'],
      gradeBand: 'Grades 8–10',
    },
    {
      id: 'bio.deep-time',
      name: 'Deep time & accumulation',
      summary:
        'Small but consistent differences in reproduction compound over many generations, and Earth’s vast timescale lets those small steps add up to large, complex changes.',
      prerequisites: ['bio.selection'],
      gradeBand: 'Grades 9–12',
    },
    {
      id: 'bio.speciation',
      name: 'Speciation',
      summary:
        'When populations are separated and stop interbreeding, they accumulate different changes until they become separate species — a lineage splits into branches.',
      prerequisites: ['bio.population-change', 'bio.deep-time'],
      gradeBand: 'Grades 9–12',
    },
    {
      id: 'bio.common-ancestry',
      name: 'Common ancestry & tree thinking',
      summary:
        'All living species are related through branching descent: living species are cousins that share ancestors (humans and chimpanzees about 6–7 million years ago), not steps on a ladder.',
      prerequisites: ['bio.speciation'],
      gradeBand: 'Grades 9–12',
    },
    {
      id: 'bio.resistance',
      name: 'Antibiotic & pesticide resistance',
      summary:
        'Resistance spreads because the drug or pesticide kills susceptible individuals and spares the few that, by chance, already carried resistance — the survivors multiply.',
      prerequisites: ['bio.selection', 'bio.mutation'],
      gradeBand: 'Grades 9–12',
    },
  ],
  misconceptions: [
    {
      id: 'bio.mc.need-driven',
      name: 'Organisms get traits because they need them',
      studentVoice: 'The moths turned dark because they needed camouflage.',
      explanation:
        'This idea makes a lot of sense: in everyday life, needs really do drive change — when we need a coat, we get one — and living things look beautifully designed for where they live. But a population has no way to produce a trait on request. The dark form arose by a chance mutation and was rare at first; the need for camouflage did not create it. Need matters only indirectly, because individuals that happen to have a useful trait leave more offspring.',
      conceptIds: ['bio.selection', 'bio.mutation'],
      prevalence: 0.6,
      sources: [
        { label: 'Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. Journal of Research in Science Teaching, 27(5), 415–427.', url: 'https://doi.org/10.1002/tea.3660270503' },
        { label: 'Kampourakis, K., & Zogza, V. (2008). Students’ intuitive explanations of the causes of homologies and adaptations. Science & Education, 17(1), 27–47.' },
        { label: 'Kelemen, D. (1999). Why are rocks pointy? Children’s preference for teleological explanations of the natural world. Developmental Psychology, 35(6), 1440–1452.' },
        { label: 'Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. Evolution: Education and Outreach, 2(2), 156–175.', url: 'https://doi.org/10.1007/s12052-009-0128-1' },
      ],
      labId: 'lab.bio.beetles',
      bridge:
        'Think of shaking a bucket of mixed pebbles over a sieve. The sieve never makes a pebble smaller — it only lets through the small ones that were already there. The environment works like that sieve: it cannot create a helpful trait on demand, it can only sort the variety that already exists, so the helpful variants pile up in the next generation.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'The helpful variation (like dark moths) was already present in the population before selection favoured it.',
          patterns: [
            '(already|before)( \\w+){0,6} (there|present|existed|exist|around|had|were|was|dark|some|a few)',
            '(some|a few|few|rare|several)( \\w+){0,3} (moths?|beetles?|animals?|individuals?|bacteria|organisms?|giraffes?|mice|ones)( \\w+){0,3} (already|were|was|happened|just|by chance)',
            'pre-?existing|existed before|was already there|were already there',
            '\\b(were|was|are|is) already (in|there|around|present|part of|among|living)\\b',
            '\\balready\\b.{0,30}\\b(population|mix|group)\\b',
          ],
        },
        {
          id: 'k2',
          statement: 'New variants come from random mutations that happen whether or not they would help; wanting or needing a trait cannot produce it.',
          patterns: [
            'mutations?( \\w+){0,6} (random|by chance|by accident|mistakes?|errors?)',
            'random( \\w+){0,3} (mutations?|changes?|variation|copying)',
            "(need\\w*|want\\w*)( \\w+){0,6} (can'?t|cannot|doesn'?t|does not|don'?t|do not|won'?t|didn'?t|did not) (make|cause|create|produce|give|change)",
            '(whether or not|even if|regardless)( \\w+){0,4} (help|need|useful)',
          ],
        },
        {
          id: 'k3',
          statement: 'Individuals that happen to have a helpful trait survive and reproduce more, so the trait becomes more common over generations.',
          patterns: [
            '(surviv\\w*|liv\\w*|eaten less|caught less)( \\w+){0,8} (reproduc\\w*|offspring|babies|young|kids|pass\\w*)',
            '(more|most) (offspring|babies|young|kids|children)',
            '(more|most) common( \\w+){0,8} (surviv\\w*|reproduc\\w*|offspring|babies|young|eaten less|caught less)|(surviv\\w*|reproduc\\w*|offspring|babies)( \\w+){0,8} (more|most) common',
            '(eaten|killed|caught|spotted)( \\w+){0,4} (less|fewer|more)',
          ],
        },
      ],
      flagPatterns: [
        "(?<!\\b(not|never|wasn'?t|isn'?t|didn'?t|don'?t|doesn'?t|wasnt|isnt|didnt|dont|doesnt)\\b( \\w+){0,4} )\\bbecause (?!(the |a )?(birds?|predators?|owls?|hawks?|hunters?|farmers?|people|humans?|scientists?|we|you|i|flies)\\b)(they|it|he|she|the \\w+|\\w+s) (really |all |just |so |both )?(needed|needs?|had to|wanted|wants?)\\b",
        '(?<!\\b(was|were|is|are|be|been|being|mutations?|variation|time|energy|food) )\\b(needed|needs?|had|have|has|wanted|wants?) to (adapt|evolve|change|become|turn|develop|grow|mutate)\\b',
        '\\b(evolved?|evolving|developed?|developing|grew|grow|growing|changed?|changing|adapted?|adapting|turned)\\b(?! out\\b)( (?!(able|managed|likely|better|less|more|were|was|happened)\\b)\\w+){0,4} ((in order )?to|so (that )?(they|it) (could|can|would|will)) (survive|fit in|blend in|hide|reach|camouflage|stay alive|escape)\\b|\\b(became|become|becomes|got|get|gets|turned) (\\w+ ){0,2}(dark\\w*|brown\\w*|black\\w*|white\\w*|green\\w*|pale\\w*|lighter|longer|bigger|resistant|silent|colou?red) (in order )?to (survive|fit in|blend in|hide|reach|camouflage|stay alive)\\b',
        '\\b(nature|the environment|evolution) (gave|gives|give|provided|provides|made|makes|forced|forces)( \\w+){0,3} (what (they|it) needs?|to (change|adapt|evolve))',
        '\\b(needed|needs?|had to|wanted|wants?)( \\w+){0,5},? so (they|it|their \\w+|its \\w+) (\\w+ )?(developed?|grew|grow|evolved?|changed?|started|began|turned|became|got (\\w+ )?(bigger|longer|darker|lighter|stronger|deeper|thicker|resistant|white|brown|black|silent))\\b',
        "\\b(don'?t|doesn'?t|didn'?t|no longer|haven'?t|hasn'?t) (need|needed)( \\w+){0,4},? so (they|it|their \\w+|its \\w+) (\\w+ ){0,2}(won'?t|don'?t|stopp?(ed)?|lose|lost|got rid|shrank|disappear\\w*)|\\b(lose|lost|loses|get rid of|got rid of|stop growing|stopped growing)( \\w+){0,3} (parts?|organs?|traits?|features?|things?|eyes|armou?r) (that |which )?(they|it) (don'?t|doesn'?t|no longer) need",
      ],
      sproutQuestions: [
        "If the moths needed to be dark so badly, why didn't they all just turn dark the year the soot showed up?",
        'Wait, then where did the very first dark moth come from, if not from needing to hide?',
        "Polar bears need white fur in the snow… so how did they get it, if needing it doesn't help?",
        'If needing something doesn’t make it happen, why do animals always seem to have exactly what they need?',
        'So who decides which moths survive and have babies — is it the birds?',
      ],
    },
    {
      id: 'bio.mc.individuals-evolve',
      name: 'Individuals evolve during their lives',
      studentVoice: 'Each beetle slowly changes colour to match the bark.',
      explanation:
        'This is a very natural way to picture change: people really do change over a lifetime — we grow, tan and build muscle — and some animals, like chameleons, can even change colour. But evolution is a different kind of change. A beetle keeps the shell colour its genes gave it for its whole life. What changes is the mix of beetles: brown ones leave more offspring than green ones, so each generation is browner on average.',
      conceptIds: ['bio.population-change'],
      prevalence: 0.5,
      sources: [
        { label: 'Shtulman, A. (2006). Qualitative differences between naïve and scientific theories of evolution. Cognitive Psychology, 52(2), 170–194.', url: 'https://doi.org/10.1016/j.cogpsych.2005.10.001' },
        { label: 'Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. Journal of Research in Science Teaching, 27(5), 415–427.', url: 'https://doi.org/10.1002/tea.3660270503' },
        { label: 'Brumby, M. N. (1984). Misconceptions about the concept of natural selection by medical biology students. Science Education, 68(4), 493–503.' },
      ],
      labId: 'lab.bio.beetles',
      bridge:
        'Picture a jar of red and green jelly beans. Every day a friend eats only the green ones, and every night each remaining bean gets copied. In a week the jar is almost all red — yet no single bean ever changed colour. Evolution is the jar changing, not the beans: individuals keep their traits for life, while the population’s mix shifts across generations.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'An individual keeps its inherited traits for its whole life; a beetle cannot change its genes or shell colour to match the bark.',
          patterns: [
            '(keeps?|kept|stays?|stuck with|born with|has the same)( \\w+){0,3} (colou?r|traits?|genes?|shell|fur|dna)',
            "(can'?t|cannot|could not|couldn'?t|do not|don'?t|doesn'?t|does not|did not|didn'?t|never|won'?t) (change|switch|alter|turn)( (its|their|the|his|her))?( own)? (colou?r|genes?|traits?|dna|shell|fur)",
            "(individuals?|each (beetle|moth|animal|mouse|one|bacterium)|one (beetle|moth|animal)|an? (beetle|moth|animal|individual)) (do not|don'?t|doesn'?t|does not|can'?t|cannot|never|won'?t) (evolve|change)",
            "(no|not a single|not one) (individual|beetle|moth|animal|mouse|bean|one)( \\w+){0,2} (changes?|changed|evolves?|evolved)",
          ],
        },
        {
          id: 'k2',
          statement: 'Evolution is a change in the proportion (mix) of traits in a population across generations.',
          patterns: [
            '(proportion|percent|percentage|fraction|ratio|mix|frequency|share|amount|number) of( \\w+){0,4} (population|beetles|moths|mice|group|individuals|brown|dark|green|ones)',
            'population( \\w+){0,4} (changes?|changed|shifts?|shifted|evolves?|evolved)',
            '(population|mix|proportion|share|percent\\w*|fraction|frequency|ratio)( \\w+){0,8} (over|across|after|between) (many |several |a few |the )?generations',
            '(more|most) of the (population|beetles|moths|group|babies|offspring|mice)',
            '\\b(over|across|after|between|with each|each|every) (many |several |a few |the |lots of )?generations?\\b.{0,40}\\b(population|more|most|fewer|mix|proportion|percent\\w*)\\b',
          ],
        },
        {
          id: 'k3',
          statement: 'The mix shifts because individuals with a helpful trait leave more offspring, so the next generation has more of them.',
          patterns: [
            '(more|most) (offspring|babies|young|kids|children|pups)',
            '(surviv\\w*|liv\\w*)( \\w+){0,8} (reproduc\\w*|offspring|babies|young|kids|children|pups|pass(ed|es)? (it|them|on|down))',
            'next generation',
          ],
        },
      ],
      flagPatterns: [
        "(?<!\\b(no|not|never) )\\b(each|every|individual|single|one) (beetle|moth|mouse|giraffe|animal|bacteri(um|a)|bird|insect|organism|individual|finch|lizard|bug|fish|rabbit|bear|snail|cricket|weed|plant|deer|seal|germ)(s|'s|s')?( (?!(not|never|cannot)\\b)\\w+){0,3} (changes?|changed|changing|turns?|turned|turning|evolves?|evolved|evolving|adapts?|adapted|adapting|darken(s|ed|ing)?|lighten(s|ed|ing)?|toughen(s|ed|ing)?( up)?|(becomes?|became|grows?|grew|growing|gets?|got|getting)( \\w+){0,2} (darker|browner|lighter|paler|longer|bigger|larger|stronger|tougher|more|less|resistant|immune|used|brown|dark|green|white|black))\\b(?! (from|out|up)\\b)",
        "(?<!\\b(not|no|never|cannot|dont|doesnt|didnt|isnt|don't|doesn't|didn't|can't)\\b( \\w+){0,3} )\\b(chang\\w*|turn(s|ed|ing)?|evolv\\w*|adapt\\w*|darken\\w*|lighten\\w*|toughen\\w*)( \\w+){0,4} (during|in|over|throughout|within) (its|their|his|her|a|one) (own |whole |entire )?(life|lifetime|lives|life ?span|life ?time)\\b",
        '\\b(beetles?|moths?|animals?|they|it|mice|lizards?|fish|snails?|insects?) (slowly |gradually )?(change[sd]?|turn(s|ed)?|adjust(s|ed)?) (their|its) (own )?(colou?r|skin|shell|fur|wings?|body|bodies) to (match|fit|blend|hide)',
        '\\b(bacteria|bacterium|bugs?|insects?|germs?|pests?|they|it|mosquito\\w*|weeds?|plants?|fish|beetles?|the \\w+) (\\w+ )?(got|get|gets|getting|grew|grow|become|became|becomes) (used to|accustomed to)\\b|\\b(built|build|builds|building) up (a |an |their |its )?(tolerance|immunity)\\b(?!( \\w+){0,3} (pass|inherit|hand))',
        '\\b(learn|learned|learnt|learns|learning) (how )?to (resist|survive|hide|blend|camouflage|change|fight)',
      ],
      sproutQuestions: [
        "But chameleons change colour all the time — why can't a beetle just do that too?",
        'If no beetle ever changes, then what exactly is changing when you say the beetles evolved?',
        "Wait — if the bark turned brown, wouldn't a green beetle at least get a little browner each year?",
        'How can a whole group change if not a single beetle in it changes?',
        'Then where do all the brown beetles in the next generation come from?',
      ],
    },
    {
      id: 'bio.mc.acquired-inherited',
      name: 'Traits gained in life are passed on',
      studentVoice: 'Giraffes stretched their necks, and their babies were born with longer necks.',
      explanation:
        'This idea has a long, respectable history — Lamarck built it into his 1809 theory of evolution, and even Darwin thought acquired traits might sometimes be passed on. It also fits everyday life: parents pass so much to their children, and practice and exercise really do change bodies. But changes to the body during life, like stretched muscles or a cut tail, do not change the DNA in eggs and sperm, so they are not inherited. When Weismann cut the tails off mice for five generations, all 901 pups were born with normal tails.',
      conceptIds: ['bio.inheritance', 'bio.selection'],
      prevalence: 0.45,
      sources: [
        { label: 'Weismann, A. (1889). Essays upon heredity and kindred biological problems (E. B. Poulton, S. Schönland & A. E. Shipley, Eds.), essay “The supposed transmission of mutilations”. Oxford: Clarendon Press.' },
        { label: 'Kampourakis, K., & Zogza, V. (2007). Students’ preconceptions about evolution: How accurate is the characterization as “Lamarckian” when considering the history of evolutionary thought? Science & Education, 16(3–5), 393–422.' },
        { label: 'Brumby, M. N. (1984). Misconceptions about the concept of natural selection by medical biology students. Science Education, 68(4), 493–503.' },
        { label: 'Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. Journal of Research in Science Teaching, 27(5), 415–427.', url: 'https://doi.org/10.1002/tea.3660270503' },
      ],
      labId: 'lab.bio.giraffes',
      bridge:
        'Think of a recipe card and a cake. If you take a bite out of the cake, the next cake baked from that card still comes out whole — the bite was never written onto the card. DNA in eggs and sperm is the recipe card and the body is the cake: stretching, exercise or a lost tail change the cake, not the card, so offspring are built from the unchanged recipe.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'Only traits written in the genes (DNA) of egg and sperm cells are passed to offspring.',
          patterns: [
            '(genes?|dna|genetic\\w*|chromosomes?)( \\w+){0,6} (pass\\w*|inherit\\w*|offspring|babies|children|kids|young|pups|calves)',
            '(pass\\w*|inherit\\w*|handed)( \\w+){0,6} (genes?|dna|genetic\\w*)',
            '\\b(eggs?|sperm|sex cells?|gametes?|reproductive cells?)\\b',
            'recipe',
          ],
        },
        {
          id: 'k2',
          statement: 'Changes to the body during life, like stretched necks, bigger muscles or cut tails, leave the genes unchanged, so they are never inherited.',
          patterns: [
            "(stretch\\w*|exercis\\w*|muscles?|cut|lost|scars?|tattoo\\w*|practi[cs]\\w*|work(ed|ing)? out|training|trained)( \\w+){0,8} (don'?t|doesn'?t|didn'?t|does not|do not|did not|won'?t|will not|can'?t|cannot|isn'?t|aren'?t|wasn'?t|never) (change|affect|alter|get passed|pass|go|reach|get inherited|count|touch)",
            "(not|n't|never) (be |get |gets |been )?(passed|inherited|handed)( (on|down))?",
            '(leaves?|left|keeps?|kept)( \\w+){0,2} (genes?|dna)( \\w+){0,2} (unchanged|the same|alone)',
            '(body|bodies|cake)( \\w+){0,4} (not|never)( \\w+){0,3} (genes?|dna|recipe|card)',
            "\\b(doesn't|does not|don't|do not|won't|can't|cannot|never|didn't) (change|affect|alter|touch|reach|go into)( \\w+){0,2} (genes?|dna|genetic\\w*)\\b",
          ],
        },
        {
          id: 'k3',
          statement: 'Long necks spread by selection: giraffes born with longer necks, because of inherited variation, survived and reproduced more.',
          patterns: [
            'born with (a |an )?(slightly )?(longer|long|shorter|bigger|thicker|darker|smaller)',
            '(some|a few|certain)( \\w+){0,3} (already )?(had|have|were born with) (longer|long|bigger|darker|shorter)',
            '(longer|long)[- ]neck\\w*( \\w+){0,8} (surviv\\w*|reproduc\\w*|offspring|babies|calves|more food|ate more|reach\\w*)',
          ],
        },
      ],
      flagPatterns: [
        "\\b(stretch\\w*|stre?t?ched|strech\\w*|exercis\\w*|work\\w* out|lift\\w*|built? (up )?(muscles?|strength)|practi[cs]\\w*|train\\w*|cut\\w*|chopp\\w*)\\b(?:(?!\\b(not|never|don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|wasn'?t|won'?t|can'?t|cannot|no longer|dont|doesnt|didnt|isnt|wasnt|cant|but|yet|still|however|although|though|normal|instead)\\b)[^.;!?]){0,80}?\\b((born|came out|ended up|end up) (with (a |an |even )?)?|(babies|babys|baby|offspring|kids|calves|young|children|pups|chicks)( (?!(not|never)\\b)\\w+){0,2} (had|have|got|get|inherited|inherit) (a |an |even )?)(longer|long|stretched|stronger|strong|bigger|muscular|more muscles?|shorter|short|no |without|thicker|tailless)",
        '(?<!\\b(genes?|dna|genetic|gene) (for |of )?)\\b(stretched( necks?)?|exercis\\w*|(trained|built[- ]up|big|bigger|strong|stronger) muscles|muscles (from|built|gained)|scars?|(the|their|her|his|your|my) muscles|cut (off )?(the |their |its )?tails?|lost tails?|tattoo\\w*|tans?|tann?ed skin|(built|build|builds|building)[- ]up (a |an |their |its )?(tolerance|immunity|resistance)|(tolerance|immunity)( \\w+){0,3} built up|hard work|learned skills?|injur\\w*)( \\w+){0,6},? (and )?(gets? |got |are |is |were |was |will be |would be |can be |could be )?((pass\\w*|g[ae]ve|hand\\w*)( \\w+){0,3} (on|down|to (their|the|her|his) \\w+)|inherit\\w*)',
        "(\\bnot|n'?t|\\bstop(ped|s)?|\\bnever|\\bno longer) us(e|ed|ing) (it|them|their \\w+|its \\w+|the \\w+)\\b(?:(?!\\b(not|never|don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|wasn'?t|won'?t|can'?t|cannot|no longer|dont|doesnt|didnt|isnt|wasnt|cant|but|because|so (the )?(ones|fish|animals|individuals|those))\\b)[^.;!?]){0,40}?\\b(los[et]|losing|shr[aiu]nk\\w*|shrinks?|disappear\\w*|went away|go away|goes away|wither\\w*|(got|get|gets|became|become|grew|grow) (smaller|weaker|tiny))|\\buse it or lose it\\b|\\b(unused|(aren'?t|isn'?t|not|never|n't) (being )?used)( \\w+){0,3},? (shrinks?|shrank|shrunk|gets? smaller|got smaller|disappears?|disappeared|goes away|go away|withers?|weakens?)",
        "\\b(babies|baby|offspring|kids|children|young|pups|calves|chicks|cubs) (would|will|were|are|get|got|gets|inherit\\w*)( \\w+){0,3} (the |their |her |his )?(parents'?|parent'?s|mom'?s|dad'?s|mother'?s|father'?s) (\\w+ )?(stretched|muscles|strength|scars?|injur\\w*|skills?|tan|tans|tattoos?|training|hard work)",
        '\\b(traits?|changes?|things?|features?|marks?|abilities|characteristics)( \\w+){0,3} (gain\\w*|acquir\\w*|pick(s|ed)? up|got|gets?|develop\\w*|learn\\w*|make|makes|made) (during|in|over|throughout) ((its|their|a|your|his|her|the) )?(own )?(life|lifetime|lives|life ?time)( \\w+){0,3},? (are |is |get |gets |will be |can be |were |was )?(passed|inherited|handed)',
      ],
      sproutQuestions: [
        "If a giraffe spends its whole life stretching, doesn't all that effort have to go somewhere?",
        'If I lifted weights every day, would my future kids be born with big muscles?',
        "Then why do kids look so much like their parents, if parents can't pass down what they worked for?",
        "Hmm, if stretching doesn't do it, where did the first long-necked giraffe come from?",
        'Weismann cut off mouse tails and the pups still had tails… but maybe he just didn’t wait enough generations?',
      ],
    },
    {
      id: 'bio.mc.mutation-on-demand',
      name: 'Mutations appear when they are needed',
      studentVoice: 'The bacteria mutated to become resistant because of the antibiotic.',
      explanation:
        'This is a sensible guess: the antibiotic arrives, resistant bacteria show up soon after, so it really looks as if the drug caused the change — and bacteria do react to stress in many ways. But resistance mutations arise at random as DNA is copied, whether or not the drug is ever present. The Lederbergs found resistant colonies on a plate that had never touched the drug. The antibiotic does not create resistance; it kills susceptible bacteria and leaves the rare resistant ones to multiply.',
      conceptIds: ['bio.mutation', 'bio.resistance'],
      prevalence: 0.55,
      sources: [
        { label: 'Luria, S. E., & Delbrück, M. (1943). Mutations of bacteria from virus sensitivity to virus resistance. Genetics, 28(6), 491–511.', url: 'https://doi.org/10.1093/genetics/28.6.491' },
        { label: 'Lederberg, J., & Lederberg, E. M. (1952). Replica plating and indirect selection of bacterial mutants. Journal of Bacteriology, 63(3), 399–406.', url: 'https://doi.org/10.1128/jb.63.3.399-406.1952' },
        { label: 'Brumby, M. N. (1984). Misconceptions about the concept of natural selection by medical biology students. Science Education, 68(4), 493–503.' },
        { label: 'Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. Evolution: Education and Outreach, 2(2), 156–175.', url: 'https://doi.org/10.1007/s12052-009-0128-1' },
      ],
      labId: 'lab.bio.antibiotic',
      bridge:
        'Imagine a huge box of keys cut long ago by a sloppy key-maker. When a new lock is installed, it does not cut a key to fit itself — it just turns out that one or two of the old keys happen to open it. A new antibiotic is the lock: the resistance “keys” were already cut by random copying mistakes, and the drug only reveals which bacteria happened to hold one.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'Resistance mutations happen randomly, and some bacteria already carried them before the antibiotic was ever used.',
          patterns: [
            '(already|before|pre-?existing|existed|were there)( \\w+){0,8} (resistan\\w*|immune|mutat\\w*|antibiotic|drug|medicine|spray)',
            '(resistan\\w*|mutat\\w*|mutants?)( \\w+){0,6} (already|before)',
            'mutations?( \\w+){0,6} (random|by chance|by accident|mistakes?|errors?)',
            'random( \\w+){0,3} (mutations?|copying|errors?|mistakes?)',
          ],
        },
        {
          id: 'k2',
          statement: 'The antibiotic only kills the non-resistant bacteria: it selects resistance that is already there rather than creating it.',
          patterns: [
            '(antibiotics?|drugs?|medicine|penicillin|spray|it)( \\w+){0,4} (kill\\w*|wipe\\w*|remov\\w*|got rid|destroy\\w*|eliminat\\w*)( \\w+){0,4} (non-?resistant|not resistant|weak\\w*|susceptible|sensitive|normal|others?|rest|most)',
            '(only|just) (the )?(resistant|immune)( (ones|bacteria|cells|few))?( \\w+){0,3} (surviv\\w*|left|remain\\w*|liv\\w*)',
            "(antibiotics?|drugs?|medicine|penicillin|spray)( \\w+){0,4} (doesn'?t|does not|didn'?t|did not|can'?t|cannot|don'?t|do not|won'?t) (cause|make|create|give|produce|trigger)",
            '\\bselect(s|ed|ing|ion)?\\b',
            "(antibiotics?|drugs?|medicine|penicillin|spray|it)( \\w+){0,4} (kill\\w*|wipe\\w*|remov\\w*|got rid|destroy\\w*|eliminat\\w*)( \\w+){0,4} (non[- ]?resistant|(not|aren't|are not|weren't|isn't) (already )?resistant|weak\\w*|susceptible|sensitive|normal|others?|rest|most)",
          ],
        },
        {
          id: 'k3',
          statement: 'The surviving resistant bacteria multiply, so the population becomes mostly resistant.',
          patterns: [
            '(surviv\\w*|resistant (ones|bacteria|cells|few))( \\w+){0,6} (multipl\\w*|reproduc\\w*|divid\\w*|grow|grew|cop(y|ies)|took over|take over|spread)',
            '(population|infection|colony|most of them)( \\w+){0,6} (mostly|more|all) resistant',
            '(population|infection|colony|most of them|all of them|whole thing|whole group|the rest)( \\w+){0,6} (mostly|more|all|ends? up|becomes?|became|turns?|turned|is|are|were) (mostly |all |completely |fully |now )?resistant',
            '\\b(survivors?|leftovers?|leftover ones|remaining ones|ones (that are )?left|resistant ones|resistant bacteria|those)\\b( \\w+){0,4} (keep |then )?(reproduc\\w*|multipl\\w*|divid\\w*|cop(y|ies)|breed\\w*|grow\\w*)',
            '\\b(all|most|almost all|nearly all|basically all) (of )?(them|the bacteria|the germs|bacteria)( \\w+){0,2} (are|is|become|end up|were)( \\w+)? resistant',
          ],
        },
      ],
      flagPatterns: [
        '(?<!\\b(already|randomly|random|had|has|have|carried|carry|carrying|with|happened to|that|which|some|few) )\\bmutat\\w*( (?!(needed|required|necessary|allow\\w*|enabl\\w*|help\\w*|let|lets|letting|making|that|which)\\b)\\w+){0,4} (to|in order to|so (that )?(they|it) (could|can|would)) (become|survive|resist|fight|beat|protect|adapt|defend|withstand|get resistant|get immune)\\b',
        '\\b(antibiotics?|drugs?|medicine|penicillin|pesticides?|insecticides?|weedkillers?|herbicides?|poison|spray(ing)?|virus(es)?|flies|fly|predators?|parasites?|attacks?|danger|soot|lava|darkness)( \\w+){0,3} (caus\\w*|made|make|makes|forc\\w*|trigger\\w*|creat\\w*|induc\\w*|produc\\w*)( \\w+){0,3} (to )?mutat\\w*|\\b(pollution|toxins?|chemicals?|uv|radiation|light|sunlight)( \\w+){0,3} (caus\\w*|made|make|makes|trigger\\w*|creat\\w*|gave|gives?|produc\\w*)( \\w+){0,2} (exactly |just )?(the |a )?(exact|right|needed|specific|helpful|useful|resistance|tolerance|protective) mutat\\w*',
        '\\bmutat\\w*( \\w+){0,5} (because of|becuase of|becasue of|bc of|cuz of|due to|in response to|as a response to|in reaction to|when (they were |it was )?exposed|after (being )?exposed|from (being exposed|the exposure|exposure))( to)? (the |a |being |all )?(antibiotics?|drugs?|medicine|penicillin|spray\\w*|poison|pesticides?|insecticides?|weedkillers?|herbicides?|virus\\w*|attacks?|flies|danger|threat|treatment|exposure|need)',
        '\\b(when|once|after|if|as soon as) (they|the bacteria|bacteria|germs|it|the bugs|insects|the insects|the weeds|the germs)( \\w+){0,3} (exposed|meet|met|encounter\\w*|face[sd]?|sense[sd]?|detect\\w*|feel|felt|attacked|sprayed|treated)( \\w+){0,4},? (they|it|the bacteria|the germs) (\\w+ )?(mutat\\w*|chang\\w* (their|its) (genes?|dna)|chang\\w*( \\w+){0,2} (to )?(become|be|get|turn|grow) (resistant|immune)|adapt\\w*|(become|became|get|got|turn|turned|grow|grew) (resistant|immune))|\\bmutat\\w* (when|once|after|as soon as|if) (they|it)( \\w+){0,2} (are |were |is |was |get |got )?(exposed|sense[sd]?|detect\\w*|meet|met|encounter\\w*|feel|felt|attacked|sprayed|treated|under attack|in danger)',
        '\\b(antibiotics?|drugs?|medicine|spray|virus|uv|light|pollution|environment|nature)( \\w+){0,2} (gave|gives|give) (them|the bacteria|it|the \\w+)( \\w+){0,2} (resistance|immunity|(a |the )?mutations?)',
      ],
      sproutQuestions: [
        'But the resistant bacteria showed up right after the medicine — how could that be a coincidence?',
        "If the mutation was already there, why didn't anyone notice resistant bacteria before the antibiotic?",
        'How could bacteria on a plate that never touched the drug already be resistant to it?',
        "So what does the antibiotic actually do, if it doesn't make the mutations?",
        "When the resistant few are all that's left, what happens to the infection over the next few days?",
      ],
    },
    {
      id: 'bio.mc.all-random',
      name: 'Evolution is just random chance',
      studentVoice: "Evolution is random — it's all luck which animals survive.",
      explanation:
        'There is real truth in this: mutations are random with respect to what an organism needs, and luck does decide the fate of many individuals — a falling tree does not check anyone’s genes. But natural selection itself is not random: in a given environment, individuals with helpful inherited traits survive and reproduce more often, generation after generation. That small, consistent tilt adds up, which is why separate populations in similar environments often evolve the same solutions.',
      conceptIds: ['bio.selection', 'bio.deep-time'],
      prevalence: 0.4,
      sources: [
        { label: 'Garvin-Doxas, K., & Klymkowsky, M. W. (2008). Understanding randomness and its impact on student learning: Lessons learned from building the Biology Concept Inventory (BCI). CBE—Life Sciences Education, 7(2), 227–233.', url: 'https://doi.org/10.1187/cbe.07-08-0063' },
        { label: 'Mead, L. S., & Scott, E. C. (2010). Problem concepts in evolution part II: Cause and chance. Evolution: Education and Outreach, 3(2), 261–264.', url: 'https://doi.org/10.1007/s12052-010-0231-3' },
        { label: 'Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. Evolution: Education and Outreach, 2(2), 156–175.', url: 'https://doi.org/10.1007/s12052-009-0128-1' },
      ],
      labId: 'lab.bio.chance-vs-selection',
      bridge:
        'Picture a die that is very slightly loaded, so a six comes up a little more often than it should. You can never predict a single roll — that part really is chance — but roll it thousands of times and the sixes reliably pile up. Selection is that small loading: each individual’s fate involves luck, but a helpful trait tilts the odds a little, and over many individuals and generations the outcome becomes predictable.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'Mutations arise by chance, but natural selection is not random.',
          patterns: [
            "selection( \\w+){0,3} (is )?(not|isn'?t|never|non-?) ?random",
            "(not|isn'?t|aren'?t|n'?t) (just |all |only |purely |completely |totally )?(random|luck|chance|about luck)",
            'non-?random',
            '(mutations?|variation)( \\w+){0,4} (random|chance)( \\w+){0,6} (but|while|whereas|however)',
          ],
        },
        {
          id: 'k2',
          statement: 'Individuals with helpful traits are more likely to survive and reproduce in a given environment, so the odds are tilted, not equal.',
          patterns: [
            '(more likely|better chances?|higher chances?|more chances?|better odds|the odds|an advantage|an edge|tilt\\w*)( \\w+){0,8} (surviv\\w*|reproduc\\w*|liv\\w*|offspring|babies|win)',
            '(helpful|useful|better|advantageous|beneficial|good|right) (traits?|variations?|features?|genes?|colou?rs?)( \\w+){0,6} (surviv\\w*|reproduc\\w*|more|offspring|babies)',
          ],
        },
        {
          id: 'k3',
          statement: 'Over many generations the small advantage adds up, so the outcome is predictable and repeats in similar environments.',
          patterns: [
            '(over|across|after) (many|lots of|several|hundreds of|thousands of|a lot of|millions of) (generations|years|individuals|spins)',
            '\\b(adds?|added|adding|builds?|built|piles?|stacks?) up\\b|\\b(accumulat\\w*|compound\\w*)',
            'predictab\\w*|same (direction|result|outcome|way|solutions?)|consistent\\w*|again and again|every time',
          ],
        },
      ],
      flagPatterns: [
        "\\b(evolution|natural selection|selection|survival|nature)( is| was|'s)( (?!(not|never|partly|partially|sometimes|also|somewhat|part|often|less|rarely|the|opposite|influenced|affected)\\b)\\w+){0,2} (completely |totally |just |all |purely |entirely |basically |only |mostly |pure )?(random|luck|chance|an accident|a coin ?flip|a gamble|a lottery)\\b",
        '\\b(all|just|only|pure|purely|mostly|totally|completely) (down to |about )?(luck|chance)( \\w+){0,3} (who|which|what|whether)( \\w+){0,3} (surviv\\w*|liv\\w*|die|dies|make it|makes it|wins?|gets? eaten)',
        "\\b(who|which|what) (\\w+ ){0,2}(surviv\\w*|lives?|dies?|makes? it|gets? eaten|gets? caught)( \\w+){0,3} (is|was|'s) (just |all |only |pure |purely |totally |completely |down to |a matter of |up to )*(luck|random|chance)\\b",
        '\\b(random|by chance|luck)( (?!(but|while|whereas|however|though|although|yet|so)\\b)\\w+){0,4} (which|who|what) (\\w+ ){0,2}(surviv\\w*|live|lives|die|dies|gets? eaten|reproduc\\w*|leaves? (more )?offspring|breeds?|has (more )?babies)',
        "\\b(nothing|no reason|doesn'?t matter|does not matter|don'?t matter)( \\w+){0,4} (which|what|who)( \\w+){0,3} (surviv\\w*|lives?|traits?|has|have)\\b|\\b(who|which|what) (\\w+ ){0,2}(surviv\\w*|lives?|dies?|gets? eaten) (doesn'?t|does not|has nothing to do with|isn'?t (about|affected by)|is not (about|affected by)) (depend on |to do with )?(their|its|the|any) (traits?|genes?|colou?rs?|features?|bodies|body)",
        '\\b(evolution|evolving)( is| was)? (just |only |all )?(happens?|happened|occurs?|works?) (by|through|from|on) (random )?(pure )?(chance|luck|accident)\\b',
      ],
      sproutQuestions: [
        "But mutations are random, right? So isn't everything after that random too?",
        'If a lucky beetle can survive just by luck, how can survival be anything but chance?',
        'If you ran the same bird-and-moth experiment twice, would you get totally different results each time?',
        'Hmm, if it’s all luck, how did so many different animals end up with such good eyes?',
        'So which part is chance, and which part isn’t?',
      ],
    },
    {
      id: 'bio.mc.fittest-strongest',
      name: "'Fittest' means strongest",
      studentVoice: 'Survival of the fittest means the strongest, fastest animals win.',
      explanation:
        'That reading makes sense: in everyday English "fit" means athletic and strong, and nature documentaries love showing the biggest stag or the fastest cheetah winning. But in biology, fitness means reproductive success — how many surviving offspring an individual leaves compared with others in the same environment. A small, well-camouflaged moth that leaves many offspring is fitter than a strong one eaten before it breeds. Even a long, healthy life counts for nothing if an animal never reproduces.',
      conceptIds: ['bio.fitness'],
      prevalence: 0.5,
      sources: [
        { label: 'Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. Evolution: Education and Outreach, 2(2), 156–175.', url: 'https://doi.org/10.1007/s12052-009-0128-1' },
        { label: 'Keeley, P., & Tugel, J. (2009). Uncovering Student Ideas in Science, Vol. 4: 25 New Formative Assessment Probes — probe “Is It ‘Fitter’?”. Arlington, VA: NSTA Press.' },
        { label: 'Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the Conceptual Inventory of Natural Selection. Journal of Research in Science Teaching, 39(10), 952–978.', url: 'https://doi.org/10.1002/tea.10053' },
      ],
      bridge:
        'Imagine a contest scored only by how many grandchildren you end up with. A champion weightlifter with no children scores zero; a quiet, ordinary person with a big family wins. Biological fitness is scored exactly like that contest: strength, speed or size count only if they lead to more surviving offspring, and in many environments camouflage, patience or breeding early win instead.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'Fitness means reproductive success: leaving more surviving offspring than others.',
          patterns: [
            '(fit|fitness|fittest|fitter)( \\w+){0,8} (offspring|babies|reproduc\\w*|kids|young|children|descendants|grandchildren|pups|lambs|fawns)',
            '(reproduc\\w*|offspring|babies|kids|young|descendants|grandchildren)( \\w+){0,6} (fit|fitness|fittest|fitter)',
            '(most|more|many) (surviving )?(offspring|babies|young|kids|descendants|grandchildren)',
            'reproductive success',
            '\\bmeans? (how (good|well|likely)|being (good|able)|whether)\\b[^.!?]{0,50}\\b(offspring|babies|reproduc\\w*|kids|young|cubs|pups|pass(es|ing)? on)',
            '\\bfit\\w*\\b[^.!?]{0,60}\\b(offspring|babies|reproduc\\w*|descendants|cubs|pups|pass(es|ing)? on (its|their) genes)\\b',
          ],
        },
        {
          id: 'k2',
          statement: 'Strength, speed or size only matter if they help an organism survive and reproduce; sometimes camouflage or being small wins.',
          patterns: [
            "(strong\\w*|fast\\w*|big\\w*|size|speed|strength)( \\w+){0,8} (only|doesn'?t|does not|don'?t|do not|not always|isn'?t|aren'?t|is not|are not|not)( \\w+){0,4} (matter|help|count|mean|always|necessarily|fit|win)",
            '(camouflag\\w*|hid(e|ing|den)|small\\w*|slow\\w*|weak\\w*)( \\w+){0,8} (fitter|fittest|more fit|win|wins|surviv\\w*|reproduc\\w*)',
            '(only|just) (matters?|counts?|helps?) if',
            "(strong\\w*|fast\\w*|big\\w*|tough\\w*|muscl\\w*)( \\w+){0,6} (never|doesn't|don't|can't|didn't) (reproduc\\w*|ha(s|ve) (any )?(babies|offspring|kids|young|cubs))\\b",
            '(camouflag\\w*|hid(e|ing|den)|small\\w*|slow\\w*|weak\\w*)( \\w+){0,8} (fitter|fittest|more fit|win|wins|helps?|better|beats?)\\b',
          ],
        },
        {
          id: 'k3',
          statement: 'Fitness depends on the environment: a trait that helps in one place may hurt in another.',
          patterns: [
            'depend\\w*( \\w+){0,3} (on )?(the |its |their )?(environment|habitat|situation|surroundings|place|where)',
            '(different|another|other|new|changing) (environment|habitat|place|surroundings|forest)',
            'in (that|this|its|their|the|a) (environment|habitat|surroundings)',
            '(environment|habitat|surroundings|conditions)( \\w+){0,2} chang\\w*',
            '\\babout (the |its |their |your )?(environment|habitat|surroundings)\\b',
            '\\b(fit\\w*|suit\\w*|match\\w*) (in )?where (it|they|you|an animal) lives?\\b',
          ],
        },
      ],
      flagPatterns: [
        '\\b(fittest|fitness|fit|fitter|more fit)( (?!(not|never)\\b)\\w+){0,3} (means?|meant|is|are|=|equals?)( (?!(not|never)\\b)\\w+){0,4} (the )?(strong(?!ly)\\w*|fast\\w*|big\\w*|tough\\w*|muscl\\w*|athlet\\w*|powerful|largest|larger|heaviest|in shape|healthy|healthiest|best fighters?)\\b',
        '\\b(strongest|fastest|biggest|toughest|largest|heaviest|most powerful|most muscular|healthiest)(,? (and )?\\w+)?( (animals?|ones?|individuals?|organisms?|creatures?|species|beasts?|deer|males?|lions?|seals?))? (always |usually |will |would |tend to )?(win|wins|won|beat|beats|are the fittest|is the fittest|are fittest|is fittest|survive|survives)\\b(?! (the |a |more |most |many |lots of |all |of )*(fights?|battles?|contests?|races?|mates?|matches|games?)\\b)|\\b(only|just) the (strong|fast|big|tough|strongest|fastest|biggest|toughest)( ones| animals)? (survive|win|live|make it)\\b',
        '\\b(fittest|fitness)( \\w+){0,4} (about|is about|comes down to|means being) (being )?(the )?(strong(?!ly)\\w*|fast\\w*|big\\w*|tough\\w*|fighting|physical\\w*)',
        '\\b(fit|fitness|fittest)( (?!(not|nothing|never|no)\\b)\\w+){0,5} (in shape|athletic|work\\w* out|exercis\\w*|gym|physically (strong|fit))\\b',
      ],
      sproutQuestions: [
        "A lion is way stronger than a mouse — so isn't the lion fitter?",
        "If a super-strong animal lived a really long time but never had babies, wouldn't it still be the fittest?",
        'How could a tiny, slow moth ever be fitter than a big, strong one?',
        "Wait, so what does 'fit' even mean in biology, if it's not being strong?",
        "Does the 'fittest' animal change if the environment changes?",
      ],
    },
    {
      id: 'bio.mc.progress-ladder',
      name: 'Evolution is a ladder to humans',
      studentVoice: 'Humans evolved from chimpanzees — we are the most evolved.',
      explanation:
        'The ladder picture is everywhere — in the famous “March of Progress” drawing of an ape straightening into a human, and in phrases like “higher” and “lower” animals — so it is easy to absorb. But evolution branches like a bush rather than climbing a ladder. Humans and chimpanzees are cousins: both descend from a common ancestor that lived about 6–7 million years ago, and chimps have been evolving for exactly as long as humans have. Every living species is equally “evolved” — each is the current tip of its own branch.',
      conceptIds: ['bio.common-ancestry', 'bio.speciation'],
      prevalence: 0.5,
      sources: [
        { label: 'Gregory, T. R. (2008). Understanding evolutionary trees. Evolution: Education and Outreach, 1, 121–137.', url: 'https://doi.org/10.1007/s12052-008-0035-x' },
        { label: 'Baum, D. A., Smith, S. D., & Donovan, S. S. (2005). The tree-thinking challenge. Science, 310(5750), 979–980.', url: 'https://doi.org/10.1126/science.1117727' },
        { label: 'Catley, K. M., & Novick, L. R. (2008). Seeing the wood for the trees: An analysis of evolutionary diagrams in biology textbooks. BioScience, 58(10), 976–987.', url: 'https://doi.org/10.1641/B581011' },
      ],
      labId: 'lab.bio.tree-of-life',
      bridge:
        'Think about your own family tree. You did not descend from your cousin — you and your cousin both descend from the same grandparents, and your cousin is just as “new” as you are. Humans and chimpanzees are cousins in the same way: we share ancestors from about 6–7 million years ago, and both lineages have kept changing ever since. The tree of life is one giant family tree with every living species at the tips.',
      keyIdeas: [
        {
          id: 'k1',
          statement: 'Humans and chimpanzees share a common ancestor; humans did not evolve from chimps.',
          patterns: [
            '(common|shared|same) ancestors?',
            '(share|shared|sharing|have|had) (a |an |the )?(common |same )?(ancestors?|great.?grand\\w*|grand ?(parents?|ma|pa))',
            '\\bcousins?\\b',
            "(didn'?t|did not|never|don'?t|do not) (evolve|come|descend)( from)? (chimp\\w*|monkeys?|apes?)",
          ],
        },
        {
          id: 'k2',
          statement: 'Evolution is a branching tree, not a ladder: lineages split and each keeps evolving.',
          patterns: [
            '\\b(branch\\w*|bush\\w*|split\\w*|diverg\\w*|fork\\w*)\\b',
            '(chimp\\w*|they|both|each|every|all)( \\w+){0,5} (still |also |kept |keep |have been |has been |are still |been )(evolv\\w*|chang\\w*)',
            '\\btree\\b( \\w+){0,4} (not|instead of|rather than)( \\w+){0,2} ladder',
          ],
        },
        {
          id: 'k3',
          statement: 'No living species is more evolved than another: all have been evolving for the same amount of time, each adapted to its own way of life.',
          patterns: [
            '(no|none|not|neither|nothing)( \\w+){0,4} (more|most|higher|better|less) (evolved|advanced)',
            '(equally|just as|as long|as much)( \\w+){0,3} (evolved|evolving|time|long)',
            '(same|equal) (amount of )?(time|length of time|years)',
          ],
        },
      ],
      flagPatterns: [
        '\\b(humans?|we|people|man|mankind|us)( (?!(not|never|didn|did|do|don)\\b)\\w+){0,2} (evolved|evolve|came|come|descended|descend|developed|originated) from (the |a |an )?(chimp\\w*|monkeys?|gorillas?|orangutans?|baboons?|bonobos?|apes? like (chimp\\w*|gorillas?))\\b',
        '(?<!\\b(no|not|none|nobody|nothing|neither|never|saying|say|says|idea of|notion of|concept of|called|calling|call|term|word|as if)\\b( \\w+){0,3} )\\b((most|more|less|least|highly|fully|higher|lower) (evolved|advanced)|(higher|lower) (animals?|organisms?|life ?forms?|species|primates?|forms? of life))\\b',
        '\\b(evolved|came|descended|developed) from the (one|animal|species) (before|next to|beside|below|under|to (its|the) left)|\\b(each|every) (animal|species|one) (evolved|came|descended) from the (next|previous|last|one)',
        '\\b(chimp\\w*|monkeys?|gorillas?|apes?)( \\w+){0,4} (will|could|might|would|may|are going to|is going to|can)( \\w+){0,2} (evolve|turn|become|change) (into )?(humans?|people|us|like us)\\b',
        '(?<!\\b(no|not|any|without)( \\w+){0,2} )\\b(goal|aim|purpose|end ?point|destination|top|peak|pinnacle|final (step|stage|form|product))( \\w+){0,3} (of )?evolution\\b',
        '\\b(evolution|evolving)( \\w+){0,3} (is |means )?(a |an )?(ladder|march|progress(ion)? (toward|towards|to)|getting better|toward (humans|perfection|a goal))',
      ],
      sproutQuestions: [
        "But aren't chimps just a step behind us on the way to becoming human?",
        "If chimps aren't our ancestors, then who is?",
        'Wait — has a chimp been evolving all this time too? What has it been doing?',
        'So is a bacterium just as evolved as me? That feels so weird!',
        'Then why does that famous picture show an ape slowly standing up into a human?',
      ],
    },
  ],
  items: [...PROBE_ITEMS, ...TRANSFER_ITEMS],
  references: [
    { label: 'Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the Conceptual Inventory of Natural Selection. Journal of Research in Science Teaching, 39(10), 952–978.', url: 'https://doi.org/10.1002/tea.10053' },
    { label: 'Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. Journal of Research in Science Teaching, 27(5), 415–427.', url: 'https://doi.org/10.1002/tea.3660270503' },
    { label: 'Nehm, R. H., & Reilly, L. (2007). Biology majors’ knowledge and misconceptions of natural selection. BioScience, 57(3), 263–272.', url: 'https://doi.org/10.1641/B570311' },
    { label: 'Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. Evolution: Education and Outreach, 2(2), 156–175.', url: 'https://doi.org/10.1007/s12052-009-0128-1' },
    { label: 'Shtulman, A. (2006). Qualitative differences between naïve and scientific theories of evolution. Cognitive Psychology, 52(2), 170–194.', url: 'https://doi.org/10.1016/j.cogpsych.2005.10.001' },
    { label: 'Gregory, T. R. (2008). Understanding evolutionary trees. Evolution: Education and Outreach, 1, 121–137.', url: 'https://doi.org/10.1007/s12052-008-0035-x' },
  ],
};
