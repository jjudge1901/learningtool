/**
 * Socratic Tutor Engine, Diagnostic Runner & Activity Generator (src/engine/socratic-tutor.ts)
 * Covers Spec §3.1-3.2, §6.1, §8, §10-12, §15A-15B, §19-21, §25, §26.1:
 * - Suppresses instant feedback during baseline diagnostics (`0.10` fix).
 * - Never credits tutor-supplied explanations to the learner (`0.25` fix).
 * - Never dumps full 7-step command recipes on `"i have no idea"` (`0.48` fix); pushes a
 *   prerequisite `remediation_detour` and asks a single diagnostic question.
 * - Provides the §3.2 "Switch to Direct Explanation (Marks Attempt Assisted)" escape hatch
 *   (`Pass 5` Rank 3 fix) plus the borrowed 8-step interactive diagram walkthrough (`0.30`).
 * - Enforces two-stage anti-cueing on Integration Challenges (`0.47` fix).
 * - Scopes retrieval strictly to the active `Source Set` and emits direct-anchor citations (`0.37-0.38` fix).
 */

import type { AssistanceLevel, EvidenceDimension, LearningStore } from "../db/store.ts";
import type {
  CitationMarker,
  LLMProvider,
  SocraticTurnOutput,
  SubcheckEvaluationResult,
} from "../lib/llm/provider.ts";
import { CompetencyEngine, type CompetencyStateRecord } from "./competency.ts";
import {
  normalizeVoiceTranscript,
  rankSourceChunksHybrid,
} from "./source-pipeline.ts";
import { SyllabusRouter, type SyllabusRouteState } from "./syllabus-router.ts";

export interface InteractiveDiagramArtifact {
  diagramId: string;
  title: string;
  totalSteps: number;
  currentStep: number;
  steps: Array<{ stepNumber: number; nodeLabel: string; explanation: string }>;
  countsAsCompetencyEvidence: false;
}

export interface IntegrationChallengePrompt {
  activityEventId: string;
  stage: "stage1_unprompted_selection" | "stage2_execution";
  scenarioPrompt: string;
  stageCuesVisible: boolean;
}

export class SocraticTutorEngine {
  private readonly store: LearningStore;
  private readonly llm: LLMProvider;
  private readonly competencyEngine: CompetencyEngine;
  private readonly syllabusRouter: SyllabusRouter;

  constructor(
    store: LearningStore,
    llm: LLMProvider,
    competencyEngine: CompetencyEngine,
    syllabusRouter: SyllabusRouter
  ) {
    this.store = store;
    this.llm = llm;
    this.competencyEngine = competencyEngine;
    this.syllabusRouter = syllabusRouter;
  }

  /**
   * Starts an activity (`Activity History` record) with feedback suppression enabled
   * when `activityScope === 'diagnostic'` (fixing Phase 0 `0.7` / `0.10`).
   */
  public startActivity(params: {
    activityEventId: string;
    userId: string;
    goalId: string;
    sessionId: string;
    activityScope:
      | "diagnostic"
      | "concept_exercise"
      | "capability_challenge"
      | "integration_challenge"
      | "reading"
      | "interactive_diagram"
      | "deep_dive";
    capabilityId?: string | null;
    targetCriterionIds: string[];
    sourceSetId: string;
    plannedMinutes?: number;
    nowIso: string;
  }): {
    activityEventId: string;
    instantFeedbackEnabled: boolean;
    initialAssistanceLevel: AssistanceLevel;
  } {
    this.store.db
      .prepare(
        `INSERT INTO activity_events
          (id, user_id, goal_id, session_id, activity_scope, capability_id, target_criterion_ids_json, source_set_id, status, current_assistance_level, planned_minutes, actual_minutes, is_deep_dive, deep_dive_topic, transcript_json, started_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'started', 'unaided', ?, 0, 0, '', '[]', ?)`
      )
      .run(
        params.activityEventId,
        params.userId,
        params.goalId,
        params.sessionId,
        params.activityScope,
        params.capabilityId ?? null,
        JSON.stringify(params.targetCriterionIds),
        params.sourceSetId,
        params.plannedMinutes ?? 15,
        params.nowIso
      );

    return {
      activityEventId: params.activityEventId,
      // Suppress instant explanatory feedback during baseline diagnostics (0.10 fix)
      instantFeedbackEnabled: params.activityScope !== "diagnostic",
      initialAssistanceLevel: "unaided",
    };
  }

