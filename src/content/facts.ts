/**
 * Headline facts used on the Landing page and in the write-up.
 * Owned by the research agent: every entry must be verified against a primary
 * or authoritative source (set verified: true and give the URL).
 *
 * Full evidence, caveats, page numbers and APA references: docs/RESEARCH.md
 * (claim ids in brackets below). Last verified 2026-12-09.
 */
export interface Fact {
  id: string;
  /** Big display value, e.g. "3.39". */
  value: string;
  /** One-line claim, e.g. "Average high-school GPA of ACT test-takers in 2021, up from 3.22 in 2010." */
  claim: string;
  source: string;
  url?: string;
  verified: boolean;
}

/**
 * The four Landing facts, in narrative order: grades rose → grades and tests
 * diverge → right answers hide wrong ideas → AI makes answers free.
 * Four cards fill exactly one row of the Landing grid at desktop width.
 */
export const FACTS: Fact[] = [
  {
    // [P1] Sanchez & Moore (2022), ACT R2134, p. 12 (unadjusted means; 4.39M students, 4,783 schools).
    // Value kept short so it fits on one line in a Landing card (≈206px wide at desktop).
    id: 'gpa-inflation',
    value: '3.39',
    claim:
      'Average high-school GPA of ACT-tested students in 2021, up from 3.22 in 2010. Over the same years, their average ACT score fell from 21.0 to 20.3.',
    source: 'Sanchez & Moore (2022), Grade Inflation Continues to Grow in the Past Decade. ACT Research.',
    url: 'https://www.act.org/content/dam/act/unsecured/documents/2022/R2134-Grade-Inflation-Continues-to-Grow-in-the-Past-Decade-Final-Accessible.pdf',
    verified: true,
  },
  {
    // [P2] Sanchez (2026), ACT R2514, pp. 2, 20–22. ACT's estimate uses multiple imputation for missing GPAs.
    id: 'grades-outpace-tests',
    value: '28%',
    claim:
      'ACT estimates that 28% of 2023–24 test-takers had grades far above their test scores (a gap of more than one standard deviation). A decade earlier the figure was about 9%.',
    source: 'Sanchez (2026), High School Grade Inflation and Academically Discrepant College Readiness Indicators. ACT Research.',
    url: 'https://www.act.org/content/dam/act/unsecured/documents/r2514-high-school-grade-inflation-and-academically-discrepant-college-readiness-indicators-2026-07.pdf',
    verified: true,
  },
  {
    // [A3] Hake (1998), abstract. 6,542 is the total across all 62 courses, not the traditional group.
    id: 'hake-gain',
    value: '0.23',
    claim:
      'Average conceptual gain in 14 traditional lecture physics courses (2,084 students): students learned under a quarter of what they could. Interactive-engagement courses averaged 0.48.',
    source: 'Hake (1998), Interactive-engagement versus traditional methods. American Journal of Physics, 66(1), 64–74.',
    url: 'https://doi.org/10.1119/1.18809',
    verified: true,
  },
  {
    // [AI6] Bastani et al. (2025), PNAS abstract and significance statement (~1,000 high-school students).
    id: 'ai-without-guardrails',
    value: '−17%',
    claim:
      'Exam grades of high-school students who had practised math with unrestricted GPT-4, compared with peers who never had AI. A tutor that gave hints instead of answers largely prevented the harm.',
    source: 'Bastani et al. (2025), Generative AI without guardrails can harm learning. PNAS, 122(26).',
    url: 'https://doi.org/10.1073/pnas.2422633122',
    verified: true,
  },
];

/**
 * Further verified facts for the "How it works" / Evidence page, the write-up and talks.
 * Not rendered on the Landing page unless a screen opts in.
 */
export const SUPPORTING_FACTS: Fact[] = [
  {
    // [A7] Peşman (2005) thesis, p. 86; basis of Peşman & Eryılmaz (2010). One sample (124 ninth graders).
    id: 'right-answer-wrong-reason',
    value: '48% → 31%',
    claim:
      'Share of answers marked correct on a three-tier circuits test when only the answer counted, versus when the reason also had to be right. About a third of the "correct" answers were right for the wrong reason.',
    source: 'Peşman (2005), Development of a three-tier test to assess misconceptions about simple electric circuits. METU thesis.',
    url: 'https://open.metu.edu.tr/bitstream/handle/11511/15572/index.pdf',
    verified: true,
  },
  {
    // [P7] NAGB release on NAEP 2024 grade 12.
    id: 'naep-college-math',
    value: '33%',
    claim:
      'Share of U.S. 12th graders academically prepared for entry-level college math in 2024, down from 37% in 2019. 45% scored below NAEP Basic, the highest share ever.',
    source: 'National Assessment Governing Board (2025), NAEP 2024 grade 12 mathematics and reading results.',
    url: 'https://www.nagb.gov/news-and-events/news-releases/2025/declines-in-8th-grade-science-and-12th-grade-math-and-reading.html',
    verified: true,
  },
  {
    // [R1] Siegler et al. (2012) abstract; U.S. n = 599, U.K. n = 3,677.
    id: 'fractions-predict-algebra',
    value: '5th grade',
    claim:
      'Fraction and division knowledge in elementary school uniquely predicts high-school algebra five to six years later, even after controlling for IQ, working memory, other math skills and family income and education.',
    source: 'Siegler et al. (2012), Early predictors of high school mathematics achievement. Psychological Science, 23(7), 691–697.',
    url: 'https://doi.org/10.1177/0956797612440101',
    verified: true,
  },
  {
    // [R6] Nehm & Reilly (2007) abstract.
    id: 'evolution-misconceptions-persist',
    value: '86%',
    claim:
      'Share of biology majors in a traditionally taught course who still used at least one natural-selection misconception after a year of college biology. The figure was 70% in an active-learning course.',
    source: 'Nehm & Reilly (2007), Biology majors’ knowledge and misconceptions of natural selection. BioScience, 57(3), 263–272.',
    url: 'https://doi.org/10.1641/B570311',
    verified: true,
  },
  {
    // [AI3] RAND American Youth Panel, n = 1,214 aged 12–29.
    id: 'ai-homework',
    value: '62%',
    claim:
      'Share of U.S. students from middle school through college who used AI for homework in December 2025, up from 48% that May. 67% say more AI use will harm critical thinking.',
    source: 'Schwartz & Diliberti (2026), More Students Use AI for Homework, and More Believe It Harms Critical Thinking. RAND.',
    url: 'https://www.rand.org/pubs/research_reports/RRA4742-1.html',
    verified: true,
  },
  {
    // [P9] Chen (2016), NCES 2016-405, Executive Summary (2003–04 beginning cohort, transcripts through 2009).
    id: 'remediation',
    value: '68%',
    claim:
      'Share of students starting at public two-year colleges who took at least one remedial course (40% at public four-year colleges), from transcripts of the 2003–04 entering cohort.',
    source: 'Chen (2016), Remedial Coursetaking at U.S. Public 2- and 4-Year Institutions (NCES 2016-405).',
    url: 'https://nces.ed.gov/pubs2016/2016405.pdf',
    verified: true,
  },
];
