# Taproot — demo video script (≈3 minutes)

This is the narration used for the generated demo video (`npm run video`; see `scripts/demo-video/`).
You can also record your own voice-over over the silent capture using the same beats.
Numbers marked ⟨…⟩ are read from the screen at recording time so they always match the sample report.

| # | Screen | Narration |
|---|---|---|
| 1 | **Landing** — hero, slow push-in on the plant and its glowing red root | Grades show the leaves. Taproot finds the roots. Between 2010 and 2021, the average grades of ACT-tested students went up, while their test scores went down. A report card counts right answers. It can't see *why* a student got there. |
| 2 | **Landing** — "two students, same score" demo; reveal their reasons | Here are two students with the same right answer. One understands. The other chose it for a reason that doesn't hold up: a misconception. A normal test marks them both correct. Taproot doesn't. |
| 3 | **Diagnose → Forces & Motion** — answer two questions: answer, reason, confidence | Every Taproot question asks three things: your answer, your reason, and how sure you are. After each answer, a Bayesian network over a map of prerequisite concepts updates what it believes, and picks the question that will tell it the most next. A diagnosis takes at most twelve questions. |
| 4 | **Sample report** — Grade vs. Understanding, then the Taproot tree, then root cause #1 | Then comes the reveal. A traditional test would give this learner ⟨grade⟩. Taproot finds they understand ⟨understanding⟩, because ⟨n⟩ of their correct answers rested on misconceptions. The taproot tree draws foundations as roots underground and advanced ideas above, and marks the misconception rotting a root, ranked by how much it holds back. |
| 5 | **Repair → Conflict Lab "One shove on perfect ice"** — predict "slows down", run it, compare | To repair a root, Taproot doesn't lecture. It runs a conflict lab. Predict what happens to a puck shoved across perfectly frictionless ice. Many people say it slows down and stops. Run it, and it never does. That surprise is where ideas change. A bridging analogy and fresh transfer questions make it stick. |
| 6 | **Teach Sprout** — type two explanations, Sprout grows and flowers | Finally, the learner teaches Sprout, a curious seedling who still believes the misconception. Sprout only grows when the learner explains the key ideas. Here the AI asks, and the learner does the thinking. It runs fully offline, or with Claude if you add your own key. |
| 7 | **For teachers** — class scatter, hidden strugglers, smart groups | Teachers see the whole class: grade against understanding for every student, the hidden strugglers a gradebook misses, and ready-made groups, each with a fifteen-minute lesson for its root. |
| 8 | **How it works** — evaluation charts, then back to the landing hero | We tested the engine on nine hundred simulated learners whose hidden misconceptions we knew. Its top-ranked root cause was right ninety-four percent of the time. Next comes a classroom pilot. Taproot runs entirely in the browser, with no accounts and no tracking. Grades show the leaves. Taproot finds the roots. |

**Facts behind the narration** (all in `docs/RESEARCH.md` / `docs/EVALUATION.md`): ACT-tested GPA 3.22 → 3.39 (2010–2021) while the mean ACT fell 21.0 → 20.3 (Sanchez & Moore, 2022); 300 simulated learners × 3 subjects; top-1 root-cause accuracy 94%.