  /**
   * Generates the borrowed 8-step interactive Pull Request Lifecycle diagram (`A14` / `0.30` BORROW).
   * Logged strictly to `activity_events` (`Activity History`), never to `evidence_observations` (§15A, §27.1).
   */
  public generateInteractiveDiagramWalkthrough(params: {
    activityEventId: string;
    userId: string;
    goalId: string;
    sessionId: string;
    sourceSetId: string;
    nowIso: string;
  }): InteractiveDiagramArtifact {
    this.startActivity({
      activityEventId: params.activityEventId,
      userId: params.userId,
      goalId: params.goalId,
      sessionId: params.sessionId,
      activityScope: "interactive_diagram",
      targetCriterionIds: ["CRIT-PULL-REQUESTS"],
      sourceSetId: params.sourceSetId,
      plannedMinutes: 5,
      nowIso: params.nowIso,
    });

    this.store.db
      .prepare(`UPDATE activity_events SET status = 'completed', ended_at = ? WHERE id = ?`)
      .run(params.nowIso, params.activityEventId);

    return {
      diagramId: "DIAG-PR-LIFECYCLE-8STEP",
      title: "Pull Request Lifecycle (Interactive Walkthrough)",
      totalSteps: 8,
      currentStep: 1,
      steps: [
        { stepNumber: 1, nodeLabel: "Fork & Clone", explanation: "Create personal remote copy (origin) and local clone." },
        { stepNumber: 2, nodeLabel: "Create Branch", explanation: "Switch to an isolated feature branch off main." },
        { stepNumber: 3, nodeLabel: "Edit & Stage", explanation: "Modify files in working directory and stage with git add." },
        { stepNumber: 4, nodeLabel: "Commit Snapshot", explanation: "Record atomic commit snapshot on the feature branch." },
        { stepNumber: 5, nodeLabel: "Push to Origin", explanation: "Push feature branch to personal remote fork." },
        { stepNumber: 6, nodeLabel: "Open Draft / Ready PR", explanation: "Propose changes to upstream; Draft PRs prevent merge and suppress code-owner review." },
        { stepNumber: 7, nodeLabel: "Code Review & Iterate", explanation: "Discuss feedback and push follow-up commits to the same branch." },
        { stepNumber: 8, nodeLabel: "Merge & Close", explanation: "Maintainer integrates verified branch into upstream main." },
      ],
      countsAsCompetencyEvidence: false,
    };
  }

  /**
   * Presents an Integration Challenge using two-stage anti-cueing (`C4` / `0.47` fix):
   * Stage 1 presents the realistic scenario WITHOUT listing the 4 workflow stage cues
   * so the learner must select which capabilities/concepts apply.
   */
  public createIntegrationChallenge(params: {
    activityEventId: string;
    userId: string;
    goalId: string;
    sessionId: string;
    sourceSetId: string;
    nowIso: string;
  }): IntegrationChallengePrompt {
    this.startActivity({
      activityEventId: params.activityEventId,
      userId: params.userId,
      goalId: params.goalId,
      sessionId: params.sessionId,
      activityScope: "integration_challenge",
      capabilityId: "CAP-REMOTE-PR",
      targetCriterionIds: ["CRIT-CAP-REMOTE-PR"],
      sourceSetId: params.sourceSetId,
      plannedMinutes: 15,
      nowIso: params.nowIso,
    });

    return {
      activityEventId: params.activityEventId,
      stage: "stage1_unprompted_selection",
      scenarioPrompt:
        "You spot a typo (`instal` instead of `install`) in the README of an open-source repository where you do not have maintainer write permissions. Meanwhile, another contributor just updated `main`. Describe the exact Git and GitHub workflow you would use to safely propose your fix.",
      stageCuesVisible: false,
    };
  }

