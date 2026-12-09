# Taproot: research brief and verified evidence base

**Owner:** research agent · **Compiled:** 9 December 2026 · **Feeds:** the write-up (problem significance, 30%; evaluation and planning, 20%), `src/content/facts.ts` (Landing), the "How it works" page.

Every number in this brief was checked against an original report, a paper, an official dataset, or the publisher's own abstract. Each claim has a verification status, and anything unconfirmed is labelled. Numbers should be quoted with the wording given here, because several common versions of these statistics are wrong (see §9).

**Verification legend**

| Status | Meaning |
|---|---|
| **VERIFIED (primary)** | Read in the original report, paper, thesis or official data table (page numbers given where useful). |
| **VERIFIED (official)** | Read on the issuing agency's or publisher's own page or abstract, not the full text. |
| **PARTIAL** | Bibliographic details checked, but the specific number came only from reputable secondary coverage, or versions of the source disagree. Safe as context. Do not use as a headline. |
| **UNVERIFIED** | Could not confirm. Do not use. |

**How it was verified:** primary PDFs were downloaded and text-searched (ACT R2134 and R2514, ACT 2024/2025/2026 grad-class reports, NCES 2016-405, IES fractions practice guide, Hake 1998, Crouch & Mazur 2001, Posner et al. 1982, Anderson et al. 2002, Peşman 2005, Danielson et al. 2025). Every DOI in §11 was resolved through the Crossref API. Abstracts were read through OpenAlex or Semantic Scholar where the publisher blocked access. Agency pages (NAGB, NCES, Pew, RAND, College Board, Federal Register/govinfo) were read directly.

---

## 0. The evidence chain in six lines

1. **Grades went up while measured readiness did not.** ACT-tested students' average GPA rose from 3.22 to 3.39 (2010 to 2021) while their average ACT score fell from 21.0 to 20.3 (P1).
2. **Grades and tests now tell different stories for many students.** ACT estimates that 28% of 2023–24 test-takers had grades more than one standard deviation above their test scores, up from about 9% a decade earlier (P2). Only 33% of 12th graders were prepared for entry-level college math on NAEP 2024 (P7).
3. **A right answer is not understanding.** On a three-tier test, the class looked 48% correct on answers alone, but only 31% correct once the reason also had to be right (A7). In traditional physics lectures students gain under a quarter of what they could on conceptual tests (A3).
4. **The wrong ideas are foundational and they persist.** Fifth-grade fraction knowledge predicts high-school algebra (R1). After a year of college biology, 70–86% of majors still use natural-selection misconceptions (R6).
5. **There are known fixes:** predict-observe-explain, refutation and conceptual conflict, bridging analogies, learning by teaching, and retrieval with transfer (§4). **Teachers who know the specific misconception produce larger gains** (W10).
6. **AI has made right answers free.** 54% of US teens have used chatbots for schoolwork (AI2). Unrestricted GPT-4 practice lowered exam grades by 17%, while a tutor that gave hints instead of answers mostly removed the harm (AI6).

Draft problem statement for the write-up (every clause is sourced below):

> Report cards measure how often students land on the right answer. They cannot see why. Between 2010 and 2021 the average GPA of ACT-tested students rose from 3.22 to 3.39 while their ACT scores fell (Sanchez & Moore, 2022). By 2023–24, ACT estimates that more than a quarter of test-takers had grades far above what their test scores would predict (Sanchez, 2026). Only a third of U.S. twelfth graders were academically prepared for entry-level college math in 2024 (NAGB, 2025b). Underneath this gap are misconceptions: sensible, everyday ideas such as "motion needs a force" or "longer decimals are bigger." They survive instruction (Hake, 1998), hide behind correct answers (Peşman, 2005), and undermine the topics built on top of them (Siegler et al., 2012). Generative AI now hands students correct answers for free, and unguarded use measurably harms learning (Bastani et al., 2025). Taproot asks for the reason behind each answer and how sure the learner is. From that it diagnoses the root idea and repairs it.

---

## 1. The problem: grades vs. readiness

### P1. Grades rose while test scores fell (2010–2021)
- **Value:** The unadjusted mean high-school GPA of ACT-tested graduates rose from **3.22 (2010) to 3.39 (2021)**, an increase of 0.17. In the same analysis the mean ACT Composite **fell from 21.0 to 20.3**. After adjusting for student and school characteristics with an HLM, GPA still rose from **3.17 to 3.36**. Between 2016 and 2018 the share of test-takers with an **A average overtook the share with a B average**. Sample: **4,393,119 students in 4,783 public high schools**. The year-by-year table (p. 11) shows GPA roughly flat from 2010 to 2016 (3.22 to 3.22), then rising sharply to 3.28 (2018), 3.37 (2020) and 3.39 (2021). The authors note that inflation "increas[ed] substantially" in 2020–21.
- **Source:** Sanchez, E., & Moore, R. (2022). *Grade inflation continues to grow in the past decade* (ACT Research Report R2134), pp. 2, 6, 11–13, 16.
- **URL:** https://www.act.org/content/dam/act/unsecured/documents/2022/R2134-Grade-Inflation-Continues-to-Grow-in-the-Past-Decade-Final-Accessible.pdf
- **Status:** VERIFIED (primary).
- **How to use:** Use as the opening number. Say "ACT-tested students", not "all U.S. students". If a judge raises pandemic grading, cite the A-overtakes-B crossover (2016–18) and P2. Press coverage that says "2016 to 2021" has the dates wrong.

### P2. Grades and test scores disagree for a quarter to a third of students; HSGPA-discrepant share estimated at 28% (2023–24)
- **Value:** A student is *discrepant* when their z-scored GPA and ACT Composite differ by more than one standard deviation, roughly a **3.8 GPA with an ACT of 18**. Among graduates who reported a GPA, the share whose grades and scores agreed fell from **about 74% to about 70%** over the decade. In 2023, 42% of test-takers did not report a GPA, so ACT multiply-imputed the missing values. With imputation, the share of students whose **grades substantially outpace their test scores rose from about 9% (2013–14) to about 28% (2023–24)**, and aligned students fell from 72% to 61%. Schools with more grade inflation produce more of these students. Earlier studies cited in the report found such students tend to have lower first-year college GPAs and are more likely to need developmental coursework.
- **Source:** Sanchez, E. I. (2026, July). *High school grade inflation and academically discrepant college readiness indicators* (ACT Research Report R2514), pp. 2, 4–7, 20–22, 30–31. Data: ACT graduating cohorts 2014–2024.
- **URL:** https://www.act.org/content/dam/act/unsecured/documents/r2514-high-school-grade-inflation-and-academically-discrepant-college-readiness-indicators-2026-07.pdf
- **Status:** VERIFIED (primary). The 28% is an imputation-based estimate, and the report says so.
- **How to use:** This is the most current national evidence (July 2026) that grades and understanding are coming apart. Taproot's "hidden strugglers" (a high score alongside a confidently held misconception) is the classroom version of the same gap. Write "ACT estimates…", not "28% of students are…".

### P3. ACT average Composite, classes of 2023–2026
- **Value:**
  - **2023:** **19.5**, down from 19.8. This was the sixth straight annual decline and the lowest in more than three decades. 21% met all four benchmarks. About 1.4M test-takers. *(AP via PBS NewsHour)*
  - **2024:** **19.4**. 20% met all four benchmarks. *(ACT executive summary; ACT 2024 national profile report)*
  - **2025:** **19.4**. 30% met three or more benchmarks. About 36% of graduates tested. *(ACT)*
  - **2026:** **19.2**, from 1,463,293 students (38% of graduates). 23.1% met all three of the English, Math and Reading benchmarks, and **29.6% met the Math benchmark**. ACT calls 19.2 "about the same" as 2025. *(ACT 2026 report)*
