/**
 * Research foundations cited on the Evidence page. Each entry says what Taproot takes from it.
 * DOIs are included only where we are confident they are correct.
 */
export interface Reference {
  key: string;
  /** Short in-text form, e.g. "Treagust (1988)". */
  short: string;
  /** Full APA-style reference. */
  full: string;
  doi?: string;
  /** How Taproot uses this work, one sentence. */
  use: string;
}

export interface ReferenceGroup {
  title: string;
  refs: Reference[];
}

export const REFERENCE_GROUPS: ReferenceGroup[] = [
  {
    title: 'Diagnosing understanding, not just answers',
    refs: [
      {
        key: 'treagust1988',
        short: 'Treagust (1988)',
        full: 'Treagust, D. F. (1988). Development and use of diagnostic tests to evaluate students’ misconceptions in science. International Journal of Science Education, 10(2), 159–169.',
        doi: '10.1080/0950069880100204',
        use: 'Two-tier items: every answer is followed by a reason, so a right answer for a wrong reason becomes visible.',
      },
      {
        key: 'caleon2010',
        short: 'Caleon & Subramaniam (2010)',
        full: 'Caleon, I. S., & Subramaniam, R. (2010). Development and application of a three-tier diagnostic test to assess secondary students’ understanding of waves. International Journal of Science Education, 32(7), 939–961.',
        doi: '10.1080/09500690902890130',
        use: 'The third tier — confidence — separates a confidently held misconception from a guess or a gap.',
      },
      {
        key: 'hestenes1992',
        short: 'Hestenes, Wells & Swackhamer (1992)',
        full: 'Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. The Physics Teacher, 30(3), 141–158.',
        doi: '10.1119/1.2343497',
        use: 'The canonical map of Newtonian misconceptions (impetus, “bigger pushes harder”, …) behind the Forces & Motion items.',
      },
      {
        key: 'hake1998',
        short: 'Hake (1998)',
        full: 'Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. American Journal of Physics, 66(1), 64–74.',
        doi: '10.1119/1.18809',
        use: 'Evidence that traditional instruction leaves most misconceptions intact (normalized gain ≈ 0.23) — and that interactive engagement roughly doubles it.',
      },
      {
        key: 'siegler2012',
        short: 'Siegler et al. (2012)',
        full: 'Siegler, R. S., Duncan, G. J., Davis-Kean, P. E., Duckworth, K., Claessens, A., Engel, M., Susperreguy, M. I., & Chen, M. (2012). Early predictors of high school mathematics achievement. Psychological Science, 23(7), 691–697.',
        doi: '10.1177/0956797612440101',
        use: 'Fraction understanding predicts later algebra — why the math domain traces algebra trouble back to fraction roots.',
      },
    ],
  },
  {
    title: 'Modelling what a learner knows',
    refs: [
      {
        key: 'doignon1985',
        short: 'Doignon & Falmagne (1985)',
        full: 'Doignon, J.-P., & Falmagne, J.-C. (1985). Spaces for the assessment of knowledge. International Journal of Man-Machine Studies, 23(2), 175–196.',
        doi: '10.1016/S0020-7373(85)80031-6',
        use: 'Knowledge space theory: knowledge is structured by prerequisites, so what you know constrains what you can know next.',
      },
      {
        key: 'corbett1994',
        short: 'Corbett & Anderson (1994)',
        full: 'Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. User Modeling and User-Adapted Interaction, 4(4), 253–278.',
        doi: '10.1007/BF01099821',
        use: 'Bayesian knowledge tracing: mastery as a hidden variable with slip and guess — extended in Taproot to a whole prerequisite network plus misconceptions.',
      },
    ],
  },
  {
    title: 'Repairing a misconception',
    refs: [
      {
        key: 'posner1982',
        short: 'Posner, Strike, Hewson & Gertzog (1982)',
        full: 'Posner, G. J., Strike, K. A., Hewson, P. W., & Gertzog, W. A. (1982). Accommodation of a scientific conception: Toward a theory of conceptual change. Science Education, 66(2), 211–227.',
        doi: '10.1002/sce.3730660207',
        use: 'Conceptual change needs dissatisfaction with the old idea and a new one that is intelligible, plausible and fruitful — the design brief for every Conflict Lab.',
      },
      {
        key: 'white1992',
        short: 'White & Gunstone (1992)',
        full: 'White, R. T., & Gunstone, R. F. (1992). Probing Understanding. London: Falmer Press.',
        use: 'Predict → Observe → Explain: committing to a prediction first makes the surprise — and the learning — stick.',
      },
      {
        key: 'clement1993',
        short: 'Clement (1993)',
        full: 'Clement, J. (1993). Using bridging analogies and anchoring intuitions to deal with students’ preconceptions in physics. Journal of Research in Science Teaching, 30(10), 1241–1257.',
        doi: '10.1002/tea.3660301007',
        use: 'Bridging analogies: start from an intuition the learner already trusts and step toward the target case.',
      },
      {
        key: 'chase2009',
        short: 'Chase, Chin, Oppezzo & Schwartz (2009)',
        full: 'Chase, C. C., Chin, D. B., Oppezzo, M. A., & Schwartz, D. L. (2009). Teachable agents and the protégé effect: Increasing the effort towards learning. Journal of Science Education and Technology, 18(4), 334–352.',
        doi: '10.1007/s10956-009-9180-4',
        use: 'The protégé effect: students work harder to teach a digital pupil than to learn for themselves — the idea behind Sprout.',
      },
    ],
  },
  {
    title: 'The statistics under the hood',
    refs: [
      {
        key: 'geman1984',
        short: 'Geman & Geman (1984)',
        full: 'Geman, S., & Geman, D. (1984). Stochastic relaxation, Gibbs distributions, and the Bayesian restoration of images. IEEE Transactions on Pattern Analysis and Machine Intelligence, 6(6), 721–741.',
        doi: '10.1109/TPAMI.1984.4767596',
        use: 'Gibbs sampling: update one hidden variable at a time from its conditional distribution.',
      },
      {
        key: 'lindley1956',
        short: 'Lindley (1956)',
        full: 'Lindley, D. V. (1956). On a measure of the information provided by an experiment. The Annals of Mathematical Statistics, 27(4), 986–1005.',
        doi: '10.1214/aoms/1177728069',
        use: 'Expected information gain: choose the “experiment” (here, the next question) expected to reduce uncertainty the most.',
      },
    ],
  },
];
