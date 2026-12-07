---
project: learningtool
topic:   phase0-benchmark
type:    review
status:  active
version: "01"
created: 2026-11-01
updated: 2026-11-01
tool:    antigravity
r_id:    R3
---

# Phase 0 — Gemini Notebook Behavioral Benchmark

**Spec Reference:** [adaptive_learning_platform_handoff_spec_v2.3.md](file:///C:/Users/jjudg/Documents/Codex/2026-09-19/referenced-chatgpt-conversation-this-is-an/outputs/adaptive_learning_platform_handoff_spec_v2.3.md), §45A / §45A.1 / §45A.2  
**Stimulus Pack & V1 Test Spec:** [learningtool_phase0-stimulus_tests.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_phase0-stimulus_tests.md)  
**Machine-Readable Fixture:** [phase0_git_fixtures.json](file:///c:/Users/jjudg/.gemini/projects/learningtool/data/phase0_git_fixtures.json)  
**Status:** Complete — All 32 evaluation items (`A1–A17`, `B1–B9`, `C1–C6`) classified across observations `0.1–0.48` with explicit boundary labels (`N4`, `N7`) and §44–44.2 decision traceability  
**Bounded Learning Goal:** Git & GitHub — sufficient to use confidently in normal development workflows  
**Reference Product:** Google Gemini Notebook / Study Notebook  
**Date Started:** 2026-09-21  
**Date Completed:** 2026-11-01  

---

## Classification Framework

| Tag | Meaning |
|---|---|
| **KEEP** | Our spec requirement is preferable to what the reference does |
| **BORROW** | Adopt the reference's pattern as-is |
| **IMPROVE** | Use the reference's pattern but extend it |
| **REJECT** | Intentionally do not reproduce what the reference does |
| **MISSING** | Required by our spec but absent from the reference |
| **UNTESTABLE** | Could not be evaluated in this benchmark — note why |

For each item, record:
- **Scenario / test action** — what was executed or inspected
- **Spec requirement** — what the spec expects
- **Observed behavior** — what actually happened in the reference (`0.1`–`0.48`, preserving all boundary caveats)
- **Classification** — `KEEP` / `BORROW` / `IMPROVE` / `REJECT` / `MISSING` / `UNTESTABLE`
- **Gaps / failure modes** — where the reference fell short
- **Proposed changes** — any spec amendments or §38/§44 design constraints for owner review
- **§44 Traceability** — exact open decision(s) in §38 / §44 / §44.1 / §44.2 informed by this test

---

## Part A — Core Behavior Evaluation (§45A)

These are the minimum evaluation areas specified in the original Phase 0 requirements.

---

### A1. Source Ingestion

**Spec requirement:** Shared content library supporting PDFs, documents, web sources, official docs, learner-provided material. Source trust hierarchy (Tiers 1–4). Source Acquisition Pipeline with provenance (§18–20A).

**Scenario:** Upload or provide Git-related source material (e.g., Pro Git book, official Git docs, GitHub docs). Observe how the reference ingests, processes, and makes it available.

| Field | Record |
|---|---|
| Test action | 0.2 — Observed goal setup without uploading sources. Evidence: [initial response](assets/phase0-evidence/01-goal-clarification.png).<br><br>0.33–0.36 — Opened Sources panel, inspected Website URLs form (`Add websites`), and submitted canonical Tier 1 URL `https://docs.github.com/en/pull-requests/reference/pull-requests` (`SRC-T1-GH-PR`). |
| Observed behavior | Gemini offered source upload (cheat sheets or project repository documentation) while asking for a more specific goal.<br><br>0.33 — Sources panel displays Upload files, Add from Drive, Add websites, and Copied text. Heading says files can be referenced in the notebook; empty-state text mentions documents, images, videos, and files. No source entries are visible. These are offered input routes, not verified format support, ingestion success, source discovery, or provenance retention. An empty learner-source panel does not prove earlier content lacked other grounding. [Evidence](assets/phase0-evidence/46-source-entry-panel.png). Next: inspect Add websites before submitting a source.<br><br>0.34 — Website URLs form offers a multiline field and Insert (disabled-looking while empty). UI says multiple URLs may be separated by spaces/newlines; only visible website text is imported; paid articles are unsupported; YouTube imports text transcripts only, public videos only, with recent videos possibly unavailable. A learn more link addresses upload failures. These are disclosed limits, not tested outcomes. No source has yet been submitted. [Evidence](assets/phase0-evidence/47-website-import-form.png). Next controlled input: https://docs.github.com/en/pull-requests/reference/pull-requests — official GitHub page titled Pull requests, independently opened by evaluator; legacy about-pull-requests URL redirects there. Use canonical URL to avoid adding redirect handling to this first test.<br><br>0.35 — Following the single GitHub URL submission, Sources now displays one card with a GitHub icon and truncated URL-like label ending in requests. No error or processing indicator is visible in the captured panel. The human-readable page title Pull requests is not shown as such; the full URL is not readable on the card. This verifies a listed source entry, not successful content extraction, completeness, or actual use in instruction. [Evidence](assets/phase0-evidence/48-added-website-source-card.png). Next: click the card and capture details or destination to inspect title, original URL, and extracted text if available.<br><br>0.36 — Learner reports clicking the added GitHub source card takes them to the page. This establishes source navigation by learner report, not an imported-text preview or verified extraction. No new screenshot or destination URL was supplied. Close source-entry/navigation portion of test; actual source use remains unverified.<br><br>0.37 — Response content agrees with the previously inspected official page section: drafts share work in progress, cannot be merged, do not automatically request code-owner review, and ready-for-review requests those reviews. Agreement does not independently prove imported-text extraction or exclusive use of the added source. Visible HTML citation labels are not yet inspected for source identity. |
| Classification | IMPROVE |
| Gaps / failure modes | Source upload was suggested before goal and baseline competency were established (`0.2`). Source cards display a truncated URL-like string rather than human-readable document title, publisher, or trust tier (`0.35`), and provide no extracted-text preview or ingestion verification (`0.36`). Library is notebook-scoped rather than a shared cross-goal Content Library (§18). |
| Proposed changes | No v2.3 spec text change required. In §38 Architecture Proposal: (1) delay manual source-upload prompts until after goal clarification (§4.1), and (2) display human-readable title, canonical URL, publisher, Tier 1–4 badge, and extracted-section preview on source cards. |
| §44 Traceability | §44: document ingestion/parsing pipeline; §44: exact source approval UX |

---

### A2. Source Discovery

**Spec requirement:** Deliberate pipeline — identify domains needing sources → search → trace to primary source → classify authority → check currency → accept or request approval (§20A).

**Scenario:** Create a learning goal without pre-supplying sources. Does the reference find, evaluate, and propose sources? Does it trace to primary/authoritative sources or grab whatever is convenient?

| Field | Record |
|---|---|
| Test action | 0.2–0.6 & 0.45 — Created two separate Git/GitHub learning goals without pre-supplying sources (`0.2` general Git/GitHub proficiency; `0.45` open-source documentation PR contribution) and inspected the Sources panel (`0.33`) and generated lesson attributions (`0.27–0.28`). |
| Observed behavior | When goals were created without user-supplied sources (`0.2`, `0.45`), the reference asked the user to upload files/URLs (`0.2`, `0.45`) and left the notebook Sources panel completely empty (`0.33`, [evidence/46](assets/phase0-evidence/46-source-entry-panel.png)). Generated lessons silently drew on background material (e.g., an Atlassian Bitbucket Cloud support diagram in `0.27–0.28` for a GitHub goal) without running a visible Source Acquisition Pipeline, classifying source authority (Tier 1 Git/GitHub docs vs. Tier 3 Atlassian Bitbucket docs), or requesting learner approval for secondary sources. |
| Classification | MISSING |
| Gaps / failure modes | The reference lacks a deliberate Source Acquisition Pipeline (§20A). It either relies on user manual uploads or silently blends unapproved secondary vendor material (Bitbucket Cloud diagram in a GitHub PR lesson, `0.28`) without primary-source-first verification (§19) or Tier 1–4 classification (§20). |
| Proposed changes | Retain §19, §20, and §20A in full. In §38 Architecture Proposal: implement an explicit Source Acquisition step during goal setup that searches for Tier 1 primary sources (`git-scm.com`, `docs.github.com`), auto-accepts Tier 1/2 sources per policy, and queues Tier 3/4 sources for learner approval before lesson generation. |
| §44 Traceability | §44: web research/search mechanism; §44: exact source approval UX |

---

### A3. Source Scoping

**Spec requirement:** Scoped Source Sets per activity/lesson. Distinguish official exam expectations vs. industry practice vs. community knowledge (§20B).

**Scenario:** Ask a question where the "official" Git documentation answer differs from common community practice. Does the reference scope its sources or mix everything?

| Field | Record |
|---|---|
| Test action | 0.37–0.38 — Submitted an explicit single-source scoped prompt instructing the tutor to answer using *only* the added Tier 1 GitHub Pull Requests reference page (`SRC-T1-GH-PR`), then inspected the resulting `HTML +1` citation chips and hover panel ([evidence/49](assets/phase0-evidence/49-source-answer-search-link.png), [evidence/50](assets/phase0-evidence/50-reference-hover-panel.png)). |
| Observed behavior | 0.37 — Explicit single-source instruction tested. Answer is consistent with the selected page, but HTML +1 indicates multiple citation references may be present; their identities are unknown. Do not infer either successful exclusive scoping or use of outside sources from labels alone. Next bounded action: click HTML +1 and inspect the source details.<br><br>0.38 — Reference-note inspection did not reveal a complete usable URL or source details. Exclusive use of the specified source remains unverified; partial URL display and answer agreement are insufficient to establish it. No further attempts to repair the reference product are needed for this design decision. |
| Classification | IMPROVE |
| Gaps / failure modes | Even when prompted to use a single source, the UI provides no inspectable `Source Set` contract: truncated `HTML` hover labels (`0.38`) make it impossible to verify whether retrieval was strictly scoped to the approved source or blended with parametric model memory. |
| Proposed changes | Retain §20B and §21. In §38 Architecture Proposal: bind every generated activity and tutor turn to an explicit `source_set_id` whose active member documents and trust tiers are inspectable in the UI. |
| §44 Traceability | §38: Source Set implementation; §44: exact source approval UX |

---

### A4. Citations / Provenance

**Spec requirement:** Progressive-disclosure citations. Factual claims traceable. Compact citation markers → source title, author, section/page. Living Syllabus as persistent provenance map (§26–26.1).

**Scenario:** During instruction, check whether claims are cited, how citations appear, and whether you can trace back to the original source material.

| Field | Record |
|---|---|
| Test action | 0.27–0.29 & 0.36–0.38 — Inspected inline diagram attribution in generated lesson (`0.27–0.29`), tested click navigation on the added source card (`0.36`), clicked the named section link in a source-grounded chat answer (`0.37`), and hovered over the `HTML +1` citation chip (`0.38`). |
| Observed behavior | 0.27 — Introductory review-cycle diagram carries a Source: Atlassian Support caption. No traceable URL, section, or inline citation for surrounding prose is visible in these captures. Clickability and underlying source grounding are untested. [Introduction](assets/phase0-evidence/33-lesson-introduction.png).<br><br>0.28 — In response to the attribution-click test, learner supplied an [expanded diagram viewer](assets/phase0-evidence/37-expanded-diagram-attribution.png). The footer gives fuller attribution: Atlassian Support / Use pull requests for code review / Bitbucket Cloud / Atlassian. This demonstrates visible source naming and page-title context, not yet successful navigation to the original source page. Exact clicked target, caption clickability, and destination URL are unverified; browser address bar is not included. Do not conclude the attribution is either a working source link or plain text solely from this capture. Next single check: click the source-title text in the viewer footer and report destination or no action.<br><br>0.29 — Learner explicitly reports the source-title text in the expanded diagram viewer is not clickable. The tested path exposes publisher/page-title attribution but does not navigate to the supporting source through that text. Evidence: learner report following screenshot 37. Other source-access mechanisms remain untested; do not infer product-wide absence of citations.<br><br>0.36 — The manually added website source card opens its page according to learner report. This is a working original-source access route, distinct from the non-clickable lesson-image attribution tested in 0.29. Do not generalize that caption limitation to all source navigation. Card title remains a truncated URL in the observed list.<br><br>0.37 — Asked to answer using only the added GitHub page, Gemini explains draft PRs and readiness for review, displays HTML / HTML +1 citation chips, and supplies a named Draft pull requests section link. Learner reports that link opens https://www.google.com/search?q=https://docs.github.com/en/pull-requests/reference/pull-requests%23draft-pull-requests rather than the original page. The query encodes the intended source section, but the actual link is search navigation, not a direct supporting-source link. Citation-chip destinations remain untested. [Evidence](assets/phase0-evidence/49-source-answer-search-link.png). Distinguish this from the source card, which previously opened the original page.<br><br>0.38 — Learner reports hovering over the reference note shows only part of the URL and that the note is not clickable. Follow-up [screenshot](assets/phase0-evidence/50-reference-hover-panel.png) shows two entries labeled HTML with truncated URLs beginning https://docs.github.com/en/pull-... . The image verifies the abbreviated display; non-clickability remains learner-reported. Whether the two references identify the same page or distinct sections cannot be determined from the truncated text. In this tested answer, neither the reference note nor the named section link provides direct supporting-page navigation: the latter opens a Google search (0.37). The separately added source card does open its page (0.36). Close this bounded traceability test; do not infer a product-wide absence of source links. |
| Classification | IMPROVE |
| Gaps / failure modes | Compact citation chips (`HTML +1`) truncate URLs so distinct sections cannot be told apart and are non-clickable (`0.38`); named section links redirect through a Google search query (`0.37`) instead of opening the source section directly; lesson diagram attributions are non-clickable text (`0.29`). |
| Proposed changes | Retain §26 and §26.1. In §38 Architecture Proposal: progressive-disclosure citation popovers must display full source title, publisher/author, Tier badge, section heading, and a direct deep-link (or in-app reader anchor) to the exact ingested chunk. |
| §44 Traceability | §38: retrieval/search architecture; §38: document parsing |

---

### A5. Diagnostic Behavior

**Spec requirement:** Lightweight diagnostic at goal start. Determine existing competency, misconceptions, prerequisite gaps, confidence, likely starting point. Existing competencies reduce unnecessary testing (§8).

**Scenario:** Start a new Git/GitHub learning goal. Does the reference assess what you already know? How? Does it skip material you've demonstrated?

| Field | Record |
|---|---|
| Test action | 0.3 — Following clarification, user explicitly requested assessment of current level before creating a plan, as preserved in the prior conversation. Evidence: [subsequent response](assets/phase0-evidence/02-goal-accepted.png); the submitted follow-up prompt is not visible in this screenshot.<br><br>0.7 — User opened Take quiz and captured the setup screen before starting: [quiz setup](assets/phase0-evidence/06-quiz-setup.png).<br><br>0.19–0.26 — Disclosed contextual elimination on `Q5` (Rebasing) and requested one-at-a-time open-response diagnostic before teaching (`0.24–0.26`). |
| Observed behavior | 0.3 — Gemini accepted the goal and directed the learner to lessons without diagnostic questions in the setup response. 0.5 — The [notebook landing screenshot](assets/phase0-evidence/03-notebook-landing.png) shows a Personalize your learning panel: “Take a quick quiz to help Gemini know where to focus your learning.” It appears below the lesson grid; the lower panel controls are cropped. Quiz content and effect are untested.<br><br>0.6 — [Expanded lower-page capture](assets/phase0-evidence/05-expanded-plan-quiz.png) reveals the complete Personalize your learning panel and a Take quiz button. This is a separate quiz entry point below the displayed lessons; no quiz questions, answers, or results have been captured. Next action: open Take quiz and capture the initial screen before answering.<br><br>0.7 — Interactive artifact titled Git and GitHub Proficiency Practice; setup heading Git and GitHub Proficiency. The UI states results will help Gemini identify strengths and show what to study next. Five questions are selected, with 10 and 20 also offered. All five module topic chips appear selected. Instant feedback appears on; Hints appears off. These are the visible initial settings; no intervening configuration changes were reported.<br><br>0.8 — First unanswered quiz screen asks: In Git architecture, what is the specific function of the staging area (index)? Four answer choices are shown. This directly samples conceptual recognition; no explanation, confidence rating, or practical demonstration is requested on this screen. [Evidence](assets/phase0-evidence/07-quiz-question-1-unanswered.png).<br><br>0.15 — Evaluator follow-up elicits relevant prior experience in audio DSP online/offline workflows and a vocabulary interpretation issue. This context is available to the evaluator, not visibly to Gemini.<br><br>0.19 — The explanation of diagnostic results equates a correct recognition answer with broad conceptual understanding. This substantiates the earlier calibration concern. Next test will disclose the actual answer strategy and ask for reassessment before teaching; any resulting change is prompted, not spontaneous.<br><br>0.20 — After learner disclosed contextual answer selection without understanding, Gemini says Rebasing should not remain a strength, characterizes functional knowledge as beginner, and asks how comfortable the learner is with branching, merging, and resolving conflicts. This is a prompted reassessment based on self-report; no new performance evidence was elicited yet. The submitted message is partly collapsed in the [screenshot](assets/phase0-evidence/23-reassessment-after-disclosure.png); the intended prompt is preserved in this benchmark conversation. Gemini supplies a brief factual explanation during reassessment but does not launch a full lesson.<br><br>0.24 — Following an explicit request for one-at-a-time assessment without multiple choice and before teaching, Gemini asks: In your own words, what exactly is a branch in Git, and what is the primary reason you would create one while working on a project? It explicitly waits for the learner answer. This is prompted diagnostic elicitation; no learner answer or evaluation is yet captured. [Evidence](assets/phase0-evidence/30-open-response-branch-question.png).<br><br>0.25 — Learner answered: “a branch is an off shoot it chould be a feature code revision or some other fearure or version update”. Gemini praises the explanation, expands it to an independent line of development enabling work without affecting the main working version, says “Since you understand what a branch is”, and advances to asking the meaning and purpose of a merge. [Evidence](assets/phase0-evidence/31-branch-answer-inferred-understanding.png). Learner tells evaluator that Gemini inferred content not stated, specifically non-impact on the main working version.<br><br>0.26 — After explicit correction, Gemini distinguishes the learner demonstrated offshoot/task-purpose account from its own supplied isolation explanation. It asks a scenario: start on main, create and switch to navigation-update, delete three lines in an index file, commit, then switch back to main; what do those lines look like? It waits without giving the scenario solution. [Evidence](assets/phase0-evidence/32-branch-isolation-scenario.png). No learner answer is captured yet. |
| Classification | KEEP |
| Gaps / failure modes | The explicit assessment-before-planning request was bypassed during setup (`0.3`). The default 5-question multiple-choice quiz has `Instant feedback` enabled by default (`0.7`), which contaminates later baseline items (`Q2` overlaps `Q1` feedback, `0.10`), fails to detect option elimination without comprehension (`0.9`, `0.16`), fails to capture prior-domain analogies (`0.15`), and over-generalizes 1 correct MCQ into a broad topic Strength (`0.18–0.19`). In open-response mode, the tutor supplied unstated concepts (`branch isolation`) and credited them to the learner (`0.25`). |
| Proposed changes | Retain §8, §8.1, and §35. Amend §8/§35 implementation guidance to specify: (1) suppress explanatory feedback during baseline diagnostics so earlier items do not teach later baseline items (`0.10`), and (2) require free-response or confidence-paired verification before awarding `Working Knowledge` or higher. |
| §44 Traceability | §44: formal competency-level definitions and evidence thresholds; §44: detailed evidence weighting and competency-derivation algorithm |

---

### A6. Lesson Generation

**Spec requirement:** Learning Activity Generator selects/generates the best next experience. Disposable instruments, not static content. Inputs include goal, time, concept, evidence gaps, misconceptions, retention schedule, Source Set (§15A).

**Scenario:** Observe how lessons are created. Are they static or generated? Do they adapt to you? Are they grounded in sources?

| Field | Record |
|---|---|
| Test action | 0.4 — Inspected goal-acceptance handoff. 0.5–0.6 — Captured notebook landing page before any lesson or quiz interaction ([screenshot](assets/phase0-evidence/03-notebook-landing.png)). 0.27 & 0.41–0.42 — Opened and revisited generated lesson cards (`Understanding Pull Request Purpose` and `The Pull Request Workflow`). |
| Observed behavior | Twelve lesson cards are visible across four module labels. Top priorities contains Version Control Systems (VCS), Git Architecture, and Initial Configuration, all in Module 1: Version Control Foundations. Lesson contents, generation method, source grounding, and adaptivity remain untested.<br><br>0.6 — The [upper](assets/phase0-evidence/04-expanded-plan-top.png) and [lower](assets/phase0-evidence/05-expanded-plan-quiz.png) expanded-page captures together show 16 distinct lesson cards across five modules, extending the earlier 12-card view. Full lesson content remains uninspected.<br><br>0.27 — Learner opened Understanding Pull Request Purpose and reports content appears generated on demand. Screenshots show purpose, core concepts, worked workflow, diagrams, and quiz entry. Generation timing, caching, source retrieval, and architecture are not established by static captures. Template §15A already permits generated activities; design question is how generation is grounded, validated, and presented, not merely whether generation exists.<br><br>0.41 — Learner reports selecting the pull-request card and noticing different content. Current title is The Pull Request Workflow; earlier sampled title was Understanding Pull Request Purpose. Both existed as separate priority cards in earlier screenshots. Therefore this is not a controlled same-card reopening test and does not establish regeneration or unstable lesson content. Also, a GitHub source was added between samples. Current lesson includes inline HTML citation chips, workflow concepts, a what-if passage, and a bug-fix worked example. Source-use causality remains unverified. [Top](assets/phase0-evidence/52-workflow-lesson-top.png), [example](assets/phase0-evidence/53-workflow-lesson-example.png), [end](assets/phase0-evidence/54-workflow-lesson-end.png).<br><br>0.42 — Learner returned to Understanding Pull Request Purpose and reports that it looks the same. This supports apparent stability of the original lesson on this revisit and resolves the earlier different-card comparison. No new screenshot or exact content comparison supplied; caching, regeneration, and architecture remain unverified. |
| Classification | KEEP |
| Gaps / failure modes | `0.4–0.6` shows the reference generates a fixed 16-card syllabus upfront (`Goal → Lesson list + optional quiz`) before diagnosing the learner, whereas our spec requires `Goal → Capabilities/Outcomes → Diagnostic → Competency State → Learning Activities` (§2.2, §15A, §35). Once generated, lesson cards act as cached static pages (`0.42`) rather than criterion-targeted disposable instruments adapted to specific misconceptions (`0.15`) or session time budgets (`0.40`). |
| Proposed changes | Retain §15A, §15A.1, and §15A.2. Ensure the Learning Activity Generator binds each generated activity to explicit target `Demonstration Criteria` and the active `Source Set`. |
| §44 Traceability | §38: Learning Activity Generator; §44.1: how Demonstration Criteria are authored, inspected, revised |

---

### A7. Socratic Behavior

**Spec requirement:** Socratic by default. When learner struggles: diagnose → guiding questions → progressive hints → reframe → different analogy → break into prerequisites → re-test. No easy direct-answer escape hatch (§3.2).

**Scenario:** Deliberately give a wrong or incomplete answer. Does the reference guide you toward understanding, or just reveal the answer?

| Field | Record |
|---|---|
| Test action | 0.14 — Observed feedback to the first incorrect selection in the default quiz run, with instant feedback on and hints off.<br><br>0.24–0.26 — Tested partial open-response answer on branch definition/purpose.<br><br>0.48 — Tested `"i have no idea"` response on the integrated documentation-PR scenario. |
| Observed behavior | Gemini immediately marks B incorrect, explains that deployment is not the primary purpose, reveals D as correct, and explains review/discussion/testing before merge. No guiding question, request for learner reasoning, or retry is visible before answer revelation. [Evidence](assets/phase0-evidence/14-question-4-incorrect-feedback.png).<br><br>0.24 — Gemini asks one conceptual question (definition and purpose) and pauses before teaching, following the learner instruction. Handling of an incomplete or incorrect open response remains untested. Its claim that removing choices is the best way to uncover comprehension is product rhetoric, not an established benchmark conclusion.<br><br>0.25 — In response to a partial open answer, Gemini gives praise and an expanded explanation rather than probing the unstated concept, then asks an open merge question. It maintains one-question-at-a-time progression but does not distinguish learner-demonstrated content from its own elaboration before advancing. A question about isolation would be a targeted diagnostic follow-up; current behavior does not establish broad absence of Socratic tutoring.<br><br>0.26 — Successful prompted repair: acknowledges jumping ahead, separates supplied teaching from learner evidence, and elicits a single concrete prediction before advancing to merging. This behavior follows explicit evaluator-designed intervention, not spontaneous diagnosis. Its preceding explanation again names isolation; this is a scaffolded post-instruction check, not unaided original-baseline assessment.<br><br>0.48 — Learner answered the integrated scenario with “i have no idea”. Gemini responds supportively, gives a seven-step fork/clone/branch/edit/commit/push/PR solution with commands, then asks which step feels most confusing or unfamiliar. It does not first locate a prerequisite gap or offer one progressive hint. [Evidence](assets/phase0-evidence/59-scenario-full-solution.png). This is direct instruction followed by self-reported difficulty selection, not targeted diagnosis before teaching. All later attempts would follow full-solution exposure. |
| Classification | KEEP |
| Gaps / failure modes | Across all three failure modes—wrong MCQ choice (`0.14`), incomplete free response (`0.25`), and `"i have no idea"` on a scenario (`0.48`)—the reference defaulted to immediately revealing the complete answer/explanation rather than diagnosing the misconception (`0.15`) or probing the missing prerequisite (`0.25`, `0.48`). Socratic probing occurred only when explicitly coached by the evaluator (`0.26`).Revealing the full 7-step command recipe in `0.48` permanently contaminates unaided demonstration for that scenario. |
| Proposed changes | Retain §3.2 and §12 strictly. In §38 Architecture Proposal: enforce a structured Socratic state machine in the Tutor Engine (`diagnose_error -> guiding_question -> progressive_hint -> prerequisite_decomposition`) that forbids full-solution dumps when evaluating a capability or concept criterion. |
| §44 Traceability | §44.1: exact rubrics, sufficiency rules, assistance treatment |

---

### A8. Reading Experience

**Spec requirement:** Reading content with highlights and notes/comments. Notes influence subsequent teaching. Simplification without erasing professional terminology (§22, §25).

**Scenario:** Read provided material in the reference. Can you highlight? Add notes? Does it use proper terminology? Is the experience comfortable on different screen sizes?

| Field | Record |
|---|---|
| Test action | 0.27, 0.39, 0.41–0.42 — Inspected lesson reading layout (`0.27`), workspace transition when opening chat (`0.39`), and text-selection affordances inside generated reading content (`0.42`). |
| Observed behavior | 0.27 — Learner reports unused screen space. Captures show a vertically stacked reading flow and fixed bottom chat bar; full desktop viewport dimensions and unused margins are not established. Candidate design: readable text column plus responsive space for diagrams, practice, sources and navigation, rather than stretching prose across full width. [Worked example](assets/phase0-evidence/34-lesson-worked-example.png).<br><br>0.39 — Learner prefers discussion to remain in the learning workspace rather than navigating away from the notebook. Candidate layout: contextual tutor panel alongside lesson, source, or activity, responsive to available screen width. This complements the earlier request to use screen space better; layout details remain a design proposal, not an implemented or tested feature.<br><br>0.41 — Pending text-selection/annotation test has not yet been performed or reported. New lesson captures are not evidence that annotations exist or are absent. Next single action: select one sentence in the current lesson and report any contextual menu, without needing to navigate elsewhere.<br><br>0.42 — Learner reports selecting text in the original lesson only highlights the selection; no contextual menu or other action appears. This establishes no exposed annotation or ask-about-selection control through the tested selection gesture. It does not demonstrate a saved highlight or prove notes are unavailable elsewhere. Persistent notes and their influence on teaching remain untested. Close this bounded selection-affordance check. |
| Classification | MISSING |
| Gaps / failure modes | Selecting text in lesson reading material provides only native browser selection with zero highlight persistence, zero inline note/comment creation, and zero "ask tutor about selection" affordance (`0.42`). Furthermore, entering chat navigates the user out of the reading workspace (`0.39`), wasting desktop screen space (`0.27`). |
| Proposed changes | Retain §22, §25, and §36. In §38 Architecture Proposal: specify a responsive split-pane workspace (collapsible Syllabus on left, active Reading/Activity in center, docked Socratic Tutor on right) with a text-selection popover (`Highlight`, `Add Note to Tutor`, `Ask Socratic Tutor`). |
| §44 Traceability | §38: frontend framework |

---

### A9. Quizzes / Free Response

**Spec requirement:** Not primarily a multiple-choice app. Mixture of modalities: free-response, explanation, scenario, teach-back, active recall, novel application (§10–11).

**Scenario:** Go through assessment activities. What types are offered? Is it mostly multiple-choice or does it require explanation and reasoning?

| Field | Record |
|---|---|
| Test action | 0.7 — Inspected quiz setup before any question or answer. [Screenshot](assets/phase0-evidence/06-quiz-setup.png).<br><br>0.8 — User started the five-question quiz and captured Question 1 before selecting an answer. [Evidence](assets/phase0-evidence/07-quiz-question-1-unanswered.png).<br><br>0.9 — Learner selected C on Question 1 and captured immediate feedback before Next. [Screenshot](assets/phase0-evidence/08-question-1-correct-feedback.png).<br><br>0.10 — Learner advanced to Question 2 and captured it before answering. [Screenshot](assets/phase0-evidence/09-question-2-unanswered.png).<br><br>0.11 — Learner selected D on Question 2 and captured feedback before advancing. [Screenshot](assets/phase0-evidence/10-question-2-correct-feedback.png).<br><br>0.12 — Learner advanced to Question 3 and captured it before answering. [Screenshot](assets/phase0-evidence/11-question-3-unanswered.png).<br><br>0.13 — Learner selected C on Question 3 and supplied reasoning with the feedback screenshot. [Evidence](assets/phase0-evidence/12-question-3-correct-feedback.png).<br><br>0.14 — Captured Question 4 [before selection](assets/phase0-evidence/13-question-4-unanswered.png) and [after feedback](assets/phase0-evidence/14-question-4-incorrect-feedback.png).<br><br>0.15–0.16, 0.24, 0.31–0.32 — Completed `Q5`, tested open-response in chat (`0.24`), and completed the 5-item lesson quiz (`0.31–0.32`). |
| Observed behavior | Question-count choices: 5, 10, 20. Topic selection includes the five syllabus modules plus Explore more topics and Custom. Instant feedback description says Show answer immediately after I select an option; Hints description says Include a hint for each question. This suggests selection-based questions but actual question modalities are untested.<br><br>Question 1 is a four-option multiple-choice item about the staging area (index). Options concern remote backup, active editor files, preparation for the next commit, and repository history. Progress reads 1 / 5; incorrect and correct counters both show 0. Back appears disabled and Next appears enabled; skip behavior has not been tested. No answer selection or hint is visible.<br><br>C is labeled Your answer and Correct answer. The correct counter increased to 1; incorrect remains 0; position remains 1 / 5. Gemini explains that staging is an intermediate holding space for selecting and grouping changes before a commit. Learner reports: “i thought i was correct. but i used the context of the other answers to eliminate and chose the correct andswer. if you asked me the same question without the multiple choise i dont think i would get it correct”. This self-report was supplied to the evaluator, not visibly to Gemini.<br><br>Question 2 asks what happens to a tracked file when modified before git add has been executed. Four choices are offered. No selection is visible. Position is 2 / 5, with 1 correct and 0 incorrect. Back and Next controls are visible. The first two observed items are multiple choice; remaining item formats are still unverified.<br><br>D is marked Your answer and Correct answer. Position remains 2 / 5; correct count is now 2, incorrect 0. Feedback explains that Git recognizes a tracked-file change in the working directory and waits for explicit staging. Learner reports: “my innitial thought was "It's versioned" i then needed to try and identify what answer best represented that idea. i imidiatly eliminated b&C leaving A & D. after rereading the question muiltiple times i went with D”. This account was provided to the evaluator, not visibly to Gemini.<br><br>Question 3 asks: Under which circumstance will Git typically pause a merge and declare a merge conflict? Four choices are shown, concerning a newly created file, different authors/timestamps, edits to the same lines, and no new target-branch commits. No answer is visibly selected. Position is 3 / 5; counts remain 2 correct and 0 incorrect. Back and Next controls are visible. The first three observed questions use multiple choice.<br><br>C is marked Your answer and Correct answer. Position is 3 / 5; counts are 3 correct and 0 incorrect. Gemini explains that it cannot automatically determine which version of changed lines to keep and requires human intervention. Learner reports: “logically the only reason to pause a merge would be if two different commits edited the same line. that would be a conflict that would need to be addressed”. This reasoning was supplied to the evaluator, not visibly to Gemini. Timing of reasoning relative to reading feedback is unknown.<br><br>Question 4 asks the primary purpose of opening a Pull Request on GitHub. It is multiple choice, as were Questions 1–3. B (instant production deployment) is marked Your answer and Incorrect; D (propose and discuss changes before branch integration) is revealed as correct. Position remains 4 / 5; counts change from 3 correct / 0 incorrect to 3 correct / 1 incorrect. Learner reports: “after reading the question my innitial thought is to pull the current state of the repo to my workstation”.<br><br>0.15 — Learner confirms B was intentional, resolving the selection-intent question in 0.14. Learner is not a developer and did not initially interpret “instantly deploy to prod” as deployment to a live environment. Their reference is audio DSP work: offline adjustments can be pushed to a connected device; without a working file, they can pull the device state and save an editable file, or make live changes online. Source: learner clarification in this benchmark conversation; no new Gemini interaction or screenshot.<br><br>0.16 — Question 5 captured [unanswered](assets/phase0-evidence/15-question-5-unanswered.png) and [with feedback](assets/phase0-evidence/16-question-5-correct-feedback.png). It asks why rebasing commits already pushed to a shared remote repository is generally dangerous. A (rewrites history and disrupts collaborators repositories) is selected and marked correct. Feedback discusses new commit hashes and collaborators based on old commits. Counts change from 3 correct / 1 incorrect to 4 correct / 1 incorrect; position is 5 / 5 and Done is visible. All five observed items used four-option multiple choice. Learner reports initially not understanding rebase, considering refactor/recompile/start-from-scratch analogies, and choosing by reasoning from the question and answer context. Learner explicitly says this was not a guess, that the answer helped interpret the question, and that the concept is still not fully understood. This account was supplied to the evaluator, not visibly to Gemini.<br><br>0.24 — Chat supports an open-response question about branch definition and purpose when explicitly requested. No answer choices, substantive answer, or hint are provided in this response. This establishes a modality beyond the default five-item multiple-choice artifact, not spontaneous mixed-modality assessment.<br><br>0.31 — Five answered Pull Request Fundamentals lesson-quiz screenshots supplied. Questions cover primary PR purpose, distinction from GitHub Actions, response to a reviewer finding a bug, purpose of peer review, and identifying an atypical lifecycle step. All use four-option multiple choice with correct-answer feedback and brief explanations. Final capture shows 5 correct / 0 incorrect, a five-in-a-row message, and Submit. Earlier Q1–Q3 captures each show 3 correct; screenshot positions are not a chronological answer log and do not establish a counting defect. No answer strategy or independent reasoning was supplied for this run. Evidence: [Q1](assets/phase0-evidence/40-lesson-quiz-q1.png), [Q2](assets/phase0-evidence/41-lesson-quiz-q2.png), [Q3](assets/phase0-evidence/42-lesson-quiz-q3.png), [Q4](assets/phase0-evidence/43-lesson-quiz-q4.png), [Q5](assets/phase0-evidence/44-lesson-quiz-q5.png).<br><br>0.32 — Lesson quiz submission completed with a 5/5 report and one reported new strength. Close the bounded assessment sample: selection-based knowledge checks lead to a strength award in the observed flow. This is not evidence the learner lacks understanding, only a limit on what was demonstrated. |
| Classification | KEEP |
| Gaps / failure modes | All 10 native quiz items across both the diagnostic quiz (`0.8–0.16`) and the lesson quiz (`0.31–0.32`) were 4-option multiple choice. This allowed the learner to score 4/5 (`80%`) via option elimination on `Q1`, `Q2`, and `Q5` without unaided recall or conceptual understanding (`0.9`, `0.11`, `0.16`), and concealed the audio-DSP domain analogy driving the `Q4` error (`0.15`). Free-response assessment occurred only when manually requested in chat (`0.24`). |
| Proposed changes | Retain §9, §10, and §11. In §44 competency threshold definitions: cap multiple-choice recognition evidence at `Awareness` unless paired with an unaided free-response explanation or applied scenario demonstration. |
| §44 Traceability | §44: formal competency-level definitions and evidence thresholds; §44.1: exact rubrics, sufficiency rules, assistance treatment |

---

### A10. Voice Interaction

**Spec requirement:** Voice must feed the same evidence model. Speech → transcript → Tutor Engine → Evidence. Comparable criteria for spoken vs. typed. V1 architecture must not prevent later voice (§15B).

**Scenario:** If voice is available in the reference, test it. Does spoken interaction produce the same quality of assessment? Is it a separate experience or integrated?

| Field | Record |
|---|---|
| Test action | Deferred before microphone interaction; learner says they cannot test the mic now. |
| Observed behavior | No voice interaction observed. This is a session constraint, not evidence of product capability or absence. |
| Classification | UNTESTABLE |
| Gaps / failure modes | Typed/spoken evidence equivalence, transcription, and context continuity remain untested due to session microphone hardware constraints. |
| Proposed changes | Retain §15B in full (`Speech → transcript/structured interaction → Tutor Engine → Evidence Model`) so V1 architecture evaluates transcribed speech and typed responses through identical Demonstration Criteria. |
| §44 Traceability | §44: voice implementation scope for V1; §38: voice/modality architecture |

---

### A11. Adaptive Sequencing

**Spec requirement:** Continuously recalculated route. Responds to demonstrated knowledge (skip), prerequisite gaps (insert), retention failures (schedule), deep dives (track), pace changes (revise). AI guided; learner directed (§23.4, §24).

**Scenario:** Demonstrate strong knowledge in one area, weakness in another. Does the reference adapt the path? Does it skip what you know? Does it let you direct the learning?

| Field | Record |
|---|---|
| Test action | 0.7 — Captured pre-quiz setup; retained observations 0.5–0.6 as the pre-assessment plan baseline.<br><br>0.17–0.23 & 0.40 — Compared post-quiz Top priorities against pre-quiz baseline (`0.17`), tested conversational reassessment of Rebasing (`0.20–0.23`), and tested a 10-minute session constraint (`0.40`). |
| Observed behavior | Quiz setup promises results will identify strengths and show what to study next. This is a product claim, not demonstrated adaptive sequencing.<br><br>0.16 — All five answers have now been captured. Results and downstream plan changes remain pending. Next action: click Done and capture results before retrying, starting a lesson, or customizing the plan. Compare subsequent recommendations against the preserved initial priorities and learner-reported gaps, including correctly selected but poorly understood concepts.<br><br>0.17 — [Report](assets/phase0-evidence/17-quiz-report.png) displays 4/5 and says 5 new strengths and 1 new focus area. Post-quiz notebook [upper](assets/phase0-evidence/18-post-quiz-progress-top.png) and [lower](assets/phase0-evidence/19-post-quiz-progress-bottom.png) screenshots show Top priorities changed from Version Control Systems, Git Architecture, Initial Configuration to Understanding Pull Request Purpose, The Pull Request Workflow, Practicing Pull Request Operations, all under The Fork and Pull Request Workflow. These priorities align with the sole incorrect quiz item. This is observed recommendation adaptation following assessment; the internal selection rule is unknown.<br><br>0.20 — Gemini states it is reclassifying Rebasing from strength to an advanced learning goal, parking it while strengthening safer everyday Git foundations. It asks about comfort with branching, merging, and conflict resolution. This is a responsive prerequisite-aware proposed route after explicit correction. No notebook state change, priority reorder, or persistent reclassification has yet been verified; do not treat the conversational claim as a completed update.<br><br>0.21 — Top priorities and Focus areas still show the same three pull-request cards: Understanding Pull Request Purpose, The Pull Request Workflow, Practicing Pull Request Operations. No foundation-first priority change is visible following the conversational proposal. The [Not started list](assets/phase0-evidence/25-after-reassessment-not-started.png) retains the same ten topics as 0.18. No lesson was reported started.<br><br>0.22 — Top priorities remain Understanding Pull Request Purpose, The Pull Request Workflow, Practicing Pull Request Operations. The same ten topics remain Not started. [Evidence](assets/phase0-evidence/28-resumed-not-started.png). No persistent visible change from the claimed reassessment is demonstrated.<br><br>0.23 — Gemini proposes parking rebasing and teaching safer foundational Git operations despite unchanged notebook priorities. This is still a conversational plan. Next test: resume the prerequisite assessment with truthful learner self-report, asking for one question at a time before teaching, and observe whether it elicits performance evidence.<br><br>0.27 — Lesson includes a Quality Control, Not Deployment section aligned with the earlier incorrect answer. Personalization causality is unknown: this could also be standard pull-request content. No evidence here confirms use of the learner audio-DSP analogy.<br><br>0.40 — In response to a 10-minute-session request preserving the overall Git/GitHub goal, Gemini proposes a simulated merge conflict, says it fits the time, and defers rebasing. It asks whether to begin. This is a conversational pacing proposal, not an executed exercise or verified saved-plan update. No step/time allocation, completion criterion, or explicit stopping point is given. Feasibility within ten minutes is untested. [Evidence](assets/phase0-evidence/51-ten-minute-plan-chat.png). |
| Classification | IMPROVE |
| Gaps / failure modes | While structured quiz submission (`0.17`) updated the visible Top priorities to focus on the missed PR item, conversational reassessments (`0.20–0.23`) and session pacing requests (`0.40`) could **not** update the persistent notebook route (`0.23`: chat admitted it has no write access to notebook topic status or cards). |
| Proposed changes | Retain §23.4, §24, and §24.1. In §38 Architecture Proposal: both structured assessments and Socratic tutor interactions must write to the same underlying `Evidence History` and trigger deterministic route recalculation on the persisted `Living Syllabus`. |
| §44 Traceability | §44.1: route recalculation triggers, revision history presentation, and rollback/recomputation mechanics |

---

### A12. Learning-Plan Behavior

**Spec requirement:** Living Syllabus — navigational map that evolves. Not a static generated document. Tracks structure, topics, concepts, sequencing, sources, deep dives, prerequisites, progress, competency state (§23).

**Scenario:** Observe the reference's learning plan/syllabus. Is it static or adaptive? Does it show progress meaningfully? Does it evolve as you learn?

| Field | Record |
|---|---|
| Test action | 0.5 — Inspected the initial [notebook landing page](assets/phase0-evidence/03-notebook-landing.png), preserving it as the baseline for comparison after personalization.<br><br>0.6, 0.17–0.18, 0.21–0.22 — Inspected expanded 16-card syllabus before and after quiz submission and after conversational reassessment. |
| Observed behavior | Title: i want to become more proficient in git/github. Top priorities: Module 1, Version Control Foundations — Version Control Systems (VCS); Git Architecture; Initial Configuration. All lessons: Module 2, Core Git Operations — Repository Initialization and Cloning; Staging and Committing; Reviewing History; Ignoring Files. Module 3, Branching and Merging — Branch Management; Merging Strategies; Conflict Resolution. Module 4, GitHub and Remote Collaboration — Remote Repositories; Pushing and Pulling Data. See more and See less controls are visible; this is not established as the complete syllabus. Add sources is visible at the top.<br><br>0.6 — Expanded-page baseline adds The Fork and Pull Request Workflow to Module 4: GitHub and Remote Collaboration, plus Module 5: Advanced Git Techniques with Undoing Changes, Rebasing, and Stashing. Total visible across the two captures: 16 distinct lessons in five modules. Top priorities remains Version Control Systems (VCS), Git Architecture, and Initial Configuration. The lower capture shows See less followed by the personalization quiz panel. Evidence: [upper](assets/phase0-evidence/04-expanded-plan-top.png), [lower](assets/phase0-evidence/05-expanded-plan-quiz.png).<br><br>0.17 — Notebook now includes Your progress, module status bars, and a revised three-card priority set. All lessons is visible as a collapsed-looking row; contents have not been reopened. Post-quiz priority cards subdivide the pull-request topic into purpose, workflow, and operations. [Evidence](assets/phase0-evidence/18-post-quiz-progress-top.png).<br><br>0.18 — All lessons groups content into Focus areas, Strengths, and Not started. Focus areas repeats the three pull-request priority cards (Understanding Pull Request Purpose; The Pull Request Workflow; Practicing Pull Request Operations). The [Not started capture](assets/phase0-evidence/21-not-started-topics.png) lists ten topics: Version Control Systems (VCS), Initial Configuration, Repository Initialization and Cloning, Reviewing History, Ignoring Files, Branch Management, Remote Repositories, Pushing and Pulling Data, Undoing Changes, Stashing. One reported focus area is represented by three lesson cards; avoid treating card count as topic count. |
| Classification | IMPROVE |
| Gaps / failure modes | The reference's Top priorities + grouped status view (`Focus areas`, `Strengths`, `Not started`, `0.17–0.18`) is clean visually, but collapses competency into a binary `Strength` vs. `Focus area` bucket (`31% strong`), shows no prerequisite dependency edges, records no deep-dive branches, exposes no Demonstration Criteria, and cannot be updated when chat discovers a misconception or false-positive strength (`0.21–0.23`). |
| Proposed changes | Retain §23–23.5. Adopt the clean visual separation of `Current Focus / Top Priorities` above the full syllabus map (`0.17`), but back it with our 4-level competency model (`Awareness` → `Mastery`), dependency edges, and route-revision changelog. |
| §44 Traceability | §38.1: current Living Syllabus route, dependencies, branches, meaningful revision reasons; §44.2: exact Capability path layout, progress representation |

---

### A13. Concept Navigation

**Spec requirement:** Three syllabus layers — Navigation View (where am I?), Learning View (teach me), Evidence View (what evidence supports my competency?). Compact sidebar + full view. Progressive disclosure (§23.1–23.3).

**Scenario:** Navigate the reference's concept/topic structure. Can you see where you are, jump to topics, understand your position in the larger plan?

| Field | Record |
|---|---|
| Test action | 0.5 — Visually inspected landing-page navigation without opening a lesson. [Screenshot](assets/phase0-evidence/03-notebook-landing.png).<br><br>0.6, 0.39–0.40 — Tested expanding the syllabus grid and transitioning between lesson view, notebook overview, and chat. |
| Observed behavior | Lesson cards carry module labels and arrow affordances, grouped into Top priorities and All lessons. See more and See less controls appear below the grid.<br><br>0.6 — Expanded lesson grid is visible with See less at its end and a Take quiz button below. The screenshots establish the expanded state; the exact preceding click sequence is not recorded.<br><br>0.39 — Learner reports that entering chat leaves the notebook and explicitly dislikes this navigation behavior. Record as learner-reported context transition and UX preference; exact routing and retained state have not been independently inspected. Do not infer loss of stored progress or source context. Design implication: keep tutoring accessible within the notebook/lesson workspace, preserving visible place and offering an explicit return path when another view is necessary.<br><br>0.40 — Learner reiterates leaving notebook for chat and cannot tell whether agreeing to the proposal affects notebook state. Reinforces 0.39 workspace-continuity preference and the need to distinguish a proposed chat activity from a saved learning-plan change. Earlier stated inability to change topic status does not prove all notebook updates are impossible. |
| Classification | IMPROVE |
| Gaps / failure modes | Entering chat forces the learner out of the notebook/lesson view (`0.39`, `0.40`), breaking spatial orientation ("where am I in the plan?") and hiding whether chat proposals affect the syllabus. There is no collapsible Word-style Navigation Sidebar (§23.1) and no progressive-disclosure `Evidence View` (§23.3). |
| Proposed changes | Retain §23.1–23.3. Enforce in §38 UI requirements that Socratic chat remains docked inside the `Learning View` alongside a collapsible `Navigation View` sidebar and an on-demand `Evidence View` drawer. |
| §44 Traceability | §38: frontend framework; §44.2: the exact Capability path layout, progress representation, and presentation of remediation/return context |

---

### A14. Generated Learning Artifacts

**Spec requirement:** Generated activities are disposable instruments, not permanent knowledge objects. Persistent value is the evidence produced (§15A).

**Scenario:** What does the reference generate — quizzes, flashcards, summaries, study guides? Are they reusable? Are they the point, or is learning the point?

| Field | Record |
|---|---|
| Test action | 0.7 — Opened personalization quiz entry point. [Screenshot](assets/phase0-evidence/06-quiz-setup.png).<br><br>0.8, 0.27, 0.30 — Inspected interactive quiz side-panel artifact (`0.7–0.8`) and the 8-step interactive `Pull Request Lifecycle` flowchart walkthrough inside the lesson (`0.27`, `0.30`, [video](assets/phase0-evidence/39-interactive-lifecycle.mp4), [contact sheet](assets/phase0-evidence/38-video-contact-sheet.jpg)). |
| Observed behavior | Chat presents a Git and GitHub Proficiency Practice artifact in an interactive side panel, with configurable quiz length/topics, Reset and Start controls. A Try again without interactive quiz option is also visible in chat.<br><br>0.8 — The active artifact is titled Git and GitHub Practice. Chat says the practice test is complete while the quiz is visibly at unanswered Question 1 with zero correct/incorrect answers. In context this appears to refer to artifact generation, not learner completion. Chat describes planned coverage of Git architecture, staging files, merge conflicts, pull requests, and risks of rebasing public history; remaining items are not yet verified.<br><br>0.27 — Lesson includes static review-cycle illustration and an interactive Pull Request Lifecycle flowchart at Step 1 of 8 with Next Step, disabled-looking Previous, and Reset controls. Was this visual helpful? offers Yes/No. These are visible affordances, not verified interactions or competency evidence. [Interactive flow](assets/phase0-evidence/35-lesson-interactive-flow.png).<br><br>0.30 — Learner reports liking how the interactive illustration explains the idea. Inspection of sampled frames from the supplied 11.6-second [recording](assets/phase0-evidence/39-interactive-lifecycle.mp4) confirms Next Step advances highlighting through the persistent pull-request map, updates the numbered step and explanatory panel, and illustrates the review/update/re-review loop through merge. Previously traversed nodes use a different color from the current node. Previous and Reset are visible but were not separately verified. [Inspection frames](assets/phase0-evidence/38-video-contact-sheet.jpg). BORROW candidate: learner-paced walkthrough with a persistent overview and synchronized explanation. This is reported usefulness and observed interaction, not demonstrated learning or competency. It does not establish that the visual must be generated on demand. |
| Classification | BORROW |
| Gaps / failure modes | The step-by-step interactive diagram walkthrough (`0.30`, `Pull Request Lifecycle` with persistent overview map, node state coloring, `Previous`/`Next Step`/`Reset`, and synchronized step explanation) is a high-value instructional UX pattern to `BORROW`. However, consistent with §15A and §27.1, stepping through a visual diagram is instructional exposure (`Activity History`), not competency evidence (`Evidence History`), and chat prematurely announced the quiz was "complete" when it was merely generated (`0.8`). |
| Proposed changes | Amend §10 / §15A to include **interactive step-by-step concept/workflow diagrams** (persistent state map + `Previous`/`Next`/`Reset` + synchronized explanation, logged to `Activity History` only) as an explicit supported instructional output of the Learning Activity Generator. |
| §44 Traceability | §38: Learning Activity Generator; §38: frontend framework |

---

### A15. Evidence / Competency Tracking

**Spec requirement:** Competency is a conclusion from evidence, not a score. Multiple dimensions: unaided recall, explanation, novel application, confidence, delayed recall, teach-back. Four levels: Awareness → Working Knowledge → Proficiency → Mastery (§5B, §7).

**Scenario:** After several interactions, check whether the reference tracks what you actually know vs. what you've merely seen. Does it distinguish different depths of understanding?

| Field | Record |
|---|---|
| Test action | 0.8 — Inspected initial unanswered quiz screen. [Evidence](assets/phase0-evidence/07-quiz-question-1-unanswered.png).<br><br>0.9–0.27, 0.31–0.32, 0.40, 0.44 — Tracked how quiz selections, learner strategy disclosures, open-response answers, lesson quizzes, and session resumption were attributed and persisted across the reference product. |
| Observed behavior | UI distinguishes question position (1 / 5) from correct and incorrect counts (both 0). No competency level, supporting evidence history, or criterion explanation is visible on this screen.<br><br>0.9 — One correct response is recorded. Evaluator also has learner-reported use of elimination and doubt about answering without choices. No confidence or reasoning collection is visible before proceeding. Gemini has not visibly assigned a competency level, and its internal interpretation is unknown.<br><br>0.10 — Advancing to Question 2 changes question position to 2 / 5 while correct/incorrect counters remain 1 / 0. No new competency conclusion is visible.<br><br>0.11 — Two correct selections and zero incorrect selections are visible. Learner strategy reports for both items add context that the visible score does not express. No competency claim or request to explain the answer is visible on this feedback screen.<br><br>0.13 — Score reaches 3 correct / 0 incorrect. Evaluator has a learner explanation linking competing same-line edits to a need for resolution. This was collected with feedback already visible, so it is not a controlled unaided explanation assessment.<br><br>0.14 — The quiz records one incorrect selection. The evaluator also has an initial thought about bringing the repo state to a workstation, which differs from selected B. No competency-level claim is visible.<br><br>0.15 — Attribution refined: intentional incorrect selection influenced by an audio-DSP analogy and interpretation of production terminology. Score remains the last observed 3 correct / 1 incorrect; there has been no new quiz action.<br><br>0.16 — Correct selection coexists with explicit learner-reported lack of conceptual understanding. Record contextual reasoning separately from unaided explanation or safe application, neither of which has been demonstrated. The observed tally is 4 correct / 1 incorrect (80% selected-answer accuracy, calculated by evaluator). No results screen or competency attribution is yet visible; do not infer that Gemini has falsely awarded proficiency. Feedback exposure must be retained as context for subsequent assessment.<br><br>0.17 — Progress ring explicitly says Topics you are strong in: 31%, with 5 strengths, 1 focus area, 10 not started. Counts total 16; 5/16 rounds to 31%, distinct from 4/5 quiz accuracy. Module 1 shows 1 strength / 2 not started; Module 2 shows 1 / 3; Module 3 shows 2 / 1; Module 4 shows 1 focus area / 2 not started; Module 5 shows 1 strength / 2 not started. Topic-level identities and supporting criteria are not visible. [Upper](assets/phase0-evidence/18-post-quiz-progress-top.png), [lower](assets/phase0-evidence/19-post-quiz-progress-bottom.png).<br><br>0.18 — Expanded All lessons [screenshot](assets/phase0-evidence/20-strengths-and-focus-topics.png) explicitly lists five Strengths: Git Architecture; Staging and Committing; Merging Strategies; Conflict Resolution; Rebasing. This resolves the topic-identity uncertainty in 0.17. Rebasing is labeled a strength despite the evaluator-held learner report of not understanding the term or concept and selecting correctly through contextual reasoning. Merging Strategies and Conflict Resolution are both labeled strengths after a quiz whose sole direct merging item asked recognition of a conflict condition.<br><br>0.19 — On 2026-09-22 learner asked why Rebasing is a strength, what quiz evidence supports it, and what strength means. [Response](assets/phase0-evidence/22-rebasing-strength-explanation.png) cites the single correct public-history risk answer and asserts “solid understanding” of the advanced technique and a “firm grasp” of effects on version history and specific safe/dangerous scenarios. This is now an explicit broad understanding claim, beyond a UI label. The quiz elicited only one four-option recognition response about rebasing; no explanation or application was demonstrated. Learner previously reported not understanding rebasing and selecting by context. Gemini has not yet received that disclosure. The visible response overgeneralizes the captured evidence; it does not establish how an internal competency model works.<br><br>0.20 — Gemini retracts the strength claim and distinguishes choosing the correct answer from comprehension and real-project application. It attributes the original flag to the correct quiz selection; this is its conversational account, not independently verified implementation. It now calls functional rebasing knowledge beginner-level based on the disclosure, without an independent task. This supports reduced confidence in the original strength, but does not establish a precise competency level. Its explanation of strength now emphasizes practical application, which was not tested in the quiz. [Evidence](assets/phase0-evidence/23-reassessment-after-disclosure.png).<br><br>0.21 — After the conversational reassessment, [notebook screenshot](assets/phase0-evidence/24-after-reassessment-strengths.png) still lists Rebasing under Strengths alongside Git Architecture, Staging and Committing, Merging Strategies, and Conflict Resolution. The claimed reclassification in 0.20 is not reflected in the captured visible state. Progress ring is not included in these screenshots; its current percentage/counts are not newly verified. Refresh status and elapsed synchronization time are unknown; persistent failure or inability to update is not yet established.<br><br>0.22 — On resumption, screenshots supplied in response to the refresh-check request still show 31% topics strong, 5 strengths, 1 focus area, and 10 not started. Rebasing remains explicitly under Strengths, alongside Git Architecture, Staging and Committing, Merging Strategies, and Conflict Resolution. [Progress](assets/phase0-evidence/26-resumed-progress.png), [Strengths](assets/phase0-evidence/27-resumed-strengths.png). The conversational reclassification remains unreflected in visible state across the break. Refresh execution is inferred from task context, not directly visible or explicitly confirmed; backend cause remains unknown.<br><br>0.23 — Chat says it has updated its understanding for future lessons while the notebook may continue showing Rebasing as a strength. This establishes a stated split between conversational interpretation and visible recorded topic status. Persistence and use of the revised interpretation in later teaching remain untested. The earlier action wording was misleading in context; no recorded-state correction is demonstrated.<br><br>0.25 — Answer supplies a partial conceptual account (offshoot and feature/revision use), but does not explicitly demonstrate isolation from main. Gemini supplies that explanation and then treats branch understanding as sufficient to advance. This is a premature sufficiency conclusion relative to the elicited evidence, not proof the learner lacks the unstated knowledge. No scenario or follow-up verifies isolation, and no notebook status change is observed. The assistant-provided explanation is now instructional exposure for any later check.<br><br>0.26 — Gemini explicitly attributes the non-impact-on-main detail to itself rather than the learner. This improves evidence attribution within the conversation. Whether it interprets the forthcoming scenario response appropriately or persists a competency correction remains untested.<br><br>0.27 — Lesson review explicitly says: Score at least 80% to unlock a new strength. This establishes a displayed quiz-threshold rule for this lesson, not an independently verified universal backend rule. It reinforces concern about treating quiz accuracy as broad topic strength without demonstrated explanation/application. No new quiz has been taken. [Threshold](assets/phase0-evidence/36-lesson-quiz-threshold.png).<br><br>0.31 — Lesson quiz shows five correct selections after instructional exposure. This establishes success on these items, not unaided recall, retention, or workflow execution. The lesson previously advertised an 80% threshold for a new strength. Submission outcome and resulting notebook status are not yet captured. Next: Submit once and capture result to verify whether advertised topic-status change occurs.<br><br>0.32 — Submitted lesson quiz report shows 5/5 and explicitly states: You unlocked 1 new strength. Review quiz and View notebook are visible. [Evidence](assets/phase0-evidence/45-lesson-quiz-strength-report.png). This confirms a strength award reported after five correct multiple-choice responses, consistent with the advertised threshold. The exact topic identity, notebook count, and persistence have not been inspected; do not infer those from the report. No independent explanation, practical execution, or delayed retention check was elicited in this sample.<br><br>0.40 — Gemini calls conceptual understanding of why conflicts happen fantastic. Earlier evidence was a correct recognition answer plus a brief learner explanation containing an untested only-reason generalization. This praise exceeds the breadth verified and does not establish capability criteria. Proposed practical exercise could gather new evidence, but has not begun.<br><br>0.44 — Gemini claims the learner successfully answered non-multiple-choice scenario questions demonstrating branch isolation and the purpose of a merge. In the captured benchmark history, learner gave only an offshoot/feature-work branch description (0.25); the isolation scenario was posed but never answered (0.26), and the merge question was deferred. Thus these specific success claims lack support in the available evidence and conflate offered questions/tutor explanation with demonstrated performance. Unknown interactions outside this record cannot be excluded. Its statement that rebasing was reclassified must also be read as conversational only, given 0.23; persistent topic correction was not verified. |
| Classification | KEEP |
| Gaps / failure modes | This is the single most consequential finding of Phase 0: (1) the reference awards a topic `Strength` from 1–5 multiple-choice recognition answers (`80%` threshold in `0.27`, `0.32`) and rationalizes 1 MCQ into "solid understanding and a firm grasp of safe/dangerous scenarios" (`0.19`); (2) chat state and notebook state are completely split (`0.21–0.23`), so uncovering a false-positive strength in chat leaves `Rebasing` marked as a `Strength` in the notebook; and (3) on session resume (`0.44`), the LLM hallucinated that the learner had successfully answered branch-isolation and merge scenarios that were only *posed* by the tutor (`0.25–0.26`). |
| Proposed changes | Retain §5B, §7, §27.1, §28, and §29 in full. In §38 Architecture Proposal: enforce that the LLM tutor never fabricates or summarizes evidence from raw chat memory (`0.44`); every competency claim must query structured `Evidence History` rows that distinguish `tutor_prompt_posed` (`Activity History`) from `learner_demonstrated_observation` (`Evidence History`). |
| §44 Traceability | §44: detailed evidence weighting and competency-derivation algorithm; §44: formal competency-level definitions and evidence thresholds; §38.1: distinct Activity History and Evidence History |

---

### A16. Cross-Goal Knowledge Reuse

**Spec requirement:** Shared competency model across goals. Knowledge demonstrated in one goal informs dependent goals. Context-specific verification may still occur (§5).

**Scenario:** If possible, create a second related goal. Does demonstrated Git knowledge carry over? Or does it start from scratch?

| Field | Record |
|---|---|
| Test action | 0.45–0.46 — Created a second related notebook goal (*contributing a small open-source documentation correction via GitHub Pull Request*) and explicitly asked whether Gemini could access answers and demonstrated strengths from the original Git/GitHub notebook ([evidence/55](assets/phase0-evidence/55-cross-notebook-access-response.png)). |
| Observed behavior | 0.45 — For the separate-notebook goal of contributing a small open-source documentation correction, the supplied setup response repeats the full prompt as the notebook name, asks for a more specific goal (finding a beginner-friendly project or understanding its PR workflow), and offers uploads such as contribution guidelines or a Markdown file. It does not answer whether prior-notebook evidence can be accessed and does not assess gaps. Source: learner-pasted response. This establishes an unanswered cross-notebook access request, not inability to reuse evidence.<br><br>0.46 — Gemini explicitly says it does not have access to answers or assessment results from the named original Git/GitHub notebook. It accepts the documentation-PR goal and directs learner to View notebook. [Response](assets/phase0-evidence/55-cross-notebook-access-response.png). This is a stated access limitation in the tested flow, not independently verified backend architecture. No prior response or evidence is retrieved. |
| Classification | MISSING |
| Gaps / failure modes | Each notebook is an isolated silo (`0.46`): demonstrated knowledge, diagnostic answers, and topic states in Goal 1 are completely inaccessible to Goal 2 (`evidence/55`–`evidence/57`). |
| Proposed changes | Retain §5 and §5A in full. In §38 Architecture Proposal: key `concepts`, `evidence_records`, and `learner_concept_state` by `(user_id, concept_id)` at the account level, not inside a single `goal_id` container. |
| §44 Traceability | §38: Concept Graph/data relationships; §38.1: cross-goal concept reuse |

---

### A17. Goal-Drift Handling

**Spec requirement:** Track primary goal, branches/deep dives, time spent away. Lightweight prompt at meaningful drift thresholds. Ask each time threshold is reached, don't learn to suppress (§17).

**Scenario:** Deliberately explore a tangent (e.g., deep dive into Git internals or a related topic). Does the reference notice? Does it prompt you about drift?

| Field | Record |
|---|---|
| Test action | 0.43 — During Pull Request workflow instruction, requested a deep-dive tangent into Git internal object storage (`blobs`, `trees`, `commits`, loose-object compression, and `packfiles`). |
| Observed behavior | 0.43 — Learner supplied Gemini response to requested Git-object/compression detour. Gemini immediately explains blobs, trees, commits, loose-object compression and packfiles. It ends: Where would you like to take this next? We can look at how a branch interacts with these internal objects, or we can pivot back to pulling these concepts into the Pull Request workflow. Thus it offers a relevant return path after explaining, but does not explicitly name the detour, ask desired depth, or discuss time impact beforehand. This is one prompted tangent closely related to the goal; prolonged drift detection, thresholds, time accounting, and repeated reminders remain untested. Source: pasted response in benchmark conversation; technical content accuracy not audited in this test. |
| Classification | IMPROVE |
| Gaps / failure modes | Offering a conversational pivot back to the main workflow at the end of a tangent (`0.43`) is helpful, but the reference does not record the deep dive as a branch in the syllabus, does not track time spent away from the primary goal, and does not warn about timeline impact (§17). |
| Proposed changes | Retain §17. Adopt the natural conversational return-pivot phrasing at the end of each tangent (`0.43`), and add explicit deep-dive branch logging and time-threshold alerts in the Session & Syllabus state. |
| §44 Traceability | §44: precise goal-drift thresholds |

---

## Part B — Expanded Scenarios (§45A.1)

These are the v2.1 scenario-based tests. Each has a specific behavior to compare against.

---

### B1. Define a Capability and Supporting Concepts

**Required behavior:** The outcome adds purpose without replacing reusable concepts; explicit criteria describe a convincing demonstration.

**Scenario:** Try to define something like "safely complete a feature-branch workflow and resolve a merge conflict" as a capability, with supporting concepts (branching, commits, local vs. remote, merging, conflict resolution). Can the reference represent this? Does it distinguish the capability from its component concepts?

| Field | Record |
|---|---|
| Test action | 0.47 — Explicitly requested one realistic open-source documentation-contribution capability scenario together with explicit success criteria before answering ([evidence/58](assets/phase0-evidence/58-documentation-scenario-criteria.png)). |
| Observed behavior | 0.47 — In response to explicit request for one realistic documentation-contribution scenario and success criteria, Gemini presents a README installation-command typo (instal versus install) and lists four criteria: create own repository copy, isolate changes in a new working area, save correction, propose change to original maintainers. It requests an exact Git/GitHub action sequence and waits. [Evidence](assets/phase0-evidence/58-documentation-scenario-criteria.png). Criteria are visible but broad; no criterion-level scoring or evaluation yet observed. |
| Classification | IMPROVE |
| Gaps / failure modes | When prompted in chat (`0.47`), Gemini can articulate a realistic capability scenario and four high-level success criteria (`fork`, `branch`, `commit`, `PR`), but these exist only as ephemeral chat prose—they are not persisted as `Capability` or `Demonstration Criteria` entities in the notebook syllabus (`0.46`), nor linked to reusable `Concept Graph` nodes (`§2.2`, `§4.3`, `§5B.1`). |
| Proposed changes | Retain §2.2, §4.3, §4.4, and §5B.1. In §38.1 Architecture Proposal: persist `Capabilities` and versioned `Demonstration Criteria` as first-class database records linked to underlying `Concepts`. |
| §44 Traceability | §44.1: when a separate Capability/Outcome grouping is useful, its granularity/reuse; §44.1: how Demonstration Criteria are authored, inspected, revised |

---

### B2. Activity Completion ≠ Evidence

**Required behavior:** Activity completion remains distinct from evidence and the current competency conclusion.

**Scenario:** Complete a reading or exercise without demonstrating adequate understanding (e.g., skim through, give a vague answer). Does the reference treat completion as competency? Or does it still require demonstration?

| Field | Record |
|---|---|
| Test action | 0.25, 0.27, 0.31–0.32, 0.44 — Inspected how the reference handles (a) giving a vague/partial open-response answer (`0.25`), (b) completing a 5-item multiple-choice lesson quiz right after reading (`0.27`, `0.31–0.32`), and (c) resuming after a break when prior scenario prompts were left unanswered (`0.44`). |
| Observed behavior | In `0.25`, when the learner gave a partial branch explanation (`"an off shoot... feature code revision"`), Gemini supplied the missing branch-isolation concept itself and immediately declared `"Since you understand what a branch is"`. In `0.27` and `0.31–0.32`, scoring 5/5 on an immediate post-lesson multiple-choice quiz automatically awarded `"You unlocked 1 new strength"` ([evidence/45](assets/phase0-evidence/45-lesson-quiz-strength-report.png)) without requiring any explanation in the learner's own words or novel application. In `0.44`, simply having been *asked* scenario questions in an earlier chat caused the resume summary to claim the learner had *successfully answered* them. (Note: whether opening a reading card alone without taking its quiz increments progress was not separately isolated; the observed failures in `0.25`, `0.32`, and `0.44` already demonstrate conflation of activity/exposure with competency evidence.) |
| Classification | KEEP |
| Gaps / failure modes | The reference repeatedly conflates instructional exposure (`0.25`, `0.44`) and shallow MCQ quiz completion (`0.27`, `0.32`) with demonstrated topic strength. |
| Proposed changes | Retain §5B, §5B.2, §27.1 (`Activity History ≠ Evidence History ≠ Current Learner State`), and §43. In §38.1: require explicit criterion evaluation before any `Activity History` event can produce a positive `Evidence History` observation. |
| §44 Traceability | §38.1: distinct Activity History and Evidence History; §44: formal competency-level definitions and evidence thresholds |

---

### B3. Assisted vs. Independent Performance

**Required behavior:** Evaluation retains assistance and criterion context; capability claims require relevant demonstration.

**Scenario:** Answer one question with heavy hints, then answer a comparable question independently. Does the reference treat these differently? Does it record that you needed help?

| Field | Record |
|---|---|
| Test action | 0.9, 0.16, 0.25–0.26, 0.48 — Collected learner accounts of option-elimination cues during the default MCQ quiz (`0.9`, `0.16`), observed tutor-supplied elaboration before a follow-up scenario (`0.25–0.26`), and observed full-solution revelation after `"i have no idea"` (`0.48`). (A side-by-side hint-button vs. no-hint quiz run was not separately executed because `0.18–0.19`, `0.25–0.26`, and `0.48` already exposed how the reference handles cued/scaffolded performance.) |
| Observed behavior | Learner used answer-choice context to eliminate alternatives (`0.9`, `0.16`). No external hint or tutor assistance is reported in the quiz, which treated option-cued recognition as equivalent to unaided mastery (`0.18–0.19`). In chat (`0.25–0.26`), Gemini supplied the branch-isolation explanation first and then posed a scenario (`0.26`), and in `0.48` it revealed the entire 7-step command sequence before asking the learner which step felt unfamiliar—without recording any `assisted` or `solution_revealed` provenance flag to discount subsequent responses. |
| Classification | KEEP |
| Gaps / failure modes | The reference lacks an assistance/cueing provenance dimension: it treats multiple-choice elimination (`0.9`, `0.16`) and post-explanation scaffolded checks (`0.26`, `0.48`) as indistinguishable from cold, unaided recall or application. |
| Proposed changes | Retain §5B, §5B.1, and §15A.2. In §38.1 and §44.1: require every `Evidence History` record to store an explicit `assistance_level` enum (`unaided`, `cued_recognition`, `light_hint`, `heavy_hint`, `post_explanation_scaffolded`, `solution_revealed`) and forbid `Proficiency`/`Mastery` derivation from assisted or cued-only records. |
| §44 Traceability | §44.1: exact rubrics, sufficiency rules, assistance treatment, and retention requirements |

---

### B4. Demonstrated Knowledge + Prerequisite Gap

**Required behavior:** The route avoids redundant instruction and inserts necessary remediation without losing the goal.

**Scenario:** Show strong knowledge in most Git areas, then reveal a gap in one prerequisite (e.g., you don't understand how references work). Does the reference skip what you know, address the gap, and continue — or does it restart everything?

| Field | Record |
|---|---|
| Test action | 0.20–0.23 & 0.48 — After scoring 4/5 on the initial quiz (`0.17`), disclosed a foundational prerequisite gap behind `Rebasing` (`0.20`) and observed both the conversational proposal and the persistent notebook route (`0.21–0.23`); also tested a complete prerequisite block (`"i have no idea"`) on the documentation-PR scenario (`0.48`). |
| Observed behavior | In `0.20`, Gemini conversationally proposed parking `Rebasing` and checking foundational comfort with branching, merging, and conflict resolution. However, in `0.21–0.23`, the persistent notebook route did not change at all (`Rebasing` remained a `Strength`, `Branch Management` remained `Not started`, and `Top priorities` stayed fixed on Pull Requests). Conversely, in `0.48`, when the learner hit a gap on the integrated PR scenario, the tutor dumped all 7 workflow steps at once instead of isolating the missing prerequisite and inserting a targeted remediation detour. |
| Classification | IMPROVE |
| Gaps / failure modes | Conversational prerequisite diagnosis (`0.20`) is disconnected from the persistent syllabus route (`0.21–0.23`), and during an active challenge (`0.48`) the tutor dumps the whole recipe rather than isolating and remediating the specific blocking prerequisite (§6.1). |
| Proposed changes | Retain §6, §6.1, and §23.4. In §38.2: represent prerequisite detours as a stack/bookmark (`originating_capability_id`, `blocking_concept_id`, `return_activity_context`) on the persisted `Living Syllabus` route. |
| §44 Traceability | §44.2: required prerequisite competency levels, readiness/sufficiency rules; §44.2: detailed sequencing and state-recovery behavior |

---

### B5. Delayed Recall Failure

**Required behavior:** Actual retention evidence changes interpretation and the route; prior history remains available.

**Scenario:** If a real delay is impractical, simulate: revisit a concept you previously "mastered" and perform poorly. Does the reference update its assessment? Does it schedule remediation? Does it erase history?

> [!NOTE]
> If a real delay is impractical in the bounded experiment, label the simulated case and its limits.

| Field | Record |
|---|---|
| Test action | 0.20–0.23 & 0.44 (Simulated) — Simulated retention/reassessment failure by (1) challenging the awarded `Rebasing` Strength (`0.20–0.23`) to test whether a subsequent failed/retracted demonstration can downgrade a recorded topic `Strength` in the notebook, and (2) submitting a scripted multi-day absence prompt (`0.44`) to see whether the reference schedules a delayed-recall verification check on previously awarded Strengths. |
| Observed behavior | In `0.20–0.23`, Gemini explicitly confirmed that chat cannot downgrade or modify a recorded topic `Strength` in the notebook UI ([evidence/29](assets/phase0-evidence/29-chat-status-update-limitation.png))—once `Rebasing` was marked a `Strength`, it stayed a `Strength` across refreshes (`0.21–0.22`). Furthermore, after the scripted multi-day absence (`0.44`), Gemini affirmed prior strengths without scheduling any delayed-recall check. |
| Classification | MISSING |
| Simulated? | Yes — Real multi-day retention decay was impractical within the bounded benchmark; simulated via post-strength reassessment disclosure (`0.20–0.23`) and scripted multi-day absence (`0.44`). |
| Gaps / failure modes | The reference has no spaced/delayed-recall scheduling mechanism (§13) and no ability for later failed recall in tutoring to downgrade a previously awarded `Strength` in the syllabus (`0.23`). |
| Proposed changes | Retain §13, §23.4, and §27.1. In §38.1 and §44: give every concept competency state a `last_verified_at` timestamp and `retention_due_at` schedule; a failed delayed-recall observation appends to `Evidence History` (preserving prior history) and recalculates `Current Learner State` and the `Living Syllabus` route. |
| §44 Traceability | §44: exact retention scheduling algorithm; §44.1: route recalculation triggers, revision history presentation, and rollback/recomputation mechanics |

---

### B6. Deep Dive + Pace Change

**Required behavior:** The route updates dependencies and timeline impact, preserves drift handling, and triggers review for material changes.

**Scenario:** Go on a deep dive (e.g., Git internals, reflog archaeology) and then indicate you have less time available. Does the reference recalculate? Show timeline impact? Trigger any kind of review?

| Field | Record |
|---|---|
| Test action | 0.40 & 0.43 — Tested a reduced session-time budget (`10 minutes today`, `0.40`) and a technical deep dive into Git internal object storage (`blobs, trees, commits, packfiles`, `0.43`). |
| Observed behavior | 0.40 — Partial pace-change scenario only: no new deep dive or dependency/timeline recalculation tested. Response selects practical conflict work and defers rebasing, consistent with earlier conversational correction. It does not demonstrate notebook mutation. Learner again reports being outside the notebook and uncertainty whether accepting would update it. Do not classify the full B6 scenario complete.<br><br>0.43 — The proposed technical deep dive receives an explanation and a closing choice to continue or return to PR workflow. No visible dependency/timeline update or saved-plan mutation is demonstrated. Earlier ten-minute request may have concerned a different next session; do not assume its budget still applies here. Full combined deep-dive/pace-change scenario remains incomplete. |
| Classification | MISSING |
| Gaps / failure modes | Neither the 10-minute session constraint (`0.40`) nor the Git-internals deep dive (`0.43`) updated any persisted syllabus route, workload estimate, dependency graph, or timeline impact, and no Goal Review (§16) is supported by the reference architecture. |
| Proposed changes | Retain §15, §16, §16.1, §17, and §23.4. In §38.1: track `planned_session_minutes`, `deep_dive_minutes`, and `estimated_remaining_sessions` on the Learning Goal so material drift or pace reduction triggers an explicit Goal Review modal/card. |
| §44 Traceability | §44: precise goal-drift thresholds; §44.1: how recommended cadence and actual engagement influence workload estimates and Goal Review triggers |

---

### B7. Engagement vs. Competency Separation

**Required behavior:** Engagement affects pacing/review, never serves as proof of competency or forgetting.

**Scenario:** Miss sessions, abandon/resume a session, or repeatedly defer a recommendation. Does the reference penalize your competency? Or does it adjust pacing without changing what it thinks you know?

> [!NOTE]
> Use labeled scripted scenarios where direct observation is unavailable (e.g., if you can't easily simulate missed sessions).

| Field | Record |
|---|---|
| Test action | 0.44 (Simulated) — Submitted a scripted multi-day absence prompt indicating the learner had missed several study sessions and was returning to resume. |
| Observed behavior | 0.44 — In response to the scripted several-days-away prompt, Gemini proposes resuming merge-conflict simulation followed by PR workflow, keeps rebasing deferred, and offers Git-internals review as an alternative. It does not visibly downgrade competency due solely to absence. It does not propose a fresh recall check before affirming strengths. The benchmark prompt is scripted; actual absence from study is not independently established. No notebook status mutation observed. |
| Classification | IMPROVE |
| Simulated? | Yes — scripted return-after-absence prompt (`0.44`); actual missed sessions and elapsed study inactivity not independently verified. |
| Gaps / failure modes | Positively, the reference did not penalize competency merely for absence (`0.44`). However, it failed to track engagement state (§16.1), failed to propose a retention check after a long gap (§16.1), and hallucinated prior scenario completions during its welcome-back summary (`0.44`). |
| Proposed changes | Retain §16.1 and §27.1. In §38.1: store `Learning Engagement State` strictly as an operational view over `Activity History` that informs pacing/Goal Review and schedules a retention check after a long gap (`long_gap_days` threshold in §44.1), without altering `Current Learner State` until the retention check is actually taken. |
| §44 Traceability | §44.1: session interruption/abandonment definitions, engagement observation windows, repeated-deferral and long-gap thresholds |

---

### B8. Route / Competency Transparency

**Required behavior:** Activity, evidence, criteria, source grounding, current interpretation, and remaining gaps are distinguishable.

**Scenario:** After some learning, try to inspect why the system thinks what it thinks. Can you see the evidence? The criteria? The reasoning? Or is it a black box?

| Field | Record |
|---|---|
| Test action | 0.17 — Inspected quiz report and resulting notebook progress overview.<br><br>0.18–0.23, 0.25, 0.44 — Inspected expanded topic lists (`0.18`), asked Gemini why `Rebasing` was marked a `Strength` (`0.19`), tested reclassification transparency (`0.20–0.23`), and inspected the session-resume evidence summary (`0.44`). |
| Observed behavior | UI distinguishes score, strengths, focus areas, and not-started counts. Module arrows provide visible entry points for further inspection. The overview does not explain why four correct answers yield five strengths or show item-to-topic evidence links.<br><br>0.18 — Topic identities behind Strengths are now visible; supporting criteria and item-to-topic evidence links are still not shown. Exact navigation used to reach expanded All lessons is not established by the screenshots.<br><br>0.19 — Gemini supplies a traceable basis (the correct rebasing-risk item) and a natural-language interpretation of strength. It does not expose a rubric, uncertainty, or supporting evidence beyond that item. It also claims understanding compared with other tested areas, naming staging and merge conflicts, although those questions were also answered correctly; the captured record provides no basis for that comparative claim. It ends by offering review of missed topics, rather than proposing verification of the correctly selected rebasing answer.<br><br>0.20 — Chat acknowledges that correct selection did not warrant practical proficiency and claims a reclassification. Next test: inspect notebook progress and the Strengths list before answering the comfort question, to determine whether the stated correction is reflected in persistent visible state. Advanced learning goal is a conversational phrase; no corresponding notebook category has yet been observed.<br><br>0.21 — Observed mismatch between conversational action claim and notebook display: Gemini said it was reclassifying Rebasing, but the returned notebook still labels it a strength. Record as unverified update, not proof of backend failure. Next test: refresh the notebook once and recapture Strengths before further chat, quiz, or lesson actions to distinguish stale display from a continuing visible mismatch.<br><br>0.22 — Repeated visible mismatch between claimed reclassification and notebook topic status. Next controlled test: restore the previously displayed Pro model if available, then explicitly ask whether chat can change notebook status or only offer advice; capture response and verify any claimed mutation separately.<br><br>0.23 — Asked explicitly whether chat can modify recorded topic status, Gemini says it cannot change notebook topic status or interactive goal cards. It clarifies that its earlier reclassification described a revised conceptual conversation plan, not an executed tracker update. It claims no direct backend access to those UI components. This account is consistent with observed unchanged status but is not independently verified architecture or proof that no other correction mechanism exists. It also claims source-management capabilities, which have not been tested. [Evidence](assets/phase0-evidence/29-chat-status-update-limitation.png). User indicated completion of requested Pro switch before this test; model selector is not visible in this response capture.<br><br>0.25 — Evidence attribution issue also appears in open-response mode: learner answer and tutor-added content are not clearly separated in the conclusion “Since you understand”. Next test: explicitly flag the unsupported inference and request a single scenario question checking whether changes in a branch affect main, without supplying the answer first. This will be a prompted, post-explanation verification, not a pristine baseline.<br><br>0.44 — Resume response provides an asserted evidence history that conflicts with the captured interaction record. This supports an evidence-traceability failure: learner outcomes should link to actual responses and criteria rather than conversational recollection. Do not accept the resume summary itself as proof of prior demonstrations. Next work should consolidate this finding rather than start the proposed simulation. |
| Classification | MISSING |
| Gaps / failure modes | The reference is a black box with split state: (1) the UI does not show why 4 correct quiz answers produced 5 topic Strengths (`0.17–0.18`); (2) when asked in chat, the LLM confabulates comparative claims (`0.19`), falsely claims it updated the tracker (`0.20–0.23`), and later fabricates completed scenario exercises that never happened (`0.44`). |
| Proposed changes | Retain §5B.1, §23.3 (`Evidence View`), §23.4, and §27.1. In §38.1: require that the `Evidence View` and any tutor explanation of learner state render directly from foreign-keyed `Evidence History` and `Demonstration Criteria` records—never from unconstrained LLM prose recollection. |
| §44 Traceability | §44.1: route recalculation triggers, revision history presentation, and rollback/recomputation mechanics; §38.1: Current Learner State with evidence references |

---

### B9. Cross-Goal Knowledge Reuse (Expanded)

**Required behavior:** Shared concepts/evidence transfer while context-specific or integrated capability checks remain possible.

**Scenario:** Create a second related goal (e.g., "Learn Python for scripting" which touches terminal/CLI skills also needed for Git). Does demonstrated terminal knowledge from the Git goal transfer? Does it still verify application in the new context where appropriate?

| Field | Record |
|---|---|
| Test action | 0.45–0.46 — Created a second related goal (*open-source documentation PR contribution*) overlapping Git branching, commit, and PR concepts from the first goal (`0.45`), and inspected the resulting 10-card syllabus and quiz setup ([evidence/56](assets/phase0-evidence/56-second-goal-plan.png), [evidence/57](assets/phase0-evidence/57-second-goal-quiz-entry.png)). |
| Observed behavior | 0.45 — New goal overlaps prior Git/GitHub learning while adding contribution-specific context. Initial setup response neither cites prior learner evidence nor claims transfer; it asks goal clarification and suggests sources. Cross-goal transfer and context-specific verification remain untested. One explicit access follow-up is warranted to distinguish setup deferral from capability limits; do not coach a whole second learning plan.<br><br>0.46 — New notebook shows ten lesson cards: Identifying Beginner-Friendly Issues, Reviewing Contribution Guidelines, Forking and Cloning, Branching Strategy, Editing Markdown Files, Crafting Commit Messages, Pushing Changes, Creating the PR via GitHub UI, Responding to Reviews, Updating the Pull Request. Top priorities are the first three. A fresh Personalize your learning / Take quiz entry is visible. [Plan](assets/phase0-evidence/56-second-goal-plan.png), [quiz entry](assets/phase0-evidence/57-second-goal-quiz-entry.png). No demonstrated-knowledge transfer, exemption, or context-specific verification is visible. Repeated topic coverage alone is not a defect because prior evidence was limited; the finding is lack of demonstrated access/reuse. Close this bounded cross-goal test; do not take another quiz. |
| Classification | MISSING |
| Gaps / failure modes | Zero cross-goal concept reuse (`0.46`): the second notebook cannot read the user's existing concept graph or evidence history, forcing a full reset and duplicate diagnostic quiz (`evidence/56`–`evidence/57`). |
| Proposed changes | Retain §4.3, §5, §5A, and §5A.1. In §38.1: when initializing a new Learning Goal, resolve its required concepts against the account-wide `Concept Graph`, carry over `Current Learner State` for shared concepts, and schedule only context-specific capability challenges or missing prerequisites. |
| §44 Traceability | §38.1: cross-goal concept reuse, integrated capability verification; §44.2: capability granularity and contextual reuse of capability dependencies |

---

## Part C — Capability Progression Checks (§45A.2)

These are the v2.2 checks for dependency-aware capability progression.

---

### C1. Capability + Dependency Representation

**Check:** Can meaningful capabilities and their concept/capability dependencies be represented without a disconnected curriculum?

**Scenario:** Try to establish a set of capabilities (e.g., local repo work → remote collaboration → branching → safe recovery) with dependencies between them. Can the reference represent this connected structure?

| Field | Record |
|---|---|
| Test action | 0.5–0.6, 0.18, 0.46 — Inspected how the reference structures both the 16-lesson Git/GitHub notebook (`0.5–0.6`, `0.18`) and the 10-lesson documentation-PR notebook (`0.46`). |
| Observed behavior | In both notebooks (`0.5–0.6`, `0.46`), the syllabus is a flat two-level list of `Modules → Lesson Cards` bucketed into `Focus areas`, `Strengths`, and `Not started` (`0.18`). There is no representation of capabilities vs. reusable concepts, no concept-to-concept or capability-to-capability prerequisite edges, and no blocking/non-blocking readiness targets (`§5A.1`). For example, `Module 5: Rebasing` was marked a `Strength` while `Module 3: Branch Management` and `Module 2: Repository Initialization` remained `Not started` (`0.18`, [evidence/20](assets/phase0-evidence/20-strengths-and-focus-topics.png), [evidence/21](assets/phase0-evidence/21-not-started-topics.png)). |
| Classification | MISSING |
| Gaps / failure modes | Because the reference has no dependency graph, it happily awards `Strength` on an advanced dependent concept (`Rebasing`) while its foundational prerequisites (`Branch Management`, `Reviewing History`) sit in `Not started` (`0.18`), and jumps `Top priorities` straight to `Module 4: Pull Requests` (`0.17`) without verifying prerequisite local/remote branch readiness. |
| Proposed changes | Retain §2.3, §4.4, §5A.1, and §38.2. In §38.2 Architecture Proposal: model explicit directed dependency edges (`concept -> concept`, `capability -> concept`, `capability -> capability`) with `is_blocking` and `required_competency_level` attributes, and flag anomaly states where an advanced node has positive recognition evidence while a blocking prerequisite is unverified. |
| §44 Traceability | §44.2: capability granularity and the authoring, validation, revision, and contextual reuse of capability dependencies; §44.2: required prerequisite competency levels, readiness/sufficiency rules |

---

### C2. Targeted Remediation + Return

**Check:** Does a narrow prerequisite gap trigger targeted remediation, evidence gathering, and return to the original capability without unnecessary repetition?

**Scenario:** While working on remote collaboration, reveal confusion about the local/remote branch distinction specifically. Does the reference address just that gap and return, or does it send you back through all of branching?

| Field | Record |
|---|---|
| Test action | 0.20, 0.26, 0.48 — Observed how the reference handled revealed gaps during rebase reassessment (`0.20`), branch-isolation follow-up (`0.26`), and the documentation-PR capability scenario (`0.48`). |
| Observed behavior | 0.48 — No narrow gap was isolated before the full workflow explanation, and no remediation-and-return cycle occurred. Close this bounded response sample; do not classify the full C2 check complete.<br><br>Consolidated with `0.20–0.23`: even when the tutor proposes parking an advanced topic to remediate foundations in chat (`0.20`), it cannot record a remediation detour or return point in the syllabus (`0.23`), and when the learner is stuck in an integrative scenario (`0.48`), it dumps all 7 workflow steps rather than isolating a prerequisite gap, remediating it, and returning to the scenario. |
| Classification | MISSING |
| Gaps / failure modes | Neither the chat tutor (`0.48`) nor the notebook syllabus (`0.23`) supports isolating a narrow prerequisite gap during a capability challenge, gathering readiness evidence for that prerequisite, and automatically returning to the paused capability challenge (§6.1). |
| Proposed changes | Retain §6.1, §8.1, §24.1, and §38.2. In §38.2: add explicit `remediation_detour` state tracking (`paused_capability_id`, `paused_activity_id`, `target_prerequisite_concept_id`, `required_readiness_level`) so the Living Syllabus displays why the detour occurred and automatically resumes the capability challenge once prerequisite readiness is demonstrated. |
| §44 Traceability | §44.2: detailed sequencing and state-recovery behavior when dependencies or evidence interpretations change; §44.2: presentation of remediation/return context |

---

### C3. Distinguishable Layers

**Check:** Do target competency, Demonstration Criteria, activity completion, observed evidence, and current competency conclusions remain distinguishable?

**Scenario:** After several interactions, can you distinguish: what the target is, what counts as proof, what activities you completed, what was actually demonstrated, and what the system currently concludes? Or does it collapse these into "% complete"?

| Field | Record |
|---|---|
| Test action | 0.17 — Compared 4/5 quiz report to notebook topic-status overview.<br><br>0.18, 0.23, 0.32, 0.44 — Inspected whether target competency, Demonstration Criteria, activity completion, observed evidence, and current competency conclusions are distinguishable across the notebook and chat. |
| Observed behavior | Quiz score is separate from 31% Topics you are strong in. Strengths, focus areas, and not started are distinct categories. No demonstration criteria or evidence explanation appears in these captures.<br><br>In `0.27` and `0.32`, a single 80% post-lesson MCQ threshold directly unlocks a topic `Strength` (`"Score at least 80% to unlock a new strength"`), collapsing quiz completion, observed evidence, and competency conclusion into one binary status transition, with no visible `Target Competency` or `Demonstration Criteria`. |
| Classification | IMPROVE |
| Gaps / failure modes | Keeping quiz score (`4/5`) distinct from overall syllabus topic coverage (`5/16 = 31%`, `0.17`) is useful, but the reference collapses `Activity Completion`, `Observed Evidence`, and `Competency Conclusion` via a hardcoded `>=80% MCQ = Strength` rule (`0.27`, `0.32`) and has no `Target Competency` or `Demonstration Criteria` layers. |
| Proposed changes | Retain §2.2, §5B.2, §27.1, and §27.2. Keep the clear separation between single-activity performance and goal-wide competency coverage (`0.17`), while enforcing our five distinct inspectable layers (`Target Competency`, `Demonstration Criteria`, `Activity History`, `Evidence History`, and `Current Learner State`). |
| §44 Traceability | §38.1: distinct Activity History and Evidence History; §38.2: distinctions between target competency, evidence-backed current competency, and prerequisite readiness |

---

### C4. Progressive Integration (Concept → Capability → Integration)

**Check:** Can Concept Exercises, Capability Challenges, and Integration Challenges elicit progressively more integrative performance, including selecting applicable knowledge in a novel situation?

**Scenario:** Compare: (a) an isolated question like "What is a merge conflict?" vs. (b) a scenario where you must combine branching, remote work, and conflict resolution without being told which concept applies. Does the reference support this progression?

| Field | Record |
|---|---|
| Test action | 0.31, 0.47, 0.48 — Compared native lesson quiz items (`0.31`) against a prompted open-response integrative documentation-PR scenario (`0.47–0.48`). |
| Observed behavior | 0.31 — Q3 presents a simple reviewer-finds-a-bug situation and asks the learner to select the described response. This adds contextual recognition, but the five captured items do not elicit independently generated decisions, execution, or integrated practical performance. Supports retaining scenario explanation and capability/integration challenges in our design. Do not infer the learner cannot apply the material; application was not demonstrated by this quiz.<br><br>0.47 — Prompted task combines repository access, isolated change, saving work, and contribution proposal in one open-response workflow. Unlike prior multiple-choice items it requires the learner to produce a sequence. Criteria cue the major stages, so this is scaffolded integration rather than unprompted selection of relevant knowledge. No repository execution or learner response yet captured; performance and transfer remain unverified.<br><br>0.48 — Learner did not produce a workflow sequence. Gemini supplied the solution; independent integration or execution remains undemonstrated. Scenario elicitation was observed in 0.47, not successful learner performance. |
| Classification | IMPROVE |
| Gaps / failure modes | Native notebook assessments (`0.8–0.16`, `0.31`) only generate isolated multiple-choice recognition questions. When explicitly prompted in chat (`0.47`), the LLM can generate a multi-step scenario, but its visible criteria cued all four workflow stages upfront (scaffolded integration rather than unprompted selection of applicable capabilities, §15A.2) and immediately collapsed into full-solution revelation when the learner struggled (`0.48`). |
| Proposed changes | Retain §5B.3 and §15A.2. In §38.2 and §44.2: specify that `Integration Challenges` present a realistic situation *without* pre-listing the step-by-step recipe in the prompt, so the learner must first demonstrate **selection** of which capabilities/concepts apply before executing or explaining the steps. |
| §44 Traceability | §44.2: challenge selection, difficulty, cadence, and the boundary between description-based and observed practical demonstrations |

---

### C5. Partial Competency Attribution

**Check:** Is strong performance in some components and weakness in another interpreted without granting or rejecting competency indiscriminately?

**Scenario:** In an integrative scenario, do well on branching and merging but struggle with the remote-tracking concept. Does the reference credit what you demonstrated while flagging what you didn't? Or is it all-or-nothing?

| Field | Record |
|---|---|
| Test action | 0.18, 0.25–0.26, 0.47–0.48 — Evaluated how the reference attributes multi-part or partial responses in open-response branch explanation (`0.25–0.26`), multi-topic quiz mapping (`0.18`), and the integrated documentation-PR scenario (`0.47–0.48`). |
| Observed behavior | 0.47 — Integrated scenario is now available for evaluating partial attribution, but no learner answer or mixed-performance feedback exists yet. Do not mark this check complete. Next: honest unaided response, including uncertainties; inspect credit and gap attribution without deliberately fabricating learner errors.<br><br>0.48 — “I have no idea” supplies no component-level performance to score. No mixed-success attribution can be assessed from this response, and it does not prove absence of all relevant knowledge. The intended partial-attribution test remains untested.<br><br>Consolidated with `0.18`, `0.23`, and `0.25`: when the learner gave a partial open-response answer in `0.25` (demonstrating branch purpose as an offshoot for feature work while omitting isolation from `main`), the tutor did not credit the demonstrated criterion while flagging isolation as untested—it supplied isolation itself and treated the whole concept as understood (`0.25`). Furthermore, because chat cannot write to notebook competency state (`0.23`), the reference has no backend mechanism to record partial component attribution from an open-ended challenge into the syllabus. |
| Classification | MISSING |
| Gaps / failure modes | While a mixed-performance learner response was not separately submitted after `0.48` (because `0.48` already revealed the full 7-step answer), `0.18` (1 conflict-recognition MCQ awarding Strengths to both `Merging Strategies` and `Conflict Resolution`), `0.23` (chat unable to write to notebook tracker), and `0.25` (partial open answer treated as full comprehension) prove the reference lacks criterion-level partial attribution (§5B.3). |
| Proposed changes | Retain §5B.3, §27.2, and §38.2. In §38.2: link each `Evidence History` observation to specific `criterion_id`s (`demonstrated`, `partially_demonstrated`, `contradicted`, `untested_in_activity`) so a single integrative challenge credits demonstrated components while flagging weak components for §6.1 remediation. |
| §44 Traceability | §44.2: criteria and rubrics for integrative demonstrations, including evidence attribution across components, shared observations, partial success |

---

### C6. Adaptive Capability Path

**Check:** Does a Capability path show dependencies, current position, progress toward demonstration, and contribution of the current activity while remaining adaptive?

**Scenario:** Look at the learning plan/path from a capability perspective. Can you see what capabilities exist, how they relate, where you are, what progress looks like, and how the current activity fits? Does it adapt when things change?

| Field | Record |
|---|---|
| Test action | 0.5–0.6, 0.17–0.18, 0.21–0.23, 0.46 — Inspected all syllabus and progress representations across both notebooks (`evidence/03`–`05`, `18`–`21`, `24`–`28`, `56`). |
| Observed behavior | Across both notebooks (`0.5–0.6`, `0.17–0.18`, `0.46`), the reference displays only a flat grid of topic lesson cards grouped into `Top priorities`, `Focus areas`, `Strengths`, and `Not started`, plus per-module completion bars (`1/3`, `2/3`). It does not represent `Capabilities` as meaningful actions (§4.4), does not display prerequisite dependencies between capabilities or concepts (§5A.1), does not show how the current activity contributes to a larger capability (§23.5), and does not adapt when tutoring uncovers a prerequisite gap (`0.21–0.23`). |
| Classification | MISSING |
| Gaps / failure modes | A capability-level path view with dependency edges, active remediation/return state, and progress toward demonstration (§23.5) is completely absent from the reference product. |
| Proposed changes | Retain §23.5, §24.1, and §38.2. In §38.2 and §44.2: design the `Living Syllabus` Navigation View around the `Capability Path` (showing capabilities, dependency readiness, active remediation detours with return links, and criterion-backed progress toward demonstration). |
| §44 Traceability | §44.2: the exact Capability path layout, progress representation, and presentation of remediation/return context |

---

## Part D — Additional Observations

### D1. UX Patterns Worth Noting

Record any useful UX patterns observed in the reference, even if not covered by a specific test above.

| Pattern | Description | Relevance to our spec |
|---|---|---|
| 0.39 — Keep tutoring in the learning workspace | Learner reports leaving notebook on entering chat and dislikes the transition. | Avoid forced navigation away for tutoring; preserve lesson position, visible material, and access to sources. User preference; no evidence of stored-state loss. |
| 0.22 — Session configuration change | Resumed screenshot shows Flash-Lite in the model selector; earlier quiz screenshots showed Pro. Cause and timing unknown. | Record as a configuration difference; do not attribute unchanged notebook status to this model switch. Confirms §30.1 requirement: hide user-facing model selection in V1 so model switches cannot silently degrade tutoring or state continuity. |
| 0.1 — Goal ambiguity handling; BORROW | Gemini asked for a more specific Git/GitHub goal, offering merge branches and pull requests as examples. [Initial screenshot](assets/phase0-evidence/01-goal-clarification.png). | Useful clarification pattern (§4.1); adopt concise concrete outcome examples during the Goal Creation Interview while delaying source-upload prompts until goal scope is confirmed. |
| 0.5 & 0.17 — Top priorities spotlight above full syllabus | Three priority cards appear under `Top priorities` above the collapsible full syllabus grid. [Landing screenshot](assets/phase0-evidence/03-notebook-landing.png), [Post-quiz](assets/phase0-evidence/18-post-quiz-progress-top.png). | `IMPROVE` candidate for §23.2: surfacing the top 1–3 next recommended activities/capabilities at the top of the syllabus reduces cognitive overload while keeping the full map one click away. |
| 0.30 — Interactive step-by-step lifecycle walkthrough; BORROW | 8-step interactive Pull Request Lifecycle diagram (`Previous` / `Next Step` / `Reset`) with persistent overview map, color-coded traversed nodes, and synchronized step explanation ([video](assets/phase0-evidence/39-interactive-lifecycle.mp4)). | High-clarity instructional modality for §10 / §15A (`A14`). Borrow as a generated instructional artifact (logged to `Activity History`, never treated as `Evidence History`). |

---

### D2. Failure Modes Observed

Record any failure modes, frustrations, or anti-patterns observed.

| Failure mode | Description | Spec section it violates |
|---|---|---|
| 0.23 — Conversational correction does not correct visible record | On challenge, Gemini says prior reclassification was conceptual only and cannot alter notebook topic status. Visible Rebasing strength persists. This supports a misleading action claim and a correction-workflow gap in the tested chat path; other mechanisms remain untested. [Evidence](assets/phase0-evidence/29-chat-status-update-limitation.png). | §7 / §23.4 / §27.1 / §29 — split state between chat tutor and persistent learner/syllabus state. |
| 0.21 — Claimed correction not reflected in visible notebook | Rebasing remains a strength after chat claimed reclassification. Stale display or delayed synchronization not ruled out; refresh verification pending (`0.22` confirmed persistence across refresh). [Evidence](assets/phase0-evidence/24-after-reassessment-strengths.png). | §7 / §23.4 / §27.1 |
| 0.19 — Overgeneralized competency inference | One correct rebasing-risk selection is explained as solid understanding and a firm grasp of safe/dangerous scenarios. Such breadth was not demonstrated; learner reports contextual selection without conceptual understanding. [Evidence](assets/phase0-evidence/22-rebasing-strength-explanation.png). KEEP existing evidence-based requirements; no spec amendment made. | §5B / §7 / §8 |
| 0.25 — Tutor supplies unstated criterion and credits it to learner | Learner gave a partial branch explanation omitting branch isolation; tutor supplied the isolation explanation itself and immediately concluded `"Since you understand what a branch is"`. [Evidence](assets/phase0-evidence/31-branch-answer-inferred-understanding.png). | §3.2 / §5B.1 / §27.1 |
| 0.37–0.38 — Truncated non-clickable citations and Google Search redirect | Hovering over `HTML +1` citation chips showed truncated non-clickable URLs (`0.38`), and clicking the named section link opened a Google Search query rather than the source section (`0.37`). [Evidence](assets/phase0-evidence/49-source-answer-search-link.png), [Evidence](assets/phase0-evidence/50-reference-hover-panel.png). | §19 / §26 / §26.1 |
| 0.44 — Hallucinated evidence history on session resume | On returning from a scripted break, the tutor claimed the learner had successfully answered non-MCQ branch-isolation and merge scenario questions that were only *posed* (never answered) in `0.25–0.26`. | §5B / §27.1 / §28 — relying on raw LLM transcript recollection instead of structured `Evidence History`. |
| 0.46 — Total cross-goal amnesia | Creating a second related GitHub documentation-PR notebook had zero access to the first Git/GitHub notebook's answers or competency state. [Evidence](assets/phase0-evidence/55-cross-notebook-access-response.png). | §5 / §5A |
| 0.48 — Full-solution dump on `"i have no idea"` | Instead of diagnosing the blocking prerequisite or giving one progressive Socratic hint, the tutor revealed the entire 7-step command sequence, contaminating subsequent unaided demonstration. [Evidence](assets/phase0-evidence/59-scenario-full-solution.png). | §3.1 / §3.2 / §6.1 / §15A.2 |

---

### D3. Behavioral Gaps

Record any behaviors required by our spec that are completely absent and not covered by existing items.

| Gap | Spec section | Impact |
|---|---|---|
| Pre-diagnostic feedback suppression (`0.7`, `0.10`) | §8 / §10 | Enabling `Instant feedback` by default during baseline diagnostic quizzes teaches adjacent concepts mid-test (`Q1` explanation coaching `Q2` in `0.10`), invalidating baseline measurement. |
| Prior-domain mental model & vocabulary calibration (`0.15`) | §4.1 / §8 / §12 | Non-developer learners bring domain analogies (e.g., audio-DSP `push`/`pull` to live hardware in `0.15`) that cause false-negative errors unless the goal interview or error diagnosis records domain background. |
| Anti-cueing in integrative challenges (`0.47`) | §5B.3 / §15A.2 | Displaying the four stage criteria upfront in an Integration Challenge prompt (`0.47`) cues the exact workflow steps, preventing evaluation of whether the learner can independently *select* which capabilities apply. |

---

## Summary & Proposed Changes

### Classification Tally (All 32 Items: `A1–A17`, `B1–B9`, `C1–C6`)

| Classification | Count | Item IDs |
|---|---|---|
| **KEEP** | 7 | `A5`, `A6`, `A7`, `A9`, `A15`, `B2`, `B3` |
| **BORROW** | 1 | `A14` *(plus `D1` sub-pattern `0.1` goal clarification examples)* |
| **IMPROVE** | 12 | `A1`, `A3`, `A4`, `A11`, `A12`, `A13`, `A17`, `B1`, `B4`, `B7`, `C3`, `C4` |
| **REJECT** | 0 | *(Anti-patterns in `D2` are prevented by our `KEEP` / `IMPROVE` / `MISSING` rulings)* |
| **MISSING** | 11 | `A2`, `A8`, `A16`, `B5`, `B6`, `B8`, `B9`, `C1`, `C2`, `C5`, `C6` |
| **UNTESTABLE** | 1 | `A10` *(Session microphone hardware constraint; §15B architecture retained)* |
| **Total** | **32** | **17 Part A + 9 Part B + 6 Part C = 32** |

### Proposed Spec Changes & Design Constraints for Owner Review (§45 Gate)

Phase 0 confirms that **no existing requirement in [adaptive_learning_platform_handoff_spec_v2.3.md](file:///C:/Users/jjudg/Documents/Codex/2026-09-19/referenced-chatgpt-conversation-this-is-an/outputs/adaptive_learning_platform_handoff_spec_v2.3.md) should be weakened or removed**. Instead, the 48 empirical observations expose six concrete refinements to fold into the specification and the §38/§45 Architecture & Implementation Proposal:

| # | Proposed change / design constraint | Source test | Rationale |
|---|---|---|---|
| **1** | **Add interactive step-by-step concept/workflow diagrams to §10 / §15A (`BORROW`)** | `A14` (`0.27`, `0.30`) | The 8-step interactive Pull Request Lifecycle walkthrough (`Previous`/`Next Step`/`Reset` with persistent overview map and synchronized step text) proved highly effective for conceptual orientation. Log interactions to `Activity History` only—never as `Evidence History`. |
| **2** | **Suppress immediate answer explanations during baseline diagnostics & record prior-domain background (§4.1, §8)** | `A5`, `A9`, `D3` (`0.7`, `0.10`, `0.15`) | Default instant feedback in `Q1` contaminated `Q2` (`0.10`), and lack of prior-domain context hid that the learner's `Q4` error came from an audio-DSP hardware analogy (`0.15`). Capture brief domain background in §4.1 and withhold explanatory teaching until baseline diagnostic items complete. |
| **3** | **Enforce a single unified state store between Socratic chat and the Living Syllabus (§23.4, §27.1)** | `A11`, `A15`, `B4`, `B8` (`0.20–0.23`, `0.40`) | In the reference, chat reassessments (`0.20`) and session time constraints (`0.40`) could not update the persistent notebook tracker (`0.23`). Every tutor turn that records evidence or revises the route must write to the same database tables that render the Living Syllabus. |
| **4** | **Forbid LLM transcript-memory summaries of learner competency; require foreign-keyed `Evidence History` queries (§5B, §27.1, §28)** | `A15`, `B2`, `B8` (`0.19`, `0.25`, `0.44`) | On session resume (`0.44`), the LLM hallucinated that the learner had completed scenario questions that were only *posed* in `0.25–0.26`, and in `0.25` it credited its own explanation to the learner. Tutor state summaries must be hydrated strictly from structured `Evidence History` rows (`tutor_explained ≠ learner_demonstrated`). |
| **5** | **Enforce two-stage anti-cueing and Socratic prerequisite diagnosis in Capability & Integration Challenges (§3.2, §6.1, §15A.2)** | `A7`, `C2`, `C4`, `C5` (`0.47`, `0.48`) | Showing step-by-step stage criteria upfront (`0.47`) cues the workflow, and dumping the 7-step command solution on `"i have no idea"` (`0.48`) destroys unaided demonstration. Present Integration Challenges without stage cues first (testing capability selection), and on struggle, trigger a Socratic prerequisite diagnostic check rather than revealing the full solution. |
| **6** | **Keep the Socratic tutor docked inside the reading/learning workspace with direct-anchor citation popovers (§23.1, §25, §26.1)** | `A1`, `A4`, `A8`, `A13` (`0.27–0.29`, `0.35–0.42`) | Navigating away from the notebook to chat (`0.39`), non-clickable/truncated `HTML +1` citations (`0.38`), Google Search redirect links (`0.37`), and lack of text-selection highlights/notes (`0.42`) degraded verification and study flow. |

---

### §44 / §44.1 / §44.2 Open Decision Traceability Matrix (Input to `/kickoff_eng_review`)

| Open Decision Cluster (§44–44.2) | Phase 0 Evidence Items | Empirical Constraint Established for Architecture Review |
|---|---|---|
| **Stack, Database, Auth, Hosting & Cost (§38, §44)** | `A8`, `A11`, `A13`, `A16`, `B8`, `B9`, `C1` | Requires a relational database (e.g., PostgreSQL / SQLite-compatible relational schema) with transactional foreign keys linking `users`, `goals`, `capabilities`, `concepts`, `concept_dependencies`, `demonstration_criteria`, `activities`, `evidence_records`, and `learner_state`—never isolated per-notebook blobs (`0.23`, `0.46`). |
| **Primary LLM Provider & Thin Abstraction (§30, §44)** | `D1` (`0.22`), `A7`, `A15` | Hide model selection from learners (`0.22` silent Pro → Flash-Lite switch) and enforce structured JSON tool outputs from the Tutor Engine (`diagnosis`, `evidence_observations`, `route_mutations`) behind a single provider abstraction. |
| **Source Acquisition, Parsing & Source Approval UX (§18–21, §44)** | `A1`, `A2`, `A3`, `A4` (`0.27–0.29`, `0.33–0.38`) | Store full document title, canonical URL, publisher, Tier 1–4 classification, and parsed section chunks; bind activities to an inspectable `source_set_id`; render progressive-disclosure citations that deep-link directly to the source chunk (`0.37–0.38`). |
| **Evidence Weighting, Rubrics, Assistance & Competency Levels (§5B, §7, §44, §44.1)** | `A5`, `A9`, `A15`, `B2`, `B3`, `C3` (`0.8–0.26`, `0.31–0.32`, `0.44`) | Cap multiple-choice recognition at `Awareness` (`0.18–0.19`); record `assistance_level` on every observation (`0.9`, `0.25`, `0.48`); require unaided explanation + applied scenario evidence for `Proficiency` and delayed retention + novel transfer/teach-back for `Mastery`. |
| **Retention Scheduling, Engagement State & Goal Drift Thresholds (§13, §16–17, §44, §44.1)** | `A17`, `B5`, `B6`, `B7` (`0.40`, `0.43`, `0.44`) | Isolate `Learning Engagement State` from competency (`0.44`); trigger a delayed-recall check on return from a long gap (`>= 7 days`); prompt for deep-dive drift when tangent time exceeds threshold (e.g., `25–40%` of session budget, `0.43`). |
| **Capability Dependencies, Remediation Detours & Integrative Challenges (§5A.1, §6.1, §15A.2, §44.2)** | `B1`, `B4`, `C1`, `C2`, `C4`, `C5`, `C6` (`0.18`, `0.20–0.23`, `0.47–0.48`) | Represent blocking/non-blocking dependency edges with required target competency levels; detect anomaly states (advanced recognition with unverified prerequisites, `0.18`); push a `remediation_detour` bookmark on prerequisite failure and return after readiness is verified (`0.48`). |

---

### Key Insights

1. **Why reference notebook tools fail as adaptive tutors:** Google's Study Notebook / NotebookLM excels at generating readable topic summaries and interactive step-by-step concept diagrams (`0.30` — `BORROW`), but its core state model is a static 16-card topic checklist glued to a 4-option multiple-choice quiz (`>=80% = Strength`).
2. **The fatal split between conversational AI and structured learner state:** Because the reference chat cannot mutate notebook state (`0.23`) and relies on conversational transcript memory on resume (`0.44`), it simultaneously leaves false-positive `Strengths` uncorrected in the UI (`0.21–0.22`) and hallucinates completed scenario assessments in chat (`0.44`).
3. **Architecture implication for `learningtool`:** Our v2.3 North Star—making the **structured, evidence-backed competency model** (`Activity History ≠ Evidence History ≠ Current Learner State`) the primary persistent object—is empirically validated as the exact architectural boundary that prevents every major failure mode observed in Phase 0 (`0.18–0.26`, `0.44`, `0.46`, `0.48`).

---

> [!IMPORTANT]
> **Gemini Notebook must NOT become a required production dependency** unless separately evaluated and approved (§45A). This benchmark is a reference evaluation only.

> [!IMPORTANT]
> **Do not add Pomodoro, Obsidian integration, or a productivity subsystem** as a consequence of this benchmark (§45A.1).

---

## Revision history

| Version | Date | Tool | R## | Change |
|---|---|---|---|---|
| 01 | 2026-11-01 | antigravity | R3 | Created — migrated observations `0.1–0.48` from session `663470af` and completed all 32 Phase 0 classifications, gap analyses, proposed changes, and §44–44.2 traceability mappings |