- **URLs:** https://www.pbs.org/newshour/education/act-test-scores-for-u-s-students-drop-to-a-new-30-year-low · https://act.org/content/dam/act/unsecured/documents/2024-act-national-grad-class-executive-summary.pdf · https://www.act.org/content/act/en/research/services-and-resources/data-and-visualization/grad-class-database-2025.html · https://www.act.org/content/dam/act/unsecured/documents/2026-grad-class-policy-report-united-states.pdf
- **Status:** VERIFIED (primary) for 2024–2026. VERIFIED (official, wire-service report of ACT's release) for 2023. The figure of 43% meeting no benchmarks in 2023 appears only in news coverage and is **PARTIAL**.
- **Caveats, which you must state if you use these:** (a) ACT-tested students are not a nationally representative sample. (b) ACT itself attributes much of the long decline to who is being tested. School-day testers made up 34% of the class in 2016 and 69% in 2025, and they score lower (18.3 vs 22.1 for weekend testers in 2016). The class mean moved from 20.8 to 19.4 partly for that reason (ACT, *Interpreting Graduating Class Data 2025*, p. 3: https://www.act.org/content/dam/act/unsecured/documents/interpreting-graduating-class-data-2025.pdf). (c) The 2026 benchmark headline uses three subjects instead of four, which reflects a test-format change.
- **How to use:** Supporting context only. **Do not call 19.2 a "record low."** The readiness numbers (29.6% met the Math benchmark) are stronger than the trend.

### P4. SAT: down from 2019, partly recovering
- **Value:** **Class of 2025:** Reading and Writing **521**, Math **508**, versus 531 and 528 for the class of 2019. **39%** met both benchmarks, versus 45% in 2019. More than 2M test-takers. **Class of 2026:** mean total **1045**, up 16 from 1029. **42%** met both benchmarks. About 1.95M test-takers.
- **Sources/URLs:** College Board newsroom (class of 2025): https://newsroom.collegeboard.org/sat-participation-class-2025-surpasses-2-million-test-takers-first-time-2020 · K-12 Dive (class of 2026, 30 Sept 2026): https://www.k12dive.com/news/sat-scores-are-up-across-the-board-for-class-of-2026/831670/
- **Status:** VERIFIED (official) for 2025. VERIFIED (official, trade-press report of the College Board release) for the 2026 total and benchmark figures. The 2026 section scores (528/517) appear only in secondary coverage: **PARTIAL**.
- **How to use:** Be honest that SAT scores are rebounding. Our argument does not depend on scores falling every year. It depends on grades and understanding diverging (P1, P2, P7, A7).

### P5. NAEP 2022: the largest math drop on record
- **Value:** Grade 8 math fell **8 points from 2019 to 2022**, the largest decline since the NAEP math assessment began in 1990. No state improved.
- **URL:** https://www.nationsreportcard.gov/highlights/mathematics/2022 · https://nagb.gov/news-and-events/news-releases/2022/report-card-score-decline-4th-8th-grade-math-reading.html
- **Status:** VERIFIED (official). NAGB's 2025 release also calls it a "historic 8-point drop".
- **How to use:** One clause of context. Keep the focus on what the scores hide, not on COVID.

### P6. NAEP 2024, grades 4 and 8 (released 29 Jan 2025)
- **Value:** Reading fell **2 points in both grades** compared with 2022, on top of 3-point drops between 2019 and 2022. **About a third of 8th graders scored below NAEP Basic in reading, the largest share ever.** In 4th grade, about 40% were below Basic, the largest share since 2002. Grade 8 math was **flat** compared with 2022: top performers rose and bottom performers fell. **Nearly 40% of 8th graders were below Basic in math.** Grade 4 math rose 2 points. Both grades remain below 2019 in both subjects.
- **URL:** https://www.nagb.gov/news-and-events/news-releases/2025/nations-report-card-decline-in-reading-progress-in-math.html
- **Status:** VERIFIED (official).

### P7. NAEP 2024, grade 12 (released Sept 2025): readiness for college math
- **Value:** Math fell **3 points** from 2019. **45% scored below NAEP Basic, the highest share ever.** 22% scored Proficient or above. **33% were academically prepared for entry-level college math, down from 37% in 2019.** In reading, 32% were below Basic (the largest share ever) and 35% were Proficient.
- **URL:** https://www.nagb.gov/news-and-events/news-releases/2025/declines-in-8th-grade-science-and-12th-grade-math-and-reading.html
- **Status:** VERIFIED (official).
- **How to use:** This is the strongest representative readiness statistic, from the same students whose GPAs are rising. Pair it with P1 for "grades up, readiness down."

### P8. NAEP Long-Term Trend 2025 (released 10 June 2026): the newest national data
- **Value:** 9-year-olds rose **4 points** in both reading and math compared with 2022, mostly among lower performers. 13-year-olds were **unchanged** from 2023 and remain about 10 points (math) and 4 points (reading) below 2020. 17-year-olds were not assessed in 2025.
- **URL:** https://www.nagb.gov/news-and-events/news-releases/2026/naep-long-term-trend-assessments-show-different-trends-for-9-and-13-year-olds.html
- **Status:** VERIFIED (official).
- **How to use:** Optional. It shows we are using current data and are honest about partial recovery in the early grades.

### P9. College remediation: transcript-based (NCES)
- **Value:** Among students who began college in 2003–04, **68% of those at public 2-year institutions and 40% at public 4-year institutions took at least one remedial course** by 2009 (from transcripts). Only **49%** (2-year) and **59%** (4-year) of remedial course-takers completed all the remedial courses they attempted.
- **Source:** Chen, X. (2016). *Remedial coursetaking at U.S. public 2- and 4-year institutions* (NCES 2016-405), Executive Summary pp. iv–v.
- **URL:** https://nces.ed.gov/pubs2016/2016405.pdf
- **Status:** VERIFIED (primary).
- **How to use:** "Gaps cost students later." Give the cohort year, because this is the most rigorous transcript-based figure but it is older.

### P10. College remediation: the most recent self-reported data (NCES Digest)
- **Value:** **31.4% of 2019–20 first-year undergraduates** reported having taken a remedial course, and 15.4% took one in 2019–20. The 2015–16 figure was 43.0%. Self-reports and changing policies, such as corequisite reform, make the trend noisy.
- **URL:** https://nces.ed.gov/programs/digest/d22/tables/dt22_311.40.asp (Table 311.40)
- **Status:** VERIFIED (primary data table).
- **How to use:** Only if a judge asks for something newer than P9. Do not present it as a trend.

---

## 2. Accuracy is not understanding

### A1. Conventional instruction barely moves common-sense beliefs
- **Value:** Halloun & Hestenes (1985) concluded that "the student's initial qualitative, common-sense beliefs about motion … have a large effect on performance in physics, but conventional instruction induces only a small change in those beliefs". They also found the gain was "essentially independent of the professor".
- **Source:** Halloun & Hestenes (1985), *Am. J. Phys.* 53(11), 1043–1055, as quoted in Hake (1998, p. 64).
- **Status:** VERIFIED (primary quote as reproduced in Hake 1998; Crossref metadata checked).

### A2. The Force Concept Inventory, false positives and false negatives
- **Value:** The FCI (Hestenes, Wells & Swackhamer, 1992) uses everyday-language items whose distractors are common-sense misconceptions. In the FCI literature a **false positive** is a correct answer from a student without the correct concept, and a **false negative** is a wrong answer from a student who has it (definitions as used by Peşman, 2005, citing Hestenes et al., 1992). Hestenes & Halloun (1995) reported false negatives below 10% in interviews and noted that false positives are harder to minimize because students can guess.
- **Status:** VERIFIED for metadata and definitions. **PARTIAL** for the "<10%" detail, which is known only through Peşman (2005, p. 30).
- **How to use:** This gives the vocabulary for Taproot's report. A "false positive" is exactly the right-answer-wrong-reason case that a normal test counts as mastery.

### A3. Traditional lecture courses: normalized gain 0.23; interactive engagement: 0.48
- **Value:** Hake surveyed **62 introductory physics courses, 6,542 students**. **14 traditional courses (2,084 students) averaged ⟨g⟩ = 0.23 ± 0.04** on the Mechanics Diagnostic or FCI, meaning students gained 23% of the possible improvement. **48 interactive-engagement courses (4,458 students) averaged 0.48 ± 0.14**, "almost two standard deviations" higher.
- **Source:** Hake (1998), *Am. J. Phys.* 66(1), 64–74 (abstract; §III, pp. 65–66).
- **URL:** https://doi.org/10.1119/1.18809
- **Status:** VERIFIED (primary).
- **Correction:** the earlier `facts.ts` said the 0.23 came from "6,542 students in traditional lecture courses". That is wrong: 6,542 is the total across all 62 courses. Now fixed.
- **How to use:** Proof that misconceptions survive normal teaching. In the evaluation, normalized gain is a ready-made metric for Taproot's repair loop.

### A4. Mazur's moment (Harvard, 1990)
- **Value:** Eric Mazur had polished lectures and high student evaluations. In 1990, after reading Hestenes, he gave the test to his own students. One student asked: "How should I answer these questions — according to what you taught me, or how I usually think about these things?" Two-thirds of his students turned out to be "modern Aristotelians". Mazur said: "The students did well on textbook-style problems. They had a bag of tricks, formulas to apply. But that was solving problems by rote."
- **Source:** Lambert, C. (2012, March–April). Twilight of the lecture. *Harvard Magazine*.
- **URL:** https://www.harvardmagazine.com/2012/02/twilight-of-the-lecture
- **Status:** VERIFIED (official: a direct interview account. Wording of the student's question varies slightly between retellings, so quote this version.)
- **How to use:** This is the human story for the write-up. Good grades on problems sat alongside wrong ideas underneath, and Taproot is built to find exactly that gap.

### A5. Peer Instruction doubled the gain, then tripled it
- **Value:** In Harvard's calculus-based course, FCI normalized gain was **0.25 under traditional teaching (1990, N = 121)**, **0.49 in the first Peer Instruction year (1991, N = 177)**, and **0.74 by 1997 (N = 117)**.
- **Source:** Crouch & Mazur (2001), *Am. J. Phys.* 69(9), 970–977, Table I.
- **URL:** https://doi.org/10.1119/1.1374249
- **Status:** VERIFIED (primary).
- **How to use:** Once instruction targets concepts, the same students learn far more. That is the case for diagnosing first.

### A6. From two-tier to three-tier tests (the lineage behind Taproot's probe)
- **Treagust (1988)** introduced **two-tier** diagnostic items, where each answer is followed by a reason chosen from options built out of student interviews. VERIFIED (Crossref metadata; described as two-tier in later reviews).
- **Hasan, Bagayoko & Kelley (1999)** added a **Certainty of Response Index**, a 0–5 rating of how sure the student is. Combined with correctness, it separates misconceptions (wrong and confident) from lack of knowledge (wrong and unsure). VERIFIED (official abstract, opening sentences; the scale is described in secondary sources).
- **Peşman & Eryılmaz (2010)** developed a **three-tier** test on simple electric circuits (answer, reason, confidence) and gave it to 124 high-school students (Cronbach's α = .69). VERIFIED (official abstract).
- **Caleon & Subramaniam (2010a)** built a three-tier test on waves and gave it to **243 Grade 10 students after instruction**. **Eleven alternative conceptions were held with confidence by more than 10% of students, and four of them with high confidence.** VERIFIED (official abstract). Their four-tier follow-up (2010b), which asks for confidence on each tier, asks whether students "know what they know". Metadata verified.
- **How to use:** Cite as **"two-tier (Treagust, 1988) and three-tier (Peşman & Eryılmaz, 2010; Caleon & Subramaniam, 2010) diagnostic tests"**, not "three-tier tests (Treagust, 1988)" (see §9).

### A7. Right answer, wrong reason: what a three-tier test reveals
- **Value:** On Peşman's three-tier circuits test (124 ninth graders), **48% of answers were correct when only the answer counted. When the reason also had to be correct, that fell to 31%.** Peşman estimated **false positives at 17.47% and false negatives at 10.82% of all answers**, and **6%** as lack of knowledge revealed by the confidence tier. Conclusion: "multiple choice tests and even two-tier tests overestimate the proportion of students who have the correct qualitative understanding." Also: "students with high scores had as many misconceptions as students with low scores."
- **Source:** Peşman, H. (2005). *Development of a three-tier test to assess ninth grade students' misconceptions about simple electric circuits* [Master's thesis, Middle East Technical University], pp. v, 79, 86, 97. This thesis is the basis of Peşman & Eryılmaz (2010).
- **URL:** https://open.metu.edu.tr/bitstream/handle/11511/15572/index.pdf
- **Status:** VERIFIED (primary, thesis). The peer-reviewed 2010 article's abstract does not repeat these percentages, so cite the thesis for the numbers.
- **How to use:** This is the cleanest number for "Grade vs. Understanding". **About a third of the correct answers (17 of 48 points) were right for the wrong reason.** One sample in one topic, so present it as an illustration, not a population rate.

### A8. Decimal and fraction answers that look like knowledge
- **Value:** When asked which is greater, 0.274 or 0.83, **most 5th and 6th graders choose 0.274** (citing Rittle-Johnson, Siegler & Alibali, 2001). On the 2004 NAEP, **fewer than 30% of 17-year-olds** correctly translated 0.029 as 29/1000.
- **Source:** Siegler, R., Carpenter, T., Fennell, F., Geary, D., Lewis, J., Okamoto, Y., Thompson, L., & Wray, J. (2010). *Developing effective fractions instruction for kindergarten through 8th grade* (NCEE 2010-4039), p. 6.
- **URL:** https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/fractions_pg_093010.pdf
- **Status:** VERIFIED (primary).
- **How to use:** This is exactly Taproot's `math.mc.longer-decimal-larger` misconception, and a perfect concrete example for judges.

### A9. Clement's coin toss
- Clement (1982) found that many students who had completed a mechanics course still drew a "force of the throw" on a coin in mid-flight. Motion was taken to imply a force (impetus).
- **Status:** **PARTIAL.** Citation verified (*Am. J. Phys.* 50(1), 66–71), but the exact percentages were not checked. **Do not quote numbers.** It matches `phys.mc.impetus`.

---

## 3. Misconceptions are robust and foundational

### R1. Fifth-grade fractions predict high-school algebra
- **Value:** In nationally representative longitudinal data from the **U.S. (599 children, tested at ages 10–12 and again at 15–17)** and the **U.K. (3,677 children, tested at 10 and 16)**, elementary knowledge of **fractions and division uniquely predicted algebra and overall math achievement 5–6 years later**. This held after controlling for other math knowledge, IQ, working memory, and family income and education.
- **Source:** Siegler et al. (2012), *Psychological Science*, 23(7), 691–697 (abstract). Sample details from the APS press release.
- **URLs:** https://doi.org/10.1177/0956797612440101 · https://www.psychologicalscience.org/news/releases/knowledge-of-fractions-and-long-division-predicts-long-term-math-success.html
- **Status:** VERIFIED (official).
- **How to use:** This is the literal justification for the "taproot" metaphor and for the Fractions → Algebra domain. Weak roots undermine the canopy.

### R2. Fraction weakness is common and algebra teachers notice it
- **Value:** On the **2004 NAEP, 50% of 8th graders could not order three fractions from least to greatest.** In a national poll, Algebra I teachers rated poor understanding of fractions as **one of the two most important weaknesses** in their students' preparation. The IES panel concluded that "a high percentage of U.S. students lack conceptual understanding of fractions, even after studying fractions for several years."
- **Source:** IES practice guide (Siegler et al., 2010), p. 6.
- **Status:** VERIFIED (primary).

### R3. National Mathematics Advisory Panel (2008)
- The panel called students' difficulty with fractions "pervasive" and a "major obstacle" to learning algebra.
- **Status:** **PARTIAL.** Reported by Education Week; the primary PDF was unreachable. Use the IES guide (R2) instead.

### R4. Evolution: the Conceptual Inventory of Natural Selection (CINS)
- **Value:** The CINS has 20 multiple-choice items set in real studies (for example, the Galápagos finches). Its distractors are common alternative conceptions. It was field-tested with 206 non-majors. Authors: "most nonbiology-majors do not thoroughly understand the theory even after instruction."
- **Source:** Anderson, Fisher & Norman (2002), *JRST*, 39(10), 952–978 (abstract).
- **Status:** VERIFIED (primary).

### R5. Need-driven evolution is common in college students
- **Value:** College non-majors attributed trait change to a **need-driven** process, gave **no role to variation** within populations, and saw traits **changing gradually in all members** of a population. They had taken an average of **1.9 years of biology**, but **prior biology was unrelated to pre- or post-test performance.**
- **Source:** Bishop & Anderson (1990), *JRST*, 27(5), 415–427 (abstract).
- **Status:** VERIFIED (official).
- **How to use:** Maps directly to `bio.mc.need-driven` and `bio.mc.individuals-evolve`. More courses did not fix it, but targeted materials helped moderately.

### R6. Even biology majors keep the misconceptions
- **Value:** After a year of college biology, **70% of students in an active-learning class and 86% in a traditionally taught class** still used at least one misconception in their explanations of natural selection.
- **Source:** Nehm & Reilly (2007), *BioScience*, 57(3), 263–272 (abstract).
- **URL:** https://doi.org/10.1641/B570311
- **Status:** VERIFIED (official).

### R7. Why misconceptions resist: conceptual-change theory
- **Posner, Strike, Hewson & Gertzog (1982)** give four conditions for replacing a conception: (1) **dissatisfaction** with the existing one, (2) the new one must be **intelligible**, (3) **initially plausible**, and (4) **fruitful**. They note that "analogies and metaphors" lend intelligibility (p. 214). VERIFIED (primary).
  - *Taproot mapping:* Conflict Lab prediction failure → dissatisfaction. Bridging analogy → intelligible. Explain step → plausible. Transfer check → fruitful.
- **Vosniadou & Brewer (1992)** studied children's mental models of the earth. Children merge new information with old beliefs into "synthetic" models. **Vosniadou (1994)** describes misconceptions as constrained by an underlying framework theory. VERIFIED (metadata). The summary is the standard reading of these papers.
- **Chi, Slotta & de Leeuw (1994)** and **Chi (2005)**: some misconceptions are robust because the learner puts the concept in the wrong ontological category, treating an emergent process (natural selection, diffusion) as a direct, intentional one. VERIFIED (metadata; the titles state the thesis).
  - *Taproot mapping:* these explain why repair needs conflict plus a new frame, not just re-telling, and why "need-driven evolution" is so sticky.

---

## 4. What works

### W1. Predict–Observe–Explain (POE)
- White & Gunstone (1992), *Probing Understanding* (Falmer Press), set out POE: commit to a prediction with reasons, observe, then reconcile. VERIFIED (bibliographic; method described consistently in secondary sources).
- **Evidence:** Crouch, Fagen, Callan & Mazur (2004) found that students who **passively watched** classroom demonstrations understood the concepts **no better than students who did not see the demonstration at all**, while students who **predicted the outcome first** showed significantly greater understanding (*Am. J. Phys.* 72(6), 835–838). VERIFIED (official abstract).
- **How to use:** This is why every Conflict Lab forces a prediction before the simulation runs.

### W2. Refutation and cognitive conflict
- **Schroeder & Kucera (2022):** meta-analysis of **44 comparisons (n = 3,869)**. Refutation text had a moderate positive effect, **g = 0.41**, consistent across contexts. VERIFIED (official abstract).
- **Danielson et al. (2025):** pre-registered meta-analysis of **76 studies, 294 effect sizes**. Refutation text increased accurate beliefs (**g = 0.37**) and reduced inaccurate ones (**g = −0.38**). **No evidence of widespread backfire effects.** VERIFIED (primary).
- Guzzetti, Snyder, Glass & Gamas (1993) and Tippett (2010) give earlier meta-analytic and review support. Citations verified.
- **How to use:** The Explain step names the misconception and says why it fails. Use g ≈ 0.4 as an honest benchmark in planning.

### W3. Bridging analogies
- Clement (1993) designed lessons with an **anchoring intuition** (for example, a hand pressing on a spring) and a chain of **bridging analogies** for normal forces, friction and Newton's third law. The results showed "large differences in pre–posttest gains in favor of the experimental group." VERIFIED (official abstract).
- **How to use:** Taproot's bridge step starts from an intuition the learner already gets right.

### W4. Learning by teaching and the protégé effect
- **Chase, Chin, Oppezzo & Schwartz (2009):** in two studies, students put **more effort into learning for their teachable agent than for themselves**. 8th graders spent more time on learning activities and learned more, with the largest gains among lower achievers. 5th graders took responsibility for their agent, and the agent shielded their self-esteem from failure. VERIFIED (official abstract and Stanford repository).
- **Biswas et al. (2005; 2016)**, *Betty's Brain*: ten years of evidence that a computer learning-by-teaching environment engages students and helps them learn, with adaptive scaffolding needed for those who struggle. VERIFIED (official abstract).
- **Kobayashi (2019)** meta-analysis of 28 studies: preparing to teach **g = 0.35**; teaching after preparing **g = 0.56**. Effects were larger for **interactive** teaching and lasted after a delay. VERIFIED (official abstract).
- Roscoe & Chi (2007): tutors learn when they *build knowledge* (explain, reflect, repair), not when they merely *tell*. Fiorella & Mayer (2013) compared teaching with merely expecting to teach. Citations verified.
- **How to use:** This justifies Sprout, a curious protégé who *holds the misconception*. Teaching is interactive and Sprout pushes back, which makes the learner build knowledge rather than recite it.

### W5. Retrieval practice and transfer
- **Roediger & Karpicke (2006):** test-enhanced learning, the foundational study. Citation verified.
- **Adesope, Trevisan & Sundararajan (2017):** practice tests beat restudying "and all other comparison conditions". VERIFIED (official abstract).
- **Pan & Rickard (2018):** 192 transfer effect sizes, N = 10,382. Testing produces learning that **transfers** (**d = 0.40**), most strongly to application and inference questions and when retrieval is elaborated. VERIFIED (official abstract).
- **How to use:** This is why the repair ends with a transfer check on *fresh* three-tier items in a new context, not a repeat of the same question.

### W6. Active learning (context)
- **Freeman et al. (2014):** meta-analysis of 225 studies. Active learning raised exam and concept-inventory performance by **0.47 SD**, and students in lectures were **1.5× more likely to fail**. Effects were larger on concept inventories. VERIFIED (official abstract).

### W7. Tutoring and intelligent tutoring systems (what "good" looks like)
- **VanLehn (2011):** human tutoring **d = 0.79**; intelligent tutoring systems **0.76**, "nearly as effective as human tutoring". Both are well below the folk "2 sigma". VERIFIED (official abstract).
- **Kulik & Fletcher (2016):** median ITS effect **0.66 SD** across 50 evaluations, smaller on standardized tests than on locally developed ones. VERIFIED (official abstract).
- **How to use:** These are realistic effect-size targets for the evaluation plan.

### W8. Engagement (framework)
- Chi & Wylie (2014), ICAP: interactive > constructive > active > passive engagement. Citation verified. Useful for describing why teach-back and POE are designed as constructive and interactive.

### W9. AI tutoring done well (a counterpoint to §7)
- **Kestin et al. (2025), Scientific Reports:** an RCT in a Harvard introductory physics course (N = 194). Students using a carefully prompted, scaffolded GPT-4 tutor **learned significantly more in less time** than in an in-class active-learning session, with median gains more than double. Median time was 49 minutes versus 60. VERIFIED (primary, PMC full text).
- **How to use:** AI is not the problem. *Answer-giving* AI is. Taproot's optional Claude use is limited to eliciting and probing reasons (Sprout) and classifying them, never to handing over answers.

### W10. Teachers who know the misconception get bigger gains
- **Sadler, Sonnert, Coyle, Cook-Smith & Miller (2013):** 9,556 students of 181 middle-school physical-science teachers. On items with a popular wrong answer, **teachers who could identify that misconception had much larger classroom gains** than teachers who knew only the correct answer. VERIFIED (official abstract).
- **How to use:** This is the core justification for the **teacher dashboard**. Taproot shows teachers *which* misconception each student holds, not just a score.

---

## 5. Metacognition and calibration

### M1. Unskilled and unaware
- **Value:** Participants who scored in the **bottom quartile (12th percentile) estimated they were at the 62nd percentile.**
- **Source:** Kruger & Dunning (1999), *JPSP*, 77(6), 1121–1134 (abstract).
- **URL:** https://pubmed.ncbi.nlm.nih.gov/10626367/
- **Status:** VERIFIED (official).
- **Caveat:** how to interpret it is debated. Krajc & Ortmann (2008) offer a signal-extraction explanation. Say "poorly calibrated", not "stupid", which also fits Taproot's tone.

### M2. Illusions of competence and desirable difficulties
- Bjork (1994): conditions that make practice feel easy can produce poor long-term retention and transfer, and some difficulties are desirable. Koriat & Bjork (2005): judgments of learning made while the answer is in view produce **illusions of competence**. Bjork, Dunlosky & Kornell (2013): learners' beliefs about how they learn are often wrong. Dunlosky & Rawson (2012): **overconfidence produces underachievement**, because inaccurate self-evaluations undermine learning and retention. All citations verified; claims as stated in the abstracts and titles.
- **How to use:** The confidence tier is not decoration. A **confident wrong answer** is the signature of a misconception, and it is the student's *own* illusion of competence that Taproot surfaces.

### M3. Confidence-weighted assessment
- Gardner-Medwin (1995): automated assessment "seldom makes use of information about how confident a student is", unlike a human assessor. This led to confidence-based marking. Hasan et al. (1999) introduced the CRI (A6). VERIFIED (official abstracts).
- **How to use:** Supports using confidence as evidence in the Bayesian likelihood (see `docs/ENGINE.md` §3) and the calibration view on the Evidence page.

---

## 6. Methods: where Taproot's engine comes from

| Method | Key source | What Taproot borrows | Status |
|---|---|---|---|
| Bayesian knowledge tracing | Corbett & Anderson (1994/1995), *UMUAI* 4(4), 253–278 | Latent mastery with slip and guess parameters | Verified (Crossref lists the issue as 1995; 1994 is the conventional citation year) |
| Knowledge space theory | Doignon & Falmagne (1985), *IJMMS* 23(2), 175–196; Falmagne & Doignon (2011), *Learning Spaces* | Prerequisite structure constrains which knowledge states are possible | Verified |
| Bayesian networks for student models | Conati, Gertner & VanLehn (2002), *UMUAI* 12(4), 371–417; Almond et al. (2015), *Bayesian Networks in Educational Assessment* | A graph of latent concept and misconception nodes updated from evidence | Verified |
| Gibbs sampling | Geman & Geman (1984), *IEEE PAMI* 6(6), 721–741 | Posterior inference over the network | Verified |
| Computerized adaptive testing | Weiss & Kingsbury (1984), *JEM* 21(4), 361–375; Chang & Ying (1996), *APM* 20(3), 213–229 (KL information) | Pick the next item that is most informative for *this* learner | Verified |
| Expected information gain | Lindley (1956), *Ann. Math. Stat.* 27(4), 986–1005 | Item selection by expected reduction in uncertainty | Verified |
| Learner modelling review | Desmarais & Baker (2012), *UMUAI* 22(1–2), 9–38 | Context for the write-up | Verified |

**Novelty statement (safe to claim):** BKT and KST model *mastery* only. Taproot models **misconceptions as explicit latent causes** alongside mastery, uses **reason and confidence tiers as separate evidence**, and ranks **root causes by probability × downstream concepts blocked**. We found no prior system that combines three-tier evidence with a prerequisite Bayesian network in an offline, in-browser tool. Phrase this as "to our knowledge", not as a literature-proven gap.

---

## 7. The AI moment: correct answers are now free

### AI1. Teen ChatGPT use for schoolwork doubled (2023 to 2024)
- **Value:** **26%** of U.S. teens aged 13–17 used ChatGPT for schoolwork, up from 13% in 2023 (survey of 1,391 teens, 18 Sept–10 Oct 2024). Teens found it more acceptable for researching topics (54%) than for solving math problems (29%) or writing essays (18%).
- **URL:** https://www.pewresearch.org/short-reads/2025/01/15/about-a-quarter-of-us-teens-have-used-chatgpt-for-schoolwork-double-the-share-in-2023/
- **Status:** VERIFIED (official).

### AI2. Now more than half of teens use chatbots for schoolwork
- **Value:** **54%** of U.S. teens have used chatbots for schoolwork help, and **10% do all or most of their schoolwork with one**. 59% say students at their school use AI to cheat at least somewhat often. Survey: 1,458 teens and parents, 25 Sept–9 Oct 2025, ±3.3 pts.
- **URL:** https://www.pewresearch.org/internet/2026/02/24/how-teens-use-and-view-ai/
- **Status:** VERIFIED (official). Not directly comparable with AI1, which asked about ChatGPT only.

### AI3. Homework AI use is rising fast, and students worry about it
- **Value:** Use of AI for homework rose from **48% (May 2025) to 62% (Dec 2025)** among students from middle school through college. **67%** agree that more AI use for schoolwork will harm critical thinking, more than 10 points higher than ten months earlier. Survey: 1,214 youth aged 12–29 (RAND American Youth Panel).
- **Source:** Schwartz, H. L., & Diliberti, M. K. (2026, March 17). RAND RR-A4742-1.
- **URL:** https://www.rand.org/pubs/research_reports/RRA4742-1.html
- **Status:** VERIFIED (official).

### AI4. Universities: near-universal use
- **Value:** HEPI/Kortext (UK full-time undergraduates, polled by Savanta). **2025:** 92% use AI in some form (66% in 2024), and **88% have used generative AI for assessments** (53% in 2024); n = 1,041. **2026:** **95%** use AI and **94%** use it to support assessed work; n = 1,054, polled Dec 2025.
- **URLs:** https://www.hepi.ac.uk/reports/student-generative-ai-survey-2025/ · https://www.hepi.ac.uk/reports/student-generative-ai-survey-2026/
- **Status:** VERIFIED (official page text as indexed). The full PDFs were blocked to our fetcher.

### AI5. How students use an AI assistant
- **Value:** In about 575k anonymized student conversations, **~47% were "Direct"**: seeking answers or content with minimal engagement. Claude's responses were mostly higher-order: Creating 39.8% and Analyzing 30.2%, which raises "concerns of students outsourcing cognitive abilities to AI."
- **Source:** Anthropic (2025, April 8), *Anthropic Education Report: How university students use Claude*.
- **URL:** https://www.anthropic.com/news/anthropic-education-report-how-university-students-use-claude
- **Status:** VERIFIED (official).
- **How to use:** This is a candid look at the risk from the maker of the optional model Taproot uses. Taproot is designed so that Claude asks for reasons rather than giving answers.

### AI6. Generative AI without guardrails can harm learning (the key causal evidence)
- **Value:** In a field experiment with **nearly 1,000 Turkish high-school math students**, GPT-4 access during practice raised practice grades by **48% (GPT Base) and 127% (GPT Tutor)**. Once access was removed, **GPT Base students scored 17% lower than students who never had access.** The harm was "largely mitigated" by GPT Tutor's safeguards, especially "asking the AI tutor to provide teacher-designed hints instead of giving away answers."
- **Source:** Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *PNAS*, 122(26), e2422633122.
- **URL:** https://doi.org/10.1073/pnas.2422633122
- **Status:** VERIFIED (official abstract via RePEc and the PNAS significance statement; Crossref metadata).
- **Title note:** the 2024 SSRN working paper was titled "Generative AI Can Harm Learning". **Cite the published PNAS title above.**
- **How to use:** This is the strongest causal evidence for the AI moment. It also gives the design principle: hints and reasons, never answers.

### AI7. Do not lean on this one
- Kosmyna et al. (2025), "Your Brain on ChatGPT" (arXiv:2506.08872; 54 participants; EEG): the authors state the work is **not peer-reviewed** and its conclusions are preliminary. Mention it only with that caveat, or leave it out.

---

## 8. Privacy context for local-first design

*This is context for the write-up, not legal advice.*

- **FERPA** (20 U.S.C. § 1232g; 34 C.F.R. Part 99) protects personally identifiable information in students' education records. Schools usually share it with vendors under the "school official" exception (34 C.F.R. § 99.31(a)(1)), which requires direct control by the school and legitimate educational use. VERIFIED (official: U.S. Dept. of Education guidance, https://studentprivacy.ed.gov/faq/who-school-official-under-ferpa).
- **COPPA** (15 U.S.C. §§ 6501–6506; 16 C.F.R. Part 312) applies to operators of online services directed to children **under 13**, or with actual knowledge that they collect a child's data. Schools may consent for parents only for educational use. VERIFIED (official: FTC guidance).
- **2025 COPPA amendments:** the FTC published the amended Rule on 22 April 2025 (90 Fed. Reg. 16918). It took **effect on 23 June 2025**, with **compliance required by 22 April 2026**. The amendments update data security, retention and deletion obligations, add biometric identifiers to "personal information", and change parental-consent methods. VERIFIED (primary: https://www.govinfo.gov/content/pkg/FR-2025-04-22/html/2025-05904.htm).
- **FTC ed-tech policy statement (19 May 2022):** companies cannot make children's privacy the price of schoolwork, and data collected under school authorization may be used only for the educational service. VERIFIED (official: https://www.ftc.gov/news-events/news/press-releases/2022/05/ftc-crack-down-companies-illegally-surveil-children-learning-online).
- **Why it matters (incident):** in December 2024 attackers used a stolen credential to access PowerSchool's support portal; the account lacked multi-factor authentication. Districts reported that students' grades, medical and other data were taken. A media report put the total at **62 million students and 9.5 million teachers**, but **PowerSchool has not confirmed this figure**. VERIFIED (official, TechCrunch, 28 Jan 2025: https://techcrunch.com/2025/01/28/powerschool-begins-notifying-students-and-teachers-after-massive-data-breach/). The 62M figure is **PARTIAL**.
- **Taproot's position (accurate as built):** no accounts, no server, no analytics. Sessions live in the learner's browser storage. Teacher aggregation happens by importing files locally. No student data reaches the Taproot developers, so there is nothing to breach centrally. The optional Claude feature sends only the learner's typed explanation text, using the user's own API key. Write-up wording: "privacy by architecture, not by policy." Advise schools to keep names out of exports where possible.

---

## 9. Corrections and claims to avoid

| Do not say | Say instead | Why |
|---|---|---|
| "0.23 gain across 6,542 traditional-lecture students" | "0.23 across 14 traditional courses (2,084 students); 0.48 across 48 interactive courses (4,458)" | 6,542 is Hake's total across all 62 courses. *(Fixed in `facts.ts`.)* |
| "Three-tier tests (Treagust, 1988)" | "Two-tier tests (Treagust, 1988), extended to three tiers with a confidence rating (Hasan et al., 1999; Peşman & Eryılmaz, 2010; Caleon & Subramaniam, 2010)" | Treagust's 1988 instrument is two-tier. *Appears in `src/screens/Landing.tsx` (RESEARCH timeline "1988 · Three-tier diagnostic tests") and `docs/CONTRACTS.md` §1. These files are owned by others, so this is flagged for the manager.* |
| "GPA rose from 3.22 to 3.39 between 2016 and 2021" | "…between 2010 and 2021" | A dating error in some press coverage. |
| "ACT scores hit a record low of 19.2 in 2026" | "ACT averages have hovered around 19.2–19.5 since 2023; only 29.6% of the 2026 ACT class met the Math benchmark" | ACT calls 2026 "about the same" as 2025, the format changed, and composition shifts explain much of the decline. |
| "SAT scores keep falling" | "SAT scores fell after 2019 and are partly recovering (1045 for the class of 2026)" | Class of 2026 rose 16 points. |
| "28% of students have inflated grades" | "ACT estimates 28% of 2023–24 ACT-tested graduates had grades more than 1 SD above their test scores" | It is an imputation-based estimate, ACT-tested only. |
| "AI harms learning" | "Unguarded, answer-giving AI harmed learning in a large field experiment; a hint-only tutor mostly avoided it" | Bastani et al. is specifically about guardrails. Kestin et al. shows a well-designed tutor helps. |
| "Generative AI Can Harm Learning (PNAS)" | "Generative AI without guardrails can harm learning: Evidence from high school mathematics (PNAS, 2025)" | The published title differs from the 2024 working paper. |
| "68% of college students need remediation" | "68% of students starting at public 2-year colleges in 2003–04 took a remedial course by 2009 (40% at public 4-year)" | Give the institution type and cohort. |
| "Dunning–Kruger proves incompetent people are overconfident" | "Low performers were poorly calibrated (12th percentile, self-estimated 62nd)" | Interpretation is debated; tone. |
| Exact percentages from Clement (1982) | Qualitative description only | Not verified. |

**Searched for but not verified, so excluded from the write-up (UNVERIFIED):**
- The 1978 NAEP "estimate 12/13 + 7/8" item, with "only 24% of 13-year-olds chose 2". It is widely repeated, but no primary or official source could be located.
- "43% of the ACT class of 2023 met no benchmarks". It appears in news coverage only and was not found in ACT's own materials.
- An overall effect size for Adesope et al. (2017). It is not stated in the abstract, so only the qualitative conclusion is used (W5).
- The National Mathematics Advisory Panel's exact wording on fractions. The primary PDF was unreachable (R3).

---

## 10. Using this in the write-up and evaluation plan

**Problem significance (30%).** Lead with P1 + P2 (grades vs. tests), then P7 (only 33% ready for college math), then A7 (48% → 31%, the same gap at item level), then R1 (roots), then AI6 (why now). Keep it to one paragraph (see §0) and one figure if space allows. "Grade vs. Understanding" is the product's own reveal screen.

**Mapping from evidence to features (creativity, 25%).**
| Evidence | Taproot feature |
|---|---|
| A6, A7, M2 | Three-tier probe (answer → reason → confidence). Report shows the false positives a normal test would count as correct |
| A1, A3, R1, R7 | Root-cause diagnosis over a prerequisite graph ("fixing this unlocks 4 concepts") |
| W1, R7 (dissatisfaction) | Conflict Lab: predict before the simulation runs |
| W3, R7 (intelligible) | Bridging analogy from an anchoring intuition |
| W5 | Transfer check on fresh items |
| W4, W9 | Teach-back to Sprout, a protégé who holds the misconception; AI elicits rather than answers |
| W10, P2 | Teacher dashboard: misconception prevalence, hidden strugglers |
| §8 | Local-first, no accounts, BYO-key AI |

**Evaluation and planning hooks (20%).** These are suggestions for `docs/EVALUATION.md`, which belongs to the evaluation agent:
- **Diagnostic validity:** report the false-positive rate a one-tier score would miss, which is Taproot's version of Peşman's 48% → 31%, along with misconception recovery against simulated ground truth and calibration (a reliability diagram) of misconception posteriors.
- **Efficiency:** questions needed to reach a confident diagnosis with adaptive (expected information gain) selection versus a fixed-order baseline. CAT literature motivates the comparison.
- **Repair effect (pilot plan):** pre/post on concept-inventory-style items, reported as **Hake normalized gain** for comparability (traditional ≈ 0.23, interactive ≈ 0.48). Use refutation-text meta-analyses (g ≈ 0.37–0.41) and tutoring syntheses (d ≈ 0.66–0.79) as realistic targets. Never promise "2 sigma".
- **Transfer and retention:** delayed transfer items (W5).
- **Protégé effect:** time on task and explanation quality during teach-back (W4).
- **Equity and honesty:** state the limits of ACT and SAT samples, and that simulated students are not real classrooms.

---

## 11. References (APA 7)

*All DOIs resolved through Crossref on 9 Dec 2026.*

ACT. (2024). *2024 graduating class: Executive summary*. ACT Education Corp. https://act.org/content/dam/act/unsecured/documents/2024-act-national-grad-class-executive-summary.pdf

ACT. (2025a). *ACT-tested class of 2025 demonstrates readiness for college and career success*. https://www.act.org/content/act/en/research/services-and-resources/data-and-visualization/grad-class-database-2025.html

ACT. (2025b). *Interpreting graduating class data*. https://www.act.org/content/dam/act/unsecured/documents/interpreting-graduating-class-data-2025.pdf

ACT. (2026). *Graduating class 2026: United States*. https://www.act.org/content/dam/act/unsecured/documents/2026-grad-class-policy-report-united-states.pdf

Adesope, O. O., Trevisan, D. A., & Sundararajan, N. (2017). Rethinking the use of tests: A meta-analysis of practice testing. *Review of Educational Research, 87*(3), 659–701. https://doi.org/10.3102/0034654316689306

Almond, R. G., Mislevy, R. J., Steinberg, L. S., Yan, D., & Williamson, D. M. (2015). *Bayesian networks in educational assessment*. Springer. https://doi.org/10.1007/978-1-4939-2125-6

Anderson, D. L., Fisher, K. M., & Norman, G. J. (2002). Development and evaluation of the conceptual inventory of natural selection. *Journal of Research in Science Teaching, 39*(10), 952–978. https://doi.org/10.1002/tea.10053

Anthropic. (2025, April 8). *Anthropic education report: How university students use Claude*. https://www.anthropic.com/news/anthropic-education-report-how-university-students-use-claude

Associated Press. (2023, October 11). ACT test scores for U.S. students drop to a new 30-year low. *PBS NewsHour*. https://www.pbs.org/newshour/education/act-test-scores-for-u-s-students-drop-to-a-new-30-year-low

Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *Proceedings of the National Academy of Sciences, 122*(26), e2422633122. https://doi.org/10.1073/pnas.2422633122

Bishop, B. A., & Anderson, C. W. (1990). Student conceptions of natural selection and its role in evolution. *Journal of Research in Science Teaching, 27*(5), 415–427. https://doi.org/10.1002/tea.3660270503

Biswas, G., Leelawong, K., Schwartz, D., Vye, N., & The Teachable Agents Group at Vanderbilt. (2005). Learning by teaching: A new agent paradigm for educational software. *Applied Artificial Intelligence, 19*(3–4), 363–392. https://doi.org/10.1080/08839510590910200

Biswas, G., Segedy, J. R., & Bunchongchit, K. (2016). From design to implementation to practice a learning by teaching system: Betty's Brain. *International Journal of Artificial Intelligence in Education, 26*(1), 350–364. https://doi.org/10.1007/s40593-015-0057-9

Bjork, R. A. (1994). Memory and metamemory considerations in the training of human beings. In J. Metcalfe & A. P. Shimamura (Eds.), *Metacognition: Knowing about knowing* (pp. 185–205). MIT Press.

Bjork, R. A., Dunlosky, J., & Kornell, N. (2013). Self-regulated learning: Beliefs, techniques, and illusions. *Annual Review of Psychology, 64*, 417–444. https://doi.org/10.1146/annurev-psych-113011-143823

Caleon, I., & Subramaniam, R. (2010a). Development and application of a three-tier diagnostic test to assess secondary students' understanding of waves. *International Journal of Science Education, 32*(7), 939–961. https://doi.org/10.1080/09500690902890130

Caleon, I. S., & Subramaniam, R. (2010b). Do students know what they know and what they don't know? Using a four-tier diagnostic test to assess the nature of students' alternative conceptions. *Research in Science Education, 40*(3), 313–337. https://doi.org/10.1007/s11165-009-9122-4

Chang, H.-H., & Ying, Z. (1996). A global information approach to computerized adaptive testing. *Applied Psychological Measurement, 20*(3), 213–229. https://doi.org/10.1177/014662169602000303

Chase, C. C., Chin, D. B., Oppezzo, M. A., & Schwartz, D. L. (2009). Teachable agents and the protégé effect: Increasing the effort towards learning. *Journal of Science Education and Technology, 18*(4), 334–352. https://doi.org/10.1007/s10956-009-9180-4

Chen, X. (2016). *Remedial coursetaking at U.S. public 2- and 4-year institutions: Scope, experiences, and outcomes* (NCES 2016-405). U.S. Department of Education, National Center for Education Statistics. https://nces.ed.gov/pubs2016/2016405.pdf

Chi, M. T. H. (2005). Commonsense conceptions of emergent processes: Why some misconceptions are robust. *Journal of the Learning Sciences, 14*(2), 161–199. https://doi.org/10.1207/s15327809jls1402_1

Chi, M. T. H., Slotta, J. D., & de Leeuw, N. (1994). From things to processes: A theory of conceptual change for learning science concepts. *Learning and Instruction, 4*(1), 27–43. https://doi.org/10.1016/0959-4752(94)90017-5

Chi, M. T. H., & Wylie, R. (2014). The ICAP framework: Linking cognitive engagement to active learning outcomes. *Educational Psychologist, 49*(4), 219–243. https://doi.org/10.1080/00461520.2014.965823

Clement, J. (1982). Students' preconceptions in introductory mechanics. *American Journal of Physics, 50*(1), 66–71. https://doi.org/10.1119/1.12989

Clement, J. (1993). Using bridging analogies and anchoring intuitions to deal with students' preconceptions in physics. *Journal of Research in Science Teaching, 30*(10), 1241–1257. https://doi.org/10.1002/tea.3660301007

College Board. (2025). *SAT participation for class of 2025 surpasses 2 million test takers for first time since 2020* [Press release]. https://newsroom.collegeboard.org/sat-participation-class-2025-surpasses-2-million-test-takers-first-time-2020

Conati, C., Gertner, A., & VanLehn, K. (2002). Using Bayesian networks to manage uncertainty in student modeling. *User Modeling and User-Adapted Interaction, 12*(4), 371–417. https://doi.org/10.1023/A:1021258506583

Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction, 4*(4), 253–278. https://doi.org/10.1007/BF01099821

Crouch, C. H., & Mazur, E. (2001). Peer Instruction: Ten years of experience and results. *American Journal of Physics, 69*(9), 970–977. https://doi.org/10.1119/1.1374249

Crouch, C., Fagen, A. P., Callan, J. P., & Mazur, E. (2004). Classroom demonstrations: Learning tools or entertainment? *American Journal of Physics, 72*(6), 835–838. https://doi.org/10.1119/1.1707018

Danielson, R. W., Jacobson, N. G., Patall, E. A., Sinatra, G. M., Adesope, O. O., Kennedy, A. A. U., Bhat, B. H., Ramazan, O., Akinrotimi, B., Nketah, G., Jin, G., & Sunday, O. J. (2025). The effectiveness of refutation text in confronting scientific misconceptions: A meta-analysis. *Educational Psychologist, 60*(1), 23–47. https://doi.org/10.1080/00461520.2024.2365628

Desmarais, M. C., & Baker, R. S. J. d. (2012). A review of recent advances in learner and skill modeling in intelligent learning environments. *User Modeling and User-Adapted Interaction, 22*(1–2), 9–38. https://doi.org/10.1007/s11257-011-9106-8

Doignon, J.-P., & Falmagne, J.-C. (1985). Spaces for the assessment of knowledge. *International Journal of Man-Machine Studies, 23*(2), 175–196. https://doi.org/10.1016/S0020-7373(85)80031-6

Dunlosky, J., & Rawson, K. A. (2012). Overconfidence produces underachievement: Inaccurate self evaluations undermine students' learning and retention. *Learning and Instruction, 22*(4), 271–280. https://doi.org/10.1016/j.learninstruc.2011.08.003

Falmagne, J.-C., & Doignon, J.-P. (2011). *Learning spaces*. Springer. https://doi.org/10.1007/978-3-642-01039-2

Federal Trade Commission. (2025). Children's Online Privacy Protection Rule. *Federal Register, 90*(76), 16918–16983. https://www.govinfo.gov/content/pkg/FR-2025-04-22/html/2025-05904.htm

Fiorella, L., & Mayer, R. E. (2013). The relative benefits of learning by teaching and teaching expectancy. *Contemporary Educational Psychology, 38*(4), 281–288. https://doi.org/10.1016/j.cedpsych.2013.06.001

Freeman, J. (2025). *Student generative AI survey 2025* (HEPI Policy Note 61). Higher Education Policy Institute. https://www.hepi.ac.uk/reports/student-generative-ai-survey-2025/

Freeman, S., Eddy, S. L., McDonough, M., Smith, M. K., Okoroafor, N., Jordt, H., & Wenderoth, M. P. (2014). Active learning increases student performance in science, engineering, and mathematics. *Proceedings of the National Academy of Sciences, 111*(23), 8410–8415. https://doi.org/10.1073/pnas.1319030111

Gardner-Medwin, A. R. (1995). Confidence assessment in the teaching of basic science. *ALT-J (Research in Learning Technology), 3*(1). https://doi.org/10.1080/0968776950030113

Geman, S., & Geman, D. (1984). Stochastic relaxation, Gibbs distributions, and the Bayesian restoration of images. *IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-6*(6), 721–741. https://doi.org/10.1109/TPAMI.1984.4767596

Gregory, T. R. (2009). Understanding natural selection: Essential concepts and common misconceptions. *Evolution: Education and Outreach, 2*(2), 156–175. https://doi.org/10.1007/s12052-009-0128-1

Guzzetti, B. J., Snyder, T. E., Glass, G. V., & Gamas, W. S. (1993). Promoting conceptual change in science: A comparative meta-analysis of instructional interventions from reading education and science education. *Reading Research Quarterly, 28*(2), 116–159. https://doi.org/10.2307/747886

Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. *American Journal of Physics, 66*(1), 64–74. https://doi.org/10.1119/1.18809

Halloun, I. A., & Hestenes, D. (1985). The initial knowledge state of college physics students. *American Journal of Physics, 53*(11), 1043–1055. https://doi.org/10.1119/1.14030

Hasan, S., Bagayoko, D., & Kelley, E. L. (1999). Misconceptions and the Certainty of Response Index (CRI). *Physics Education, 34*(5), 294–299. https://doi.org/10.1088/0031-9120/34/5/304

Hestenes, D., & Halloun, I. (1995). Interpreting the Force Concept Inventory: A response to March 1995 critique by Huffman and Heller. *The Physics Teacher, 33*(8), 502. https://doi.org/10.1119/1.2344278

Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. *The Physics Teacher, 30*(3), 141–158. https://doi.org/10.1119/1.2343497

Kestin, G., Miller, K., Klales, A., Milbourne, T., & Ponti, G. (2025). AI tutoring outperforms in-class active learning: An RCT introducing a novel research-based design in an authentic educational setting. *Scientific Reports, 15*, 17458. https://doi.org/10.1038/s41598-025-97652-6

Kobayashi, K. (2019). Learning by preparing-to-teach and teaching: A meta-analysis. *Japanese Psychological Research, 61*(3), 192–203. https://doi.org/10.1111/jpr.12221

Koriat, A., & Bjork, R. A. (2005). Illusions of competence in monitoring one's knowledge during study. *Journal of Experimental Psychology: Learning, Memory, and Cognition, 31*(2), 187–194. https://doi.org/10.1037/0278-7393.31.2.187

Kosmyna, N., et al. (2025). *Your brain on ChatGPT: Accumulation of cognitive debt when using an AI assistant for essay writing task* [Preprint, not peer-reviewed]. arXiv. https://arxiv.org/abs/2506.08872

Krajc, M., & Ortmann, A. (2008). Are the unskilled really that unaware? An alternative explanation. *Journal of Economic Psychology, 29*(5), 724–738. https://doi.org/10.1016/j.joep.2007.12.006

Kruger, J., & Dunning, D. (1999). Unskilled and unaware of it: How difficulties in recognizing one's own incompetence lead to inflated self-assessments. *Journal of Personality and Social Psychology, 77*(6), 1121–1134. https://doi.org/10.1037/0022-3514.77.6.1121

Kulik, J. A., & Fletcher, J. D. (2016). Effectiveness of intelligent tutoring systems: A meta-analytic review. *Review of Educational Research, 86*(1), 42–78. https://doi.org/10.3102/0034654315581420

Lambert, C. (2012, March–April). Twilight of the lecture. *Harvard Magazine*. https://www.harvardmagazine.com/2012/02/twilight-of-the-lecture

Lindley, D. V. (1956). On a measure of the information provided by an experiment. *The Annals of Mathematical Statistics, 27*(4), 986–1005. https://doi.org/10.1214/aoms/1177728069

National Assessment Governing Board. (2022). *Nation's Report Card shows national score declines in 4th and 8th grade math and reading* [Press release]. https://nagb.gov/news-and-events/news-releases/2022/report-card-score-decline-4th-8th-grade-math-reading.html

National Assessment Governing Board. (2025a, January 29). *Nation's Report Card: Decline in reading, progress in math* [Press release]. https://www.nagb.gov/news-and-events/news-releases/2025/nations-report-card-decline-in-reading-progress-in-math.html

National Assessment Governing Board. (2025b). *Declines in 8th grade science and 12th grade math and reading* [Press release]. https://www.nagb.gov/news-and-events/news-releases/2025/declines-in-8th-grade-science-and-12th-grade-math-and-reading.html

National Assessment Governing Board. (2026, June 10). *NAEP long-term trend assessments show different trends for 9- and 13-year-olds* [Press release]. https://www.nagb.gov/news-and-events/news-releases/2026/naep-long-term-trend-assessments-show-different-trends-for-9-and-13-year-olds.html

National Center for Education Statistics. (2022). Table 311.40: Percentage of first-year undergraduate students who reported taking remedial education courses … 2003–04 through 2019–20. In *Digest of Education Statistics*. https://nces.ed.gov/programs/digest/d22/tables/dt22_311.40.asp

Nehm, R. H., & Reilly, L. (2007). Biology majors' knowledge and misconceptions of natural selection. *BioScience, 57*(3), 263–272. https://doi.org/10.1641/B570311

Pan, S. C., & Rickard, T. C. (2018). Transfer of test-enhanced learning: Meta-analytic review and synthesis. *Psychological Bulletin, 144*(7), 710–756. https://doi.org/10.1037/bul0000151

Peşman, H. (2005). *Development of a three-tier test to assess ninth grade students' misconceptions about simple electric circuits* [Master's thesis, Middle East Technical University]. https://open.metu.edu.tr/bitstream/handle/11511/15572/index.pdf

Peşman, H., & Eryılmaz, A. (2010). Development of a three-tier test to assess misconceptions about simple electric circuits. *The Journal of Educational Research, 103*(3), 208–222. https://doi.org/10.1080/00220670903383002

Pew Research Center. (2025, January 15). *About a quarter of U.S. teens have used ChatGPT for schoolwork – double the share in 2023*. https://www.pewresearch.org/short-reads/2025/01/15/about-a-quarter-of-us-teens-have-used-chatgpt-for-schoolwork-double-the-share-in-2023/

Pew Research Center. (2026, February 24). *How teens use and view AI*. https://www.pewresearch.org/internet/2026/02/24/how-teens-use-and-view-ai/

Posner, G. J., Strike, K. A., Hewson, P. W., & Gertzog, W. A. (1982). Accommodation of a scientific conception: Toward a theory of conceptual change. *Science Education, 66*(2), 211–227. https://doi.org/10.1002/sce.3730660207

Rittle-Johnson, B., Siegler, R. S., & Alibali, M. W. (2001). Developing conceptual understanding and procedural skill in mathematics: An iterative process. *Journal of Educational Psychology, 93*(2), 346–362. https://doi.org/10.1037/0022-0663.93.2.346

Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x

Roscoe, R. D., & Chi, M. T. H. (2007). Understanding tutor learning: Knowledge-building and knowledge-telling in peer tutors' explanations and questions. *Review of Educational Research, 77*(4), 534–574. https://doi.org/10.3102/0034654307309920

Sadler, P. M., Sonnert, G., Coyle, H. P., Cook-Smith, N., & Miller, J. L. (2013). The influence of teachers' knowledge on student learning in middle school physical science classrooms. *American Educational Research Journal, 50*(5), 1020–1049. https://doi.org/10.3102/0002831213477680

Sanchez, E. I. (2026). *High school grade inflation and academically discrepant college readiness indicators* (ACT Research Report R2514). ACT Education Corp. https://www.act.org/content/dam/act/unsecured/documents/r2514-high-school-grade-inflation-and-academically-discrepant-college-readiness-indicators-2026-07.pdf

Sanchez, E., & Moore, R. (2022). *Grade inflation continues to grow in the past decade* (ACT Research Report R2134). ACT, Inc. https://www.act.org/content/dam/act/unsecured/documents/2022/R2134-Grade-Inflation-Continues-to-Grow-in-the-Past-Decade-Final-Accessible.pdf

Schroeder, N. L., & Kucera, A. C. (2022). Refutation text facilitates learning: A meta-analysis of between-subjects experiments. *Educational Psychology Review, 34*(2), 957–987. https://doi.org/10.1007/s10648-021-09656-z

Schwartz, H. L., & Diliberti, M. K. (2026). *More students use AI for homework, and more believe it harms critical thinking* (RR-A4742-1). RAND Corporation. https://www.rand.org/pubs/research_reports/RRA4742-1.html

Siegler, R., Carpenter, T., Fennell, F., Geary, D., Lewis, J., Okamoto, Y., Thompson, L., & Wray, J. (2010). *Developing effective fractions instruction for kindergarten through 8th grade: A practice guide* (NCEE 2010-4039). National Center for Education Evaluation and Regional Assistance, Institute of Education Sciences, U.S. Department of Education. https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/fractions_pg_093010.pdf

Siegler, R. S., Duncan, G. J., Davis-Kean, P. E., Duckworth, K., Claessens, A., Engel, M., Susperreguy, M. I., & Chen, M. (2012). Early predictors of high school mathematics achievement. *Psychological Science, 23*(7), 691–697. https://doi.org/10.1177/0956797612440101

Stephenson, R., & Armstrong, C. (2026). *Student generative artificial intelligence survey 2026* (HEPI Report 199). Higher Education Policy Institute. https://www.hepi.ac.uk/reports/student-generative-ai-survey-2026/

TechCrunch. (2025, January 28). *PowerSchool begins notifying students and teachers after massive data breach*. https://techcrunch.com/2025/01/28/powerschool-begins-notifying-students-and-teachers-after-massive-data-breach/

Tippett, C. D. (2010). Refutation text in science education: A review of two decades of research. *International Journal of Science and Mathematics Education, 8*(6), 951–970. https://doi.org/10.1007/s10763-010-9203-x

Treagust, D. F. (1988). Development and use of diagnostic tests to evaluate students' misconceptions in science. *International Journal of Science Education, 10*(2), 159–169. https://doi.org/10.1080/0950069880100204

U.S. Department of Education, Student Privacy Policy Office. (n.d.). *Who is a "school official" under FERPA?* https://studentprivacy.ed.gov/faq/who-school-official-under-ferpa

VanLehn, K. (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. *Educational Psychologist, 46*(4), 197–221. https://doi.org/10.1080/00461520.2011.611369

Vosniadou, S. (1994). Capturing and modeling the process of conceptual change. *Learning and Instruction, 4*(1), 45–69. https://doi.org/10.1016/0959-4752(94)90018-3

Vosniadou, S., & Brewer, W. F. (1992). Mental models of the earth: A study of conceptual change in childhood. *Cognitive Psychology, 24*(4), 535–585. https://doi.org/10.1016/0010-0285(92)90018-W

Weiss, D. J., & Kingsbury, G. G. (1984). Application of computerized adaptive testing to educational problems. *Journal of Educational Measurement, 21*(4), 361–375. https://doi.org/10.1111/j.1745-3984.1984.tb01040.x

White, R. T., & Gunstone, R. F. (1992). *Probing understanding*. Falmer Press.