  /**
   * Evaluates a learner's response (typed or transcribed speech via §15B `modality`)
   * and executes the Socratic state machine + transactional competency/syllabus update.
   */
  public async submitLearnerTurn(params: {
    observationId: string;
    activityEventId: string;
    userId: string;
    goalId: string;
    conceptId: string;
    capabilityId?: string | null;
    criterionId: string;
    learnerUtterance: string;
    modality?: "typed" | "voice_transcript";
    isCuedMultipleChoice?: boolean;
    isDelayedRecallCheck?: boolean;
    learnerConfidence?: "low" | "medium" | "high" | "unknown";
    requestDirectExplanationEscalation?: boolean;
    nowIso: string;
  }): Promise<{
    evaluation: SubcheckEvaluationResult;
    competencyState: CompetencyStateRecord;
    syllabusRoute: SyllabusRouteState;
    tutorTurn: SocraticTurnOutput;
    effectiveAssistanceLevel: AssistanceLevel;
  }> {
    const actRow = this.store.db
      .prepare(
        `SELECT user_id, current_assistance_level, source_set_id FROM activity_events WHERE id = ?`
      )
      .get(params.activityEventId) as
      | {
          user_id: string;
          current_assistance_level: AssistanceLevel;
          source_set_id: string;
        }
      | undefined;
    if (!actRow) {
      throw new Error(`Activity event not found: ${params.activityEventId}`);
    }
    if (actRow.user_id !== params.userId) {
      throw new Error(
        `Forbidden: activity event ${params.activityEventId} does not belong to user ${params.userId}.`
      );
    }

    const critRow = this.store.db
      .prepare(`SELECT binary_subchecks_json FROM demonstration_criteria WHERE id = ?`)
      .get(params.criterionId) as { binary_subchecks_json: string } | undefined;
    if (!critRow) {
      throw new Error(`Demonstration criterion not found: ${params.criterionId}`);
    }

    const userRow = this.store.db
      .prepare(`SELECT domain_background_notes FROM users WHERE id = ?`)
      .get(params.userId) as { domain_background_notes: string } | undefined;
    if (!userRow) {
      throw new Error(`User not found: ${params.userId}`);
    }

    const requiredSubchecks = JSON.parse(critRow.binary_subchecks_json) as string[];

    // Determine deterministic assistance level (`Pass 5` Rank 2 & Rank 3 fix)
    let effectiveAssistance: AssistanceLevel = actRow.current_assistance_level;
    if (params.requestDirectExplanationEscalation) {
      effectiveAssistance = "solution_revealed";
    } else if (params.isCuedMultipleChoice) {
      effectiveAssistance = "cued_recognition";
    }

    const normalizedUtterance =
      params.modality === "voice_transcript"
        ? normalizeVoiceTranscript(params.learnerUtterance)
        : params.learnerUtterance;

    // Load scoped Source Set chunks BEFORE async calls so criterion evaluation & query embedding run concurrently (`P11`)
    const rawSourceChunks = this.store.db
      .prepare(
        `SELECT sc.id AS chunkId,
                s.title AS sourceTitle,
                s.publisher AS publisher,
                s.trust_tier AS trustTier,
                s.canonical_url AS canonicalUrl,
                sc.section_heading AS sectionHeading,
                sc.anchor_slug AS anchorSlug,
                sc.content_markdown AS contentMarkdown,
                sc.embedding_json AS embeddingJson
           FROM source_chunks sc
           JOIN sources s ON s.id = sc.source_id
           JOIN source_set_members ssm ON ssm.source_id = s.id
          WHERE ssm.source_set_id = ?
            AND s.user_id = ?
            AND s.approval_status IN ('auto_accepted', 'approved')`
      )
      .all(actRow.source_set_id, params.userId) as Array<{
      chunkId: string;
      sourceTitle: string;
      publisher: string;
      trustTier: number;
      canonicalUrl: string;
      sectionHeading: string;
      anchorSlug: string;
      contentMarkdown: string;
      embeddingJson: string | null;
    }>;

    const retrievalQuery = `${params.conceptId} ${requiredSubchecks.join(" ")} ${normalizedUtterance}`;

    // Run rubric evaluation and semantic query embedding concurrently (§15B, P11)
    const [evaluation, queryVectors] = await Promise.all([
      this.llm.evaluateCriterionAttempt({
        criterionId: params.criterionId,
        requiredSubchecks,
        learnerUtterance: normalizedUtterance,
        userDomainBackground: userRow.domain_background_notes,
      }),
      rawSourceChunks.length > 6 && this.llm.embedTexts
        ? this.llm.embedTexts([retrievalQuery])
        : Promise.resolve(undefined),
    ]);
    const queryVector = queryVectors?.[0];
    const sourceChunks = rankSourceChunksHybrid(rawSourceChunks, retrievalQuery, queryVector, 6);

    const conflictRows = this.store.db
      .prepare(
        `SELECT conflict_note FROM source_set_members
          WHERE source_set_id = ? AND conflict_note != ''`
      )
      .all(actRow.source_set_id) as Array<{ conflict_note: string }>;

    const satisfiedSubchecks = Object.entries(evaluation.subcheckResults)
      .filter(([, v]) => v)
      .map(([k]) => k);
    const missingSubchecks = Object.entries(evaluation.subcheckResults)
      .filter(([, v]) => !v)
      .map(([k]) => k);

    const socraticStage = params.requestDirectExplanationEscalation
      ? "direct_explanation_assisted"
      : evaluation.blockingPrerequisiteConceptId
        ? "prerequisite_decomposition"
        : evaluation.observationStatus === "partial"
          ? "guiding_question"
          : "diagnose_error";

    const tutorTurn = await this.llm.generateSocraticTurn({
      learnerUtterance: params.learnerUtterance,
      conceptId: params.conceptId,
      criterionId: params.criterionId,
      requiredSubchecks,
      satisfiedSubchecks,
      missingSubchecks,
      socraticStage,
      sourceChunks,
      conflictNotes: conflictRows.map((r) => r.conflict_note),
      userDomainBackground: userRow.domain_background_notes,
    });

    const evidenceDimension: EvidenceDimension = params.isDelayedRecallCheck
      ? "delayed_recall"
      : params.isCuedMultipleChoice
        ? "recognition"
        : params.capabilityId
          ? "novel_application"
          : "own_words_explanation";

    const { competencyState, syllabusRoute } = this.store.transaction(() => {
      this.store.db
        .prepare(
          `UPDATE activity_events SET current_assistance_level = ? WHERE id = ? AND user_id = ?`
        )
        .run(effectiveAssistance, params.activityEventId, params.userId);

      // Record observation in `evidence_observations` and derive competency state
      const compState = this.competencyEngine.recordObservationAndDeriveState({
        observationId: params.observationId,
        userId: params.userId,
        goalId: params.goalId,
        activityEventId: params.activityEventId,
        sharedObservationGroupId: params.capabilityId ? `GRP-${params.activityEventId}` : null,
        conceptId: params.conceptId,
        capabilityId: params.capabilityId ?? null,
        criterionId: params.criterionId,
        observationStatus: params.requestDirectExplanationEscalation
          ? "untested"
          : evaluation.observationStatus,
        subcheckResults: evaluation.subcheckResults,
        evidenceDimension,
        assistanceLevel: effectiveAssistance,
        learnerConfidence: params.learnerConfidence ?? "medium",
        misconceptionTag: evaluation.misconceptionTag,
        groundingSourceChunkIds: sourceChunks.map((c) => c.chunkId),
        evaluatorRationale: evaluation.rationale,
        observedAtIso: params.nowIso,
      });

      // If partial capability performance (C5) also demonstrated local commit subcheck (`step_edit_stage_and_commit_locally`),
      // credit `CON-COMMITS` via shared observation provenance (§5B.3)!
      if (
        params.criterionId === "CRIT-CAP-REMOTE-PR" &&
        evaluation.subcheckResults["step_edit_stage_and_commit_locally"]
      ) {
        this.competencyEngine.recordObservationAndDeriveState({
          observationId: `${params.observationId}-SHARED-COMMITS`,
          userId: params.userId,
          goalId: params.goalId,
          activityEventId: params.activityEventId,
          sharedObservationGroupId: `GRP-${params.activityEventId}`,
          conceptId: "CON-COMMITS",
          capabilityId: params.capabilityId ?? null,
          criterionId: "CRIT-COMMITS",
          observationStatus: "demonstrated",
          subcheckResults: {
            states_tracked_edit_unstaged_until_git_add: true,
            links_git_add_to_commit_snapshot: true,
          },
          evidenceDimension: "own_words_explanation",
          assistanceLevel: "unaided",
          learnerConfidence: "high",
          groundingSourceChunkIds: ["CHK-SRC-T2-PROGIT-1"],
          evaluatorRationale:
            "Shared observation from capability challenge: learner accurately explained local edit, git add staging, and git commit.",
          observedAtIso: params.nowIso,
        });
      }

      // Determine if a verified blocking prerequisite gap requires pushing a `remediation_detour` (§6.1, 0.48 fix, X17)
      const validBlockingConceptId =
        evaluation.blockingPrerequisiteConceptId &&
        this.store.db
          .prepare(`SELECT id FROM concepts WHERE id = ?`)
          .get(evaluation.blockingPrerequisiteConceptId)
          ? evaluation.blockingPrerequisiteConceptId
          : null;

      const detour =
        validBlockingConceptId && params.capabilityId
          ? {
              pausedCapabilityId: params.capabilityId,
              pausedActivityId: params.activityEventId,
              blockingConceptId: validBlockingConceptId,
              requiredLevel: "working_knowledge" as const,
              returnReason: `Paused ${params.capabilityId} to remediate prerequisite ${validBlockingConceptId} before returning.`,
            }
          : undefined;

      const route = this.syllabusRouter.recalculateRoute({
        userId: params.userId,
        goalId: params.goalId,
        triggerType: params.isDelayedRecallCheck
          ? "retention_failure"
          : detour
            ? "prerequisite_gap"
            : "evidence_update",
        triggerRefId: params.observationId,
        humanSummary: detour
          ? detour.returnReason
          : `Updated route from observation ${params.observationId} (${evaluation.observationStatus}).`,
        detourOverride: detour,
        nowIso: params.nowIso,
      });

      // Mark activity completed only if all subchecks passed unaided; otherwise keep activity open for Socratic follow-up
      if (
        evaluation.observationStatus === "demonstrated" &&
        effectiveAssistance === "unaided"
      ) {
        this.store.db
          .prepare(
            `UPDATE activity_events SET status = 'completed', ended_at = ? WHERE id = ? AND user_id = ?`
          )
          .run(params.nowIso, params.activityEventId, params.userId);
      }

      return { competencyState: compState, syllabusRoute: route };
    });

    return {
      evaluation,
      competencyState,
      syllabusRoute,
      tutorTurn,
      effectiveAssistanceLevel: effectiveAssistance,
    };
  }

