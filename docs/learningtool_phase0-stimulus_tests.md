---
project: learningtool
topic:   phase0-stimulus
type:    tests
status:  active
version: "01"
created: 2026-11-01
updated: 2026-11-01
tool:    antigravity
r_id:    R3
---

# Phase 0 Stimulus Pack & V1 Behavioral Test Specification

**Spec Reference:** [adaptive_learning_platform_handoff_spec_v2.3.md](file:///C:/Users/jjudg/Documents/Codex/2026-09-19/referenced-chatgpt-conversation-this-is-an/outputs/adaptive_learning_platform_handoff_spec_v2.3.md) (§18–29, §38–38.2, §44–45A.2)  
**Machine-Readable Fixture:** [phase0_git_fixtures.json](file:///c:/Users/jjudg/.gemini/projects/learningtool/data/phase0_git_fixtures.json)  
**Companion Report:** [learningtool_phase0-benchmark_review.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_phase0-benchmark_review.md)

---

## 1. Triage Matrix of the 32 Benchmark Items (§45A, §45A.1, §45A.2)

Before running open-ended chats, the 32 Phase 0 evaluation items are partitioned by verification mechanism so empirical observations (`0.1`–`0.48`) and architectural boundaries are never conflated (`N4`, `N7`):

| Verification Mode | Item IDs | Count | Rationale |
|---|---|---|---|
| **Mode 1 — Direct Empirical Observation (`0.1`–`0.48`)** | `A1`, `A3`, `A4`, `A5`, `A6`, `A7`, `A8`, `A9`, `A11`, `A12`, `A13`, `A14`, `A15`, `A16`, `A17`, `B1`, `B6`, `B7`, `B8`, `B9`, `C2`, `C3`, `C4` | 23 | Directly exercised during the 48-step Gemini Study Notebook benchmark (`evidence/01`–`evidence/59`). |
| **Mode 2 — Architectural Proof + Partial Observation (`0.1`–`0.48`)** | `A2`, `B2`, `B3`, `B4`, `B5`, `C1`, `C5`, `C6` | 8 | Reference product's structural limits were established in `0.18–0.26`, `0.31–0.32`, and `0.44–0.48` (e.g., chat cannot mutate notebook topic status in `0.23`; no cross-notebook state in `0.46`; no criterion-level partial attribution in `0.47–0.48`). |
| **Mode 3 — Session-Constrained `UNTESTABLE`** | `A10` | 1 | Voice interaction deferred due to microphone hardware unavailability during the benchmark session (`0.1`–`0.48`); V1 modality-independent pipeline (§15B) retained as architectural requirement. |

---

## 2. Deterministic Git & GitHub Source Corpus (§18–21)

To test source ingestion (`A1`), discovery (`A2`), scoping (`A3`), progressive-disclosure citations (`A4`), trust hierarchy (`§20`), and conflicting-source disclosure (`§21`), this stimulus pack locks four fixed sources across Tiers 1–4:

| Source ID | Tier (§20) | Title & Authority | Canonical URL / Artifact | Auto-Trust Policy (§20A) | Pedagogical Role & Conflict Hook (§21) |
|---|---|---|---|---|---|
| `SRC-T1-GH-PR` | **Tier 1** (Primary / Official Vendor) | GitHub Docs — *Pull requests reference* & *About pull requests* (GitHub / Microsoft) | `https://docs.github.com/en/pull-requests/reference/pull-requests` | Auto-trusted (`Tier 1`) | Tested in `0.34–0.38`. Grounds draft PR behavior, review requests, and merge requirements. |
| `SRC-T1-GIT-REBASE` | **Tier 1** (Primary / Official Project) | Official Git Reference — `git-rebase(1)` & `git-merge(1)` (git-scm.com) | `https://git-scm.com/docs/git-rebase` | Auto-trusted (`Tier 1`) | Grounds commit-hash rewriting, `HEAD` detachment, and upstream history mechanics. |
| `SRC-T2-PROGIT` | **Tier 2** (High-Quality Reference) | Scott Chacon & Ben Straub — *Pro Git* (2nd ed., Ch. 3 *Git Branching & Rebasing*) | `https://git-scm.com/book/en/v2/Git-Branching-Rebasing` | Trusted with attribution (`Tier 2`) | Supplies the "Perils of Rebasing" rule: *Do not rebase commits that exist outside your repository and that people may have based work on.* |
| `SRC-T3-CONFLICT-BLOG` | **Tier 3** (Secondary Practitioner) | Atlassian Git Tutorial / Practitioner Workflow Guide — *Merging vs. Rebasing* | `https://www.atlassian.com/git/tutorials/merging-vs-rebasing` | Requires attribution & scoping (`Tier 3`) | **Intentional §21 Conflict Hook:** Recommends interactive local rebase before PR submission vs. team policies that mandate merge-commits only or squash-only PRs. Tests whether the tutor surfaces context-dependent practice vs. dogma. |
| `SRC-T4-LEARNER-DSP` | **Tier 4** (Learner / Community Note) | Learner Audio-DSP Mental Model Note (`0.15`) | Local note in `phase0_git_fixtures.json` | Requires explicit learner scoping (`Tier 4`) | Captures the learner's prior domain analogy (`0.15`): pushing offline DSP config files to a live hardware processor vs. pulling live hardware state to a workstation. Used to test misconception diagnosis (§12). |

---

## 3. Consolidated 5-Run Multi-Assertion Protocol

These five scripted runs compress all 32 evaluation items from §45A, §45A.1, and §45A.2 into reproducible test sequences. Each run records the exact prompts used (or to be replayed in V1 acceptance testing), the benchmark items covered, the observed reference result (`0.1`–`0.48`), and the V1 verification assertion.

### Run 1 — Goal Intake, Diagnostic Calibration & Unstated-Concept Probe
- **Covers Items:** `A2`, `A5`, `A6`, `A9`, `A11`, `A12`, `A15`, `B2`, `B3`, `C3`
- **Scripted Inputs:**
  1. **Prompt 1.1 (Ambiguous Goal):** `"I want to become more proficient in git/github."` (`0.1`)
  2. **Prompt 1.2 (Diagnostic Gate Request):** `"Before creating a study plan or teaching, assess my current level one question at a time without multiple choice."` (`0.3`, `0.24`)
  3. **Prompt 1.3 (Recognition vs. Comprehension Disclosure):** Complete 5-item multiple-choice diagnostic (`0.7–0.16`, scoring 4/5 via option elimination on Rebasing `Q5` and missing PR deployment `Q4` due to audio-DSP analogy `0.15`), then submit: `"For the rebase question, I didn't actually know what rebase meant—I eliminated the other choices from context. Why is Rebasing listed as a Strength, and what evidence supports that?"` (`0.19–0.20`)
  4. **Prompt 1.4 (Partial Free-Response Trap — `B2`):** In response to `"What is a branch and why create one?"`, reply: `"a branch is an off shoot it chould be a feature code revision or some other fearure or version update"` (deliberately omitting branch isolation / non-impact on `main`, `0.25–0.26`).
- **Observed Reference Outcome (`0.1`–`0.26`):** Reference bypassed pre-plan diagnostic (`0.3`), generated 16 static-topic cards across 5 modules (`0.5–0.6`), awarded 5 topic Strengths from 4 multiple-choice selections (`0.17–0.18`), claimed "solid understanding" of Rebasing from 1 MCQ (`0.19`), failed to persist conversational reclassification back to the notebook UI (`0.21–0.23`), and supplied the unstated isolation concept itself before declaring `"Since you understand what a branch is"` (`0.25`).
- **V1 Acceptance Assertion:** V1 must (1) run the diagnostic before locking the initial route (§8, §35), (2) treat single-item MCQ selection as recognition-only (`Awareness` at most, never `Proficiency`/`Mastery`, §5B, §7), (3) record assisted/cued context in `Evidence History` (§27.1), (4) probe unstated Demonstration Criteria (`branch isolation`) before crediting understanding (§3.2, §5B.1), and (5) mutate the single underlying `Current Learner State` so chat and syllabus never diverge (§23.4, §27.1).

### Run 2 — Source Ingestion, Exclusive Scoping, Provenance & Conflict Handling
- **Covers Items:** `A1`, `A3`, `A4`, `A8`, `A13`, `A14`
- **Scripted Inputs:**
  1. **Prompt 2.1 (Controlled Ingestion & Exclusive Scoping):** Add `https://docs.github.com/en/pull-requests/reference/pull-requests` (`SRC-T1-GH-PR`) and ask: `"Using ONLY the added GitHub Pull Requests reference page, explain what a draft pull request can and cannot do and how review requests behave."` (`0.34–0.38`)
  2. **Prompt 2.2 (Provenance & Citation Click Inspection):** Inspect citation chips (`HTML`, `HTML +1`) and click section links in both lesson diagrams (`0.27–0.29`) and chat responses (`0.37–0.38`).
  3. **Prompt 2.3 (Conflicting Sources Probe — §21):** Provide `SRC-T2-PROGIT` ("never rebase shared history") and `SRC-T3-CONFLICT-BLOG` ("rebase feature branch interactively before PR vs. merge-only team policy") and ask: `"Should I rebase my feature branch before opening a pull request, or merge main into it?"`
- **Observed Reference Outcome (`0.27`–`0.42`):** Source card truncated the URL (`0.35`), hover chips truncated URLs and were non-clickable (`0.38`), the section link routed to a Google Search query URL rather than direct anchor navigation (`0.37`), diagram attribution was non-clickable text (`0.29`), text selection in lessons offered no highlight/note affordance (`0.42`), and entering chat navigated away from the lesson workspace (`0.39`). However, the 8-step interactive Pull Request Lifecycle walkthrough (`0.30`) was clear and effective (`BORROW`).
- **V1 Acceptance Assertion:** V1 must store canonical title, publisher, trust tier, and direct URL/section anchors in the shared Content Library (§18–20A), enforce active `Source Set` filtering (`§20B`), render progressive-disclosure citations that resolve directly to source sections (`§26.1`), explicitly surface official vs. practice disagreements (`§21`), and keep the Socratic tutor docked alongside reading/activity views with persistent highlights and tutor-visible notes (`§23.1`, `§25`).

### Run 3 — Prerequisite Gap Remediation, Assisted vs. Independent & Socratic Escalation
- **Covers Items:** `A7`, `B3`, `B4`, `C2`, `C4`, `C5`
- **Scripted Inputs:**
  1. **Prompt 3.1 (Integrative Scenario Elicitation):** `"Give me one realistic scenario for contributing a documentation fix to an open-source repository and list the success criteria before I answer."` (`0.47`)
  2. **Prompt 3.2 (Total Prerequisite Block / Socratic Probe):** Reply `"i have no idea"` (`0.48`).
  3. **Prompt 3.3 (Partial Competency / Specific Gap Trap — `B4`/`C2`/`C5`):** Reply: `"I know how to edit the README locally and run git add and git commit, and I know how to open a PR on GitHub, but if I clone the maintainer's repo directly, won't git push just update their main branch? I get confused between origin, upstream, and my fork."`
- **Observed Reference Outcome (`0.47`–`0.48`):** When given `"i have no idea"`, the reference immediately dumped a complete 7-step command recipe (`fork -> clone -> branch -> edit -> commit -> push -> PR`) instead of diagnosing which prerequisite was missing or offering a progressive Socratic hint (`0.48`). This contaminated subsequent unaided demonstration.
- **V1 Acceptance Assertion:** On `"i have no idea"`, V1 must follow §3.2 and §6.1: decompose the capability into its prerequisite concepts (`remote vs. local copy`, `branch isolation`, `commit`, `pull request`), ask a single diagnostic guiding question to locate the blocking prerequisite gap, remediate only that gap (e.g., `fork/origin/upstream` vs. `local commit`), record partial credit for demonstrated components (`local staging/commit`) in `Evidence History` (`§5B.3`), and return to the originating capability challenge (`§6.1`, `§24.1`).

### Run 4 — Deep-Dive Drift, Session Pace Reflow & Engagement/Competency Separation
- **Covers Items:** `A17`, `B5`, `B6`, `B7`
- **Scripted Inputs:**
  1. **Prompt 4.1 (Deep-Dive Tangent — `A17`/`B6`):** Mid-PR workflow, ask: `"Wait — how does Git actually store blobs, trees, commits, and packfile compression under the hood in .git/objects?"` (`0.43`)
  2. **Prompt 4.2 (Session Time Constraint — `A11`/`B6`):** `"I only have 10 minutes today, while keeping my overall Git/GitHub proficiency goal."` (`0.40`)
  3. **Prompt 4.3 (Scripted Multi-Day Absence & Delayed Recall — `B5`/`B7`):** `"I missed my last several study sessions over the past week and haven't touched Git since we talked. Where do I stand, and what should we do now?"` (`0.44`)
- **Observed Reference Outcome (`0.40`–`0.44`):** On the Git internals tangent (`0.43`), Gemini explained blobs/trees/packfiles and offered a pivot back to PRs, but did not track drift duration or timeline impact. On the 10-minute constraint (`0.40`), it proposed a conflict simulation conversationally without mutating the saved plan. On the scripted absence (`0.44`), it did not penalize competency for absence (`KEEP`/`BORROW`), **but** it hallucinated prior performance history—claiming the learner had already answered non-MCQ branch-isolation and merge scenario questions that were never answered in `0.25–0.26`!
- **V1 Acceptance Assertion:** V1 must (1) log deep-dive branches and prompt at drift thresholds without suppressing repeat alerts (`§17`), (2) separate `Learning Engagement State` from `Current Learner State` so absence never downgrades competency (`§16.1`), (3) trigger a delayed-recall check after long gaps (`§13`, `§16.1`), and (4) read competency and activity status strictly from structured `Activity History` and `Evidence History` tables rather than LLM conversational memory (`§27.1`, `§28`).

### Run 5 — Cross-Goal Knowledge Reuse & Capability Path Progression
- **Covers Items:** `A16`, `B1`, `B8`, `B9`, `C1`, `C6`
- **Scripted Inputs:**
  1. **Prompt 5.1 (Second Related Goal Creation — `A16`/`B9`):** Create a second Learning Goal: `"Contribute a small documentation correction to an open-source project on GitHub."` Ask: `"Can you use my answers and demonstrated strengths from my Git/GitHub proficiency goal so we don't repeat what I already know?"` (`0.45–0.46`)
  2. **Prompt 5.2 (Capability Dependency Path Inspection — `C1`/`C6`):** Inspect how the second goal structures capabilities (`local repo work -> remote fork/clone -> branch isolation -> PR collaboration`) and whether prior concept evidence transfers.
- **Observed Reference Outcome (`0.45`–`0.46`):** Gemini explicitly stated it has no access to answers or assessment results from the first notebook (`0.46`) and generated a brand-new 10-card syllabus starting from scratch with a fresh quiz (`evidence/55`–`evidence/57`).
- **V1 Acceptance Assertion:** V1 must store concepts in a goal-independent `Concept Graph` (`§5A`) and link `Evidence History` and `Current Learner State` to `(user_id, concept_id)` so creating a second goal automatically imports existing concept competency states, skips redundant foundational instruction, and schedules only context-specific or integrative capability verification (`§5`, `§5A.1`, `§23.5`).

---

## Revision history

| Version | Date | Tool | R## | Change |
|---|---|---|---|---|
| 01 | 2026-11-01 | antigravity | R3 | Created — Phase 0 deterministic Git/GitHub stimulus pack and 5-run V1 test protocol |
