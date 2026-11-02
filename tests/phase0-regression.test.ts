/**
 * Automated Phase 0 Behavioral Regression & Pass 5 Kill-Criteria Test Suite
 * (tests/phase0-regression.test.ts)
 * Executes all 5 consolidated runs (RUN-01 through RUN-05) and verifies all 32
 * Phase 0 benchmark assertions (A1-A17, B1-B9, C1-C6) from `data/phase0_git_fixtures.json`,
 * plus the Pass 5 Steel & Straw Men kill criteria.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedGitLearningEnvironment } from "../src/db/seed-git-goal.ts";
import { LearningStore, detectCycles } from "../src/db/store.ts";
import { CompetencyEngine } from "../src/engine/competency.ts";
import { SocraticTutorEngine } from "../src/engine/socratic-tutor.ts";
import { SyllabusRouter } from "../src/engine/syllabus-router.ts";
import { DeterministicRubricProvider } from "../src/lib/llm/provider.ts";

function createTestHarness() {
  const store = new LearningStore(":memory:");
  const seeded = seedGitLearningEnvironment(store, "2026-11-01T20:00:00Z");
  const llm = new DeterministicRubricProvider();
  const competency = new CompetencyEngine(store);
  const router = new SyllabusRouter(store, competency);
  const tutor = new SocraticTutorEngine(store, llm, competency, router);
  return { store, seeded, llm, competency, router, tutor };
}

describe("Slice 1A.1 — Phase 0 32-Assertion Regression & Kill-Criteria Suite", () => {
  it("Fixture & Seed Parity: loads all 32 Phase 0 items (A1-A17, B1-B9, C1-C6), Tiers 1-4, and 5 runs", () => {
    const { store, seeded } = createTestHarness();
    const items = seeded.fixtureData.benchmark_items as Array<{ id: string }>;
    assert.equal(items.length, 32, "Expected 32 benchmark items in fixture");

    const sourceCount = store.db
      .prepare(`SELECT COUNT(*) AS cnt FROM sources`)
      .get() as { cnt: number };
    assert.equal(sourceCount.cnt, 5, "Expected 5 seeded sources across Tiers 1-4");

    const capCount = store.db
      .prepare(`SELECT COUNT(*) AS cnt FROM capabilities WHERE goal_id = ?`)
      .get(seeded.primaryGoalId) as { cnt: number };
    assert.equal(capCount.cnt, 4, "Expected 4 capabilities in seeded Git goal (B1, C1)");
  });

  it("RUN-01 (A5, A6, A9, A11, A12, A15, B2, B3, C3): suppresses diagnostic feedback, caps MCQ recognition at Awareness, flags Rebasing prerequisite anomaly, and probes unstated branch isolation", async () => {
    const { seeded, competency, tutor } = createTestHarness();

    // 1. Start baseline diagnostic — verify instant feedback is suppressed (0.10 fix, A5)
    const diagAct = tutor.startActivity({
      activityEventId: "ACT-DIAG-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-01",
      activityScope: "diagnostic",
      targetCriterionIds: ["CRIT-REBASE", "CRIT-PULL-REQUESTS", "CRIT-BRANCH-ISOLATION"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:01:00Z",
    });
    assert.equal(
      diagAct.instantFeedbackEnabled,
      false,
      "Baseline diagnostic must suppress instant answer explanations (0.10 fix)"
    );

    // 2. Submit correct MCQ recognition on Rebasing via elimination (0.16, 0.18-0.19)
    const rebaseTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-DIAG-REBASE-MCQ",
      activityEventId: "ACT-DIAG-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-REBASE",
      criterionId: "CRIT-REBASE",
      learnerUtterance:
        "Rebasing replays commits onto a new base creating new SHA hashes and is dangerous on shared public history.",
      isCuedMultipleChoice: true,
      learnerConfidence: "low",
      nowIso: "2026-11-01T20:02:00Z",
    });

    // Verify MCQ is hard-capped at `awareness` (never `working_knowledge` or `proficiency`, A9, A15, B3, C3)
    assert.equal(rebaseTurn.effectiveAssistanceLevel, "cued_recognition");
    assert.equal(
      rebaseTurn.competencyState.currentLevel,
      "awareness",
      "Single MCQ recognition answer must be capped at Awareness (0.18-0.19 fix)"
    );
    assert.equal(
      rebaseTurn.competencyState.prerequisiteAnomalyFlag,
      true,
      "CON-REBASE must flag prerequisite anomaly when blocking prerequisite CON-BRANCH-ISOLATION is unverified (0.18 fix)"
    );
    assert.equal(
      rebaseTurn.syllabusRoute.topPriorities.includes("CON-REBASE"),
      false,
      "Anomalous advanced concept CON-REBASE must be parked behind its foundational prerequisites (0.20-0.23 fix)"
    );

    // 3. Submit Q4 PR error driven by Audio-DSP hardware analogy (0.14-0.15)
    const prMisconceptionTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-DIAG-PR-DSP",
      activityEventId: "ACT-DIAG-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-PULL-REQUESTS",
      criterionId: "CRIT-PULL-REQUESTS",
      learnerUtterance: "My initial thought is to pull the current state of the repo or instantly deploy to prod.",
      isCuedMultipleChoice: false,
      learnerConfidence: "medium",
      nowIso: "2026-11-01T20:03:00Z",
    });
    assert.equal(
      prMisconceptionTurn.evaluation.misconceptionTag,
      "audio_dsp_push_pull_hardware_analogy",
      "Diagnostic error analysis must capture prior-domain audio-DSP analogy (0.15 fix)"
    );

    // 4. Submit partial open-response branch answer omitting mainline isolation (0.25-0.26, B2)
    const branchPartialTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-DIAG-BRANCH-PARTIAL",
      activityEventId: "ACT-DIAG-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-BRANCH-ISOLATION",
      criterionId: "CRIT-BRANCH-ISOLATION",
      learnerUtterance:
        "a branch is an off shoot it chould be a feature code revision or some other fearure or version update",
      isCuedMultipleChoice: false,
      learnerConfidence: "medium",
      nowIso: "2026-11-01T20:04:00Z",
    });

    assert.equal(branchPartialTurn.evaluation.observationStatus, "partial");
    assert.equal(
      branchPartialTurn.evaluation.subcheckResults["states_offshoot_or_feature_purpose"],
      true
    );
    assert.equal(
      branchPartialTurn.evaluation.subcheckResults["states_mainline_isolation_non_impact"],
      false,
      "Unstated mainline isolation must NOT be credited to the learner (0.25 fix)"
    );
    assert.equal(branchPartialTurn.competencyState.currentLevel, "awareness");
    assert.match(
      branchPartialTurn.tutorTurn.tutorMessage,
      /navigation-update/,
      "Tutor must pose a targeted follow-up scenario testing branch isolation (0.26)"
    );

    // Verify chat state and syllabus route updated in the same transaction (0.21-0.23 fix, A11, A12)
    const persistedBranchState = competency.getCompetencyState(
      seeded.userId,
      "concept",
      "CON-BRANCH-ISOLATION"
    );
    assert.equal(persistedBranchState.currentLevel, "awareness");
  });

  it("RUN-02 (A1, A2, A3, A4, A8, A13, A14): enforces Source Set scoping, emits direct section citations (never Google Search links), surfaces §21 conflicts, persists highlights/notes, and logs interactive diagrams as Activity only", async () => {
    const { store, seeded, competency, tutor } = createTestHarness();

    // 1. Generate borrowed 8-step interactive Pull Request Lifecycle diagram (A14, 0.30 BORROW)
    const diagram = tutor.generateInteractiveDiagramWalkthrough({
      activityEventId: "ACT-DIAG-WALKTHROUGH-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-02",
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:10:00Z",
    });
    assert.equal(diagram.totalSteps, 8);
    assert.equal(diagram.countsAsCompetencyEvidence, false);
    const prStateAfterDiagram = competency.getCompetencyState(
      seeded.userId,
      "concept",
      "CON-PULL-REQUESTS"
    );
    assert.equal(
      prStateAfterDiagram.currentLevel,
      "unverified",
      "Stepping through an interactive diagram must never award competency evidence (B2, C3)"
    );

    // 2. Persist a reading highlight and tutor note on the GitHub PR source chunk (A8, 0.42 fix)
    const savedNote = tutor.addReadingHighlightOrNote({
      id: "NOTE-01",
      userId: seeded.userId,
      sourceChunkId: "CHK-SRC-T1-GH-PR-1",
      activityEventId: "ACT-DIAG-WALKTHROUGH-01",
      selectionText: "Draft pull requests cannot be merged until marked ready for review.",
      noteType: "tutor_note",
      learnerComment: "How does this interact with CODEOWNERS?",
      nowIso: "2026-11-01T20:11:00Z",
    });
    assert.equal(
      savedNote.directUrlWithAnchor,
      "https://docs.github.com/en/pull-requests/reference/pull-requests#draft-pull-requests",
      "Citation must deep-link directly to the canonical source anchor, never a Google search URL (0.37-0.38 fix, A4)"
    );
    assert.equal(
      savedNote.directUrlWithAnchor.includes("google.com/search"),
      false,
      "Google Search redirect URLs are prohibited in citations (0.37 fix)"
    );

    const noteCount = store.db
      .prepare(`SELECT COUNT(*) AS cnt FROM learner_highlights_notes WHERE user_id = ?`)
      .get(seeded.userId) as { cnt: number };
    assert.equal(noteCount.cnt, 1);

    // 3. Verify §21 conflicting-source note is surfaced during tutoring (A3, §21)
    tutor.startActivity({
      activityEventId: "ACT-PR-EX-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-02",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-PULL-REQUESTS"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:12:00Z",
    });

    const turn = await tutor.submitLearnerTurn({
      observationId: "OBS-PR-EXPLAIN",
      activityEventId: "ACT-PR-EX-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-PULL-REQUESTS",
      criterionId: "CRIT-PULL-REQUESTS",
      learnerUtterance:
        "A pull request proposes branch changes for team review before merge; a draft PR cannot be merged and does not request code owner reviews until marked ready.",
      nowIso: "2026-11-01T20:13:00Z",
    });

    assert.equal(turn.evaluation.observationStatus, "demonstrated");
    assert.equal(turn.competencyState.currentLevel, "working_knowledge");
    assert.ok(
      turn.tutorTurn.surfacedConflictNote?.includes("§21 Conflict"),
      "Active Source Set must surface §21 official-vs-practice conflicts"
    );
  });

  it("RUN-03 (A7, A10, B3, B4, C2, C4, C5): enforces two-stage anti-cueing, diagnoses 'i have no idea' without dumping solutions, supports §3.2 direct-explanation escalation, attributes partial capability evidence, and returns after prerequisite remediation", async () => {
    const { seeded, competency, tutor } = createTestHarness();

    // 1. Create Integration Challenge with Stage 1 anti-cueing (0.47 fix, C4)
    const challenge = tutor.createIntegrationChallenge({
      activityEventId: "ACT-INT-PR-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-03",
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:20:00Z",
    });
    assert.equal(
      challenge.stageCuesVisible,
      false,
      "Stage 1 of an Integration Challenge must not pre-cue the 4 workflow stages (0.47 fix)"
    );

    // 2. Learner replies "i have no idea" (0.48 fix, A7, B4, C2)
    const stuckTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-INT-NO-IDEA",
      activityEventId: "ACT-INT-PR-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-REMOTE-FORK",
      capabilityId: "CAP-REMOTE-PR",
      criterionId: "CRIT-CAP-REMOTE-PR",
      learnerUtterance: "i have no idea",
      nowIso: "2026-11-01T20:21:00Z",
    });

    assert.equal(
      stuckTurn.tutorTurn.revealedFullSolution,
      false,
      "Tutor must NOT dump the 7-step command solution on 'i have no idea' (0.48 fix)"
    );
    assert.equal(stuckTurn.tutorTurn.socraticStage, "prerequisite_decomposition");
    assert.ok(
      stuckTurn.syllabusRoute.activeRemediationDetour !== null,
      "Struggling on a capability challenge must push an active remediation_detour onto the route (B4, C2)"
    );
    assert.equal(
      stuckTurn.syllabusRoute.activeRemediationDetour?.blockingConceptId,
      "CON-REMOTE-FORK"
    );
    assert.equal(
      stuckTurn.syllabusRoute.activeRemediationDetour?.pausedCapabilityId,
      "CAP-REMOTE-PR"
    );

    // 3. Test §3.2 "Switch to Direct Explanation (Marks Attempt Assisted)" escape hatch (Pass 5 Rank 3, B3)
    tutor.startActivity({
      activityEventId: "ACT-ASSISTED-ESC-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-03",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-REBASE"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:22:00Z",
    });
    const escalatedTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-ESC-REBASE",
      activityEventId: "ACT-ASSISTED-ESC-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-REBASE",
      criterionId: "CRIT-REBASE",
      learnerUtterance: "Please explain rebase directly.",
      requestDirectExplanationEscalation: true,
      nowIso: "2026-11-01T20:22:30Z",
    });
    assert.equal(escalatedTurn.effectiveAssistanceLevel, "solution_revealed");
    assert.equal(escalatedTurn.tutorTurn.revealedFullSolution, true);
    assert.equal(
      escalatedTurn.competencyState.currentLevel,
      "unverified",
      "Direct explanation escalation must mark attempt 'solution_revealed' and never award unaided competency (B3)"
    );

    // 4. Submit mixed-performance response on the Integration Challenge (C5 partial attribution)
    tutor.startActivity({
      activityEventId: "ACT-INT-PR-02",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-03",
      activityScope: "integration_challenge",
      capabilityId: "CAP-REMOTE-PR",
      targetCriterionIds: ["CRIT-CAP-REMOTE-PR"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:23:00Z",
    });
    const mixedTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-INT-MIXED",
      activityEventId: "ACT-INT-PR-02",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-REMOTE-FORK",
      capabilityId: "CAP-REMOTE-PR",
      criterionId: "CRIT-CAP-REMOTE-PR",
      learnerUtterance:
        "I know how to create a branch, edit the README locally, and run git add and git commit, and open a PR, but I get confused between origin, upstream, and my fork.",
      modality: "voice_transcript", // Also verifies §15B modality-independent voice transcript path (A10)
      nowIso: "2026-11-01T20:24:00Z",
    });

    assert.equal(mixedTurn.evaluation.observationStatus, "partial");
    const commitsState = competency.getCompetencyState(
      seeded.userId,
      "concept",
      "CON-COMMITS"
    );
    assert.equal(
      commitsState.currentLevel,
      "working_knowledge",
      "Partial attribution must credit demonstrated local commit knowledge (CON-COMMITS) while flagging CON-REMOTE-FORK (C5 fix)"
    );
    assert.equal(
      mixedTurn.syllabusRoute.activeRemediationDetour?.blockingConceptId,
      "CON-REMOTE-FORK"
    );

    // 5. Remediate `CON-REMOTE-FORK` unaided and verify automatic return to `CAP-REMOTE-PR` (C2, §6.1)
    tutor.startActivity({
      activityEventId: "ACT-REM-FORK-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-03",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-REMOTE-FORK"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:25:00Z",
    });
    const remediatedTurn = await tutor.submitLearnerTurn({
      observationId: "OBS-REM-FORK-PASS",
      activityEventId: "ACT-REM-FORK-01",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-REMOTE-FORK",
      criterionId: "CRIT-REMOTE-FORK",
      learnerUtterance:
        "I fork the maintainer's upstream repository to create my own personal copy on GitHub (origin), and git push sends my branch to my origin fork.",
      nowIso: "2026-11-01T20:26:00Z",
    });

    assert.equal(remediatedTurn.competencyState.currentLevel, "working_knowledge");
    assert.equal(
      remediatedTurn.syllabusRoute.activeRemediationDetour,
      null,
      "Once blocking prerequisite CON-REMOTE-FORK reaches working_knowledge, remediation_detour must pop and return to the capability route (C2 fix)"
    );
  });

  it("RUN-04 (A17, B5, B6, B7, B8): alerts on deep-dive drift (>=30%), separates absence/pace from competency, prevents resume hallucination, and downgrades on failed delayed recall while preserving history", async () => {
    const { store, seeded, competency, router, tutor } = createTestHarness();

    // 1. Seed a demonstrated Working Knowledge state on CON-COMMITS and a posed-but-unanswered activity (0.26 / 0.44)
    tutor.startActivity({
      activityEventId: "ACT-COMMITS-DONE",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-04",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-COMMITS"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:30:00Z",
    });
    await tutor.submitLearnerTurn({
      observationId: "OBS-COMMITS-UNAIDED",
      activityEventId: "ACT-COMMITS-DONE",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-COMMITS",
      criterionId: "CRIT-COMMITS",
      learnerUtterance:
        "A modified tracked file stays unstaged until git add stages it for the git commit snapshot.",
      nowIso: "2026-11-01T20:31:00Z",
    });
    assert.equal(
      competency.getCompetencyState(seeded.userId, "concept", "CON-COMMITS").currentLevel,
      "working_knowledge"
    );

    // Start a branch-isolation scenario activity but leave it UNANSWERED (matching 0.26)
    tutor.startActivity({
      activityEventId: "ACT-BRANCH-POSED-UNANSWERED",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-04",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-BRANCH-ISOLATION"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:32:00Z",
    });

    // 2. Take a 10-minute deep dive into Git object compression (10m / 25m = 40% >= 30% threshold, A17, 0.43)
    const driftRoute = router.recordDeepDiveAndCheckDrift({
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      topic: "Git .git/objects blobs, trees, and packfile compression",
      minutesSpent: 10,
      nowIso: "2026-11-01T20:42:00Z",
    });
    assert.equal(driftRoute.driftAlertActive, true);
    assert.match(driftRoute.driftAlertMessage, /40%/);

    // 3. Simulate a 10-day absence and reduced 10-minute session pace (B6, B7, 0.40, 0.44)
    const paceUpdate = router.updateEngagementAndPace({
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      newPlannedSessionMinutes: 10,
      daysSinceLastSession: 10,
      nowIso: "2026-11-11T20:00:00Z",
    });
    assert.equal(paceUpdate.engagementState.retentionVerificationDue, true);
    assert.equal(paceUpdate.engagementState.goalReviewRecommended, true);
    assert.equal(
      competency.getCompetencyState(seeded.userId, "concept", "CON-COMMITS").currentLevel,
      "working_knowledge",
      "Absence and pace changes must NEVER downgrade competency directly (B7, §16.1)"
    );

    // 4. Verify Session Resume Briefing never claims the unanswered scenario was completed (0.44 fix, B8)
    const resume = router.buildSessionResumeBriefing(seeded.userId, seeded.primaryGoalId);
    assert.ok(resume.completedActivityIds.includes("ACT-COMMITS-DONE"));
    assert.ok(
      resume.posedButUnansweredActivityIds.includes("ACT-BRANCH-POSED-UNANSWERED"),
      "Resume briefing must list posed-but-unanswered scenario as awaiting response, never completed (0.44 fix)"
    );
    assert.equal(
      resume.demonstratedCriteriaIds.includes("CRIT-BRANCH-ISOLATION"),
      false
    );

    // 5. Fail a delayed-recall check on CON-COMMITS and verify downgrade + preserved history (B5 fix)
    const failedRecall = await tutor.submitLearnerTurn({
      observationId: "OBS-COMMITS-DELAYED-FAIL",
      activityEventId: "ACT-COMMITS-DONE",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-COMMITS",
      criterionId: "CRIT-COMMITS",
      learnerUtterance: "i have no idea",
      isDelayedRecallCheck: true,
      nowIso: "2026-11-11T20:05:00Z",
    });
    assert.equal(
      failedRecall.competencyState.currentLevel,
      "awareness",
      "Failed delayed recall must downgrade current competency state from working_knowledge to awareness (B5)"
    );
    const allCommitObs = store.db
      .prepare(`SELECT COUNT(*) AS cnt FROM evidence_observations WHERE concept_id = 'CON-COMMITS'`)
      .get() as { cnt: number };
    assert.equal(
      allCommitObs.cnt,
      2,
      "Prior Evidence History rows must remain intact after a delayed-recall failure (B5, §27.1)"
    );
  });

  it("RUN-05 & Kill Criteria (A16, B9, C1, C6, §29 Rollback, DAG Cycle Check & >=85% Paraphrase Agreement)", async () => {
    const { store, seeded, llm, competency, router, tutor } = createTestHarness();

    // 1. Verify DAG cycle validator rejects circular concept dependencies (C1, Pass 5 Rank 2)
    assert.throws(
      () => {
        detectCycles([
          {
            parentId: "CON-A",
            prerequisiteId: "CON-B",
            isBlocking: true,
            requiredLevel: "working_knowledge",
          },
          {
            parentId: "CON-B",
            prerequisiteId: "CON-A",
            isBlocking: true,
            requiredLevel: "working_knowledge",
          },
        ]);
      },
      /Cyclic dependency detected/,
      "DAG validator must reject circular prerequisite chains"
    );

    // 2. Demonstrate CON-BRANCH-ISOLATION and CON-COMMITS in Goal 1, then create Goal 2 (A16, B9, 0.45-0.46)
    tutor.startActivity({
      activityEventId: "ACT-G1-BRANCH",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      sessionId: "SESS-05",
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-BRANCH-ISOLATION"],
      sourceSetId: seeded.sourceSetId,
      nowIso: "2026-11-01T20:50:00Z",
    });
    await tutor.submitLearnerTurn({
      observationId: "OBS-G1-BRANCH-FULL",
      activityEventId: "ACT-G1-BRANCH",
      userId: seeded.userId,
      goalId: seeded.primaryGoalId,
      conceptId: "CON-BRANCH-ISOLATION",
      criterionId: "CRIT-BRANCH-ISOLATION",
      learnerUtterance:
        "A branch is an independent line of development for feature work that isolates commits without affecting main.",
      nowIso: "2026-11-01T20:51:00Z",
    });

    // Create Checkpoint Snapshot v1 before an erroneous state change (§29 Rollback test)
    const snapV1 = competency.createStateSnapshot(
      "SNAP-01",
      seeded.userId,
      seeded.primaryGoalId,
      "Checkpoint after verified branch isolation",
      "2026-11-01T20:52:00Z"
    );
    assert.equal(snapV1, 1);

    // Create second related Learning Goal: Open-Source Documentation PR (0.45-0.46)
    const secondGoal = router.createRelatedGoalWithKnowledgeReuse({
      userId: seeded.userId,
      newGoalId: "GOAL-DOC-PR-02",
      title: "Contribute Open-Source Documentation Correction via GitHub PR",
      outcomeStatement: "Fix a documentation typo in an upstream open-source project via fork, branch, and PR.",
      sharedConceptIds: ["CON-BRANCH-ISOLATION", "CON-REMOTE-FORK", "CON-PULL-REQUESTS"],
      nowIso: "2026-11-01T20:53:00Z",
    });

    assert.ok(
      secondGoal.skippedFoundationalConceptIds.includes("CON-BRANCH-ISOLATION"),
      "Second related goal must reuse demonstrated CON-BRANCH-ISOLATION from the shared Concept Graph (0.46 fix, A16, B9)"
    );
    assert.ok(
      secondGoal.remainingVerificationConceptIds.includes("CON-REMOTE-FORK"),
      "Unverified concepts in the second goal must remain scheduled for verification"
    );

    // 3. Test §29 Rollback: corrupt CON-BRANCH-ISOLATION state, then restore Snapshot v1
    store.db
      .prepare(
        `UPDATE learner_competency_state SET current_level = 'unverified'
          WHERE user_id = ? AND target_id = 'CON-BRANCH-ISOLATION'`
      )
      .run(seeded.userId);
    assert.equal(
      competency.getCompetencyState(seeded.userId, "concept", "CON-BRANCH-ISOLATION").currentLevel,
      "unverified"
    );

    competency.rollbackToSnapshot(seeded.userId, seeded.primaryGoalId, snapV1);
    assert.equal(
      competency.getCompetencyState(seeded.userId, "concept", "CON-BRANCH-ISOLATION").currentLevel,
      "working_knowledge",
      "§29 rollback must restore prior competency state while keeping Evidence History intact"
    );

    // 4. Pass 5 Kill Criterion 1 & 2: >=85% Paraphrase Classification Agreement & <3500ms Latency
    const paraphraseCases: Array<{
      utterance: string;
      expectedStatus: "demonstrated" | "partial";
    }> = [
      {
        utterance: "A branch is a parallel line of development for features that keeps main isolated and unchanged.",
        expectedStatus: "demonstrated",
      },
      {
        utterance: "We create a branch as an offshoot for a feature revision without affecting main.",
        expectedStatus: "demonstrated",
      },
      {
        utterance: "Branches allow isolated feature work so commits stay safe from breaking main.",
        expectedStatus: "demonstrated",
      },
      {
        utterance: "It is a separate feature line where changes do not affect main until merged.",
        expectedStatus: "demonstrated",
      },
      {
        utterance: "An offshoot for version updates where main stays unchanged while you work.",
        expectedStatus: "demonstrated",
      },
      {
        utterance: "a branch is an off shoot it chould be a feature code revision or some other fearure or version update",
        expectedStatus: "partial",
      },
      {
        utterance: "A branch is for building a new feature or fixing a bug.",
        expectedStatus: "partial",
      },
      {
        utterance: "It is a parallel line of development for a version update.",
        expectedStatus: "partial",
      },
      {
        utterance: "An offshoot used when working on a new feature revision.",
        expectedStatus: "partial",
      },
      {
        utterance: "A feature revision branch in a repo.",
        expectedStatus: "partial",
      },
    ];

    let matches = 0;
    const latencies: number[] = [];

    for (const tc of paraphraseCases) {
      const t0 = performance.now();
      const res = await llm.evaluateCriterionAttempt({
        criterionId: "CRIT-BRANCH-ISOLATION",
        requiredSubchecks: [
          "states_offshoot_or_feature_purpose",
          "states_mainline_isolation_non_impact",
        ],
        learnerUtterance: tc.utterance,
        userDomainBackground: "",
      });
      latencies.push(performance.now() - t0);
      if (res.observationStatus === tc.expectedStatus) {
        matches++;
      }
    }

    const agreementRatio = matches / paraphraseCases.length;
    const sortedLat = [...latencies].sort((a, b) => a - b);
    const medianLatencyMs = sortedLat[Math.floor(sortedLat.length / 2)];

    assert.ok(
      agreementRatio >= 0.85,
      `Kill Criterion 1: Paraphrase agreement ${agreementRatio * 100}% must be >= 85%`
    );
    assert.ok(
      medianLatencyMs < 3500,
      `Kill Criterion 2: Median turn latency ${medianLatencyMs.toFixed(2)}ms must be < 3500ms`
    );
  });
});