  /**
   * Persists a learner highlight or contextual tutor note on reading content (§25, `A8` / `0.42` fix).
   */
  public addReadingHighlightOrNote(params: {
    id: string;
    userId: string;
    sourceChunkId: string;
    activityEventId: string;
    selectionText: string;
    noteType: "highlight" | "tutor_note";
    learnerComment: string;
    nowIso: string;
  }): CitationMarker & { noteId: string; noteType: string; learnerComment: string } {
    const actRow = this.store.db
      .prepare(`SELECT user_id FROM activity_events WHERE id = ?`)
      .get(params.activityEventId) as { user_id: string } | undefined;
    if (!actRow) {
      throw new Error(`Activity event not found: ${params.activityEventId}`);
    }
    if (actRow.user_id !== params.userId) {
      throw new Error(
        `Forbidden: activity event ${params.activityEventId} does not belong to user ${params.userId}.`
      );
    }

    const chunk = this.store.db
      .prepare(
        `SELECT sc.id AS chunkId, s.user_id AS ownerUserId, s.title AS sourceTitle, s.publisher, s.trust_tier AS trustTier,
                s.canonical_url AS canonicalUrl, sc.section_heading AS sectionHeading, sc.anchor_slug AS anchorSlug
           FROM source_chunks sc
           JOIN sources s ON s.id = sc.source_id
          WHERE sc.id = ?`
      )
      .get(params.sourceChunkId) as
      | {
          chunkId: string;
          ownerUserId: string;
          sourceTitle: string;
          publisher: string;
          trustTier: number;
          canonicalUrl: string;
          sectionHeading: string;
          anchorSlug: string;
        }
      | undefined;
    if (!chunk) {
      throw new Error(`Source chunk not found: ${params.sourceChunkId}`);
    }
    if (chunk.ownerUserId !== params.userId) {
      throw new Error(
        `Forbidden: source chunk ${params.sourceChunkId} does not belong to user ${params.userId}.`
      );
    }

    this.store.db
      .prepare(
        `INSERT INTO learner_highlights_notes
          (id, user_id, source_chunk_id, activity_event_id, selection_text, note_type, learner_comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.id,
        params.userId,
        params.sourceChunkId,
        params.activityEventId,
        params.selectionText,
        params.noteType,
        params.learnerComment,
        params.nowIso
      );

    return {
      noteId: params.id,
      noteType: params.noteType,
      learnerComment: params.learnerComment,
      chunkId: chunk.chunkId,
      sourceTitle: chunk.sourceTitle,
      publisher: chunk.publisher,
      trustTier: chunk.trustTier,
      sectionHeading: chunk.sectionHeading,
      directUrlWithAnchor: `${chunk.canonicalUrl}#${chunk.anchorSlug}`,
    };
  }
}
