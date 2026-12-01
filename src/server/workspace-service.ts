/**
 * 3-Pane Workspace Application Service (src/server/workspace-service.ts)
 * Orchestrates the verified Slice 1A.1 engines (`LearningStore`, `CompetencyEngine`,
 * `SyllabusRouter`, `SocraticTutorEngine`) into a unified ViewModel and action API
 * for the 3-Pane Workspace UI (`Slice 1A.2`).
 */

import { seedGitLearningEnvironment, type SeededGitEnvironment } from "../db/seed-git-goal.ts";
import { LearningStore, type AssistanceLevel, type CompetencyLevel } from "../db/store.ts";
import { CompetencyEngine, type CompetencyStateRecord } from "../engine/competency.ts";
import {
  GoalOrchestrator,
  type GoalInterviewInput,
} from "../engine/goal-orchestrator.ts";
import {
  SocraticTutorEngine,
  type IntegrationChallengePrompt,
  type InteractiveDiagramArtifact,
} from "../engine/socratic-tutor.ts";
import {
  chunkDocumentByHeadings,
  extractTextFromPdfBufferAsync,
  SourceAcquisitionPipeline,
} from "../engine/source-pipeline.ts";
import {
  SyllabusRouter,
  type SessionResumeBriefing,
  type SyllabusRouteState,
} from "../engine/syllabus-router.ts";
import { createLLMProvider } from "../lib/llm/gemini-provider.ts";
import {
  type LLMProvider,
  type SocraticTurnOutput,
  type SubcheckEvaluationResult,
} from "../lib/llm/provider.ts";
import {
  ensureUserRecord,
  getActiveAuthMode,
  type AuthMode,
} from "./auth.ts";

export interface ConceptNodeView {
  id: string;
  canonicalName: string;
  domain: string;
  description: string;
  targetCompetencyLevel: CompetencyLevel;
  prerequisites: Array<{
    prerequisiteId: string;
    isBlocking: boolean;
    requiredLevel: CompetencyLevel;
  }>;
  criterion: {
    id: string;
    criterionStatement: string;
    binarySubchecks: string[];
  } | null;
  competencyState: CompetencyStateRecord;
}

export interface CapabilityNodeView {
  id: string;
  title: string;
  description: string;
  sequenceOrder: number;
  prerequisiteReady: boolean;
  blockingConcepts: Array<{
    conceptId: string;
    requiredLevel: CompetencyLevel;
  }>;
  criterion: {
    id: string;
    criterionStatement: string;
    binarySubchecks: string[];
  } | null;
  competencyState: CompetencyStateRecord;
}

export interface SourceChunkView {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  publisher: string;
  trustTier: number;
  authorityJustification: string;
  canonicalUrl: string;
  sectionHeading: string;
  anchorSlug: string;
  directUrlWithAnchor: string;
  contentMarkdown: string;
  conflictNote: string;
}

export interface WorkspaceViewModel {
  authMode?: AuthMode;
  bugReportUrl?: string;
  user: {
    id: string;
    displayName: string;
    domainBackgroundNotes: string;
  };
  goals: Array<{
    id: string;
    title: string;
    outcomeStatement: string;
    plannedSessionMinutes: number;
    recommendedWeeklySessions: number;
    status: string;
    synthesisSource?: string;
  }>;
  activeGoal: {
    id: string;
    title: string;
    outcomeStatement: string;
    plannedSessionMinutes: number;
    recommendedWeeklySessions: number;
    status: string;
    synthesisSource?: string;
  };
  sourceSetId: string;
  syllabusRoute: SyllabusRouteState;
  routeRevisions: Array<{
    id: string;
    routeVersion: number;
    triggerType: string;
    humanSummary: string;
    createdAt: string;
  }>;
  concepts: ConceptNodeView[];
  capabilities: CapabilityNodeView[];
  engagementState: {
    typicalDurationMinutes: number;
    daysSinceLastSession: number;
    consecutiveDeferrals: number;
    retentionVerificationDue: boolean;
    goalReviewRecommended: boolean;
    goalReviewReasons: string[];
  };
  sessionResumeBriefing: SessionResumeBriefing;
  sourceChunks: SourceChunkView[];
  highlightsAndNotes: Array<{
    id: string;
    sourceChunkId: string;
    activityEventId: string;
    selectionText: string;
    noteType: string;
    learnerComment: string;
    createdAt: string;
    directUrlWithAnchor: string;
  }>;
  recentActivities: Array<{
    id: string;
    activityScope: string;
    status: string;
    currentAssistanceLevel: AssistanceLevel;
    instantFeedbackEnabled: boolean;
    startedAt: string;
    endedAt: string | null;
  }>;
  recentObservations: Array<{
    id: string;
    activityEventId: string;
    conceptId: string;
    capabilityId: string | null;
    criterionId: string;
    observationStatus: string;
    evidenceDimension: string;
    assistanceLevel: AssistanceLevel;
    learnerConfidence: string;
    misconceptionTag: string;
    evaluatorRationale: string;
    subcheckResults: Record<string, boolean>;
    observedAt: string;
  }>;
  snapshots: Array<{
    id: string;
    snapshotVersion: number;
    reason: string;
    createdAt: string;
  }>;
  pendingCandidateSources: Array<{
    id: string;
    title: string;
    publisher: string;
    trustTier: number;
    canonicalUrl: string;
    approvalStatus: string;
  }>;
}

export class WorkspaceService {
  public store: LearningStore;
  public seeded: SeededGitEnvironment;
  public llm: LLMProvider;
  public competency: CompetencyEngine;
  public router: SyllabusRouter;
  public tutor: SocraticTutorEngine;
  public goalOrchestrator: GoalOrchestrator;
  public sourcePipeline: SourceAcquisitionPipeline;
  private counter = 1;

  constructor(dbPath = ":memory:", llm?: LLMProvider) {
    this.store = new LearningStore(dbPath);
    this.seeded = seedGitLearningEnvironment(this.store, "2026-11-01T20:00:00Z");
    this.llm = llm ?? createLLMProvider();
    this.competency = new CompetencyEngine(this.store);
    this.router = new SyllabusRouter(this.store, this.competency);
    this.tutor = new SocraticTutorEngine(
      this.store,
      this.llm,
      this.competency,
      this.router
    );
    this.goalOrchestrator = new GoalOrchestrator(this.store, this.competency, this.llm);
    this.sourcePipeline = new SourceAcquisitionPipeline(this.store);
    const countRow = this.store.db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM activity_events) +
                (SELECT COUNT(*) FROM evidence_observations) +
                (SELECT COUNT(*) FROM learner_highlights_notes) +
                (SELECT COUNT(*) FROM learner_state_snapshots) +
                (SELECT COUNT(*) FROM learning_goals) AS total`
      )
      .get() as { total: number } | undefined;
    this.counter = 1 + (countRow?.total ?? 0);
  }

  private nextId(prefix: string): string {
    while (true) {
      const candidate = `${prefix}-${String(this.counter++).padStart(3, "0")}`;
      const taken = this.store.db
        .prepare(
          `SELECT 1 FROM activity_events WHERE id = ?
            UNION ALL SELECT 1 FROM evidence_observations WHERE id = ?
            UNION ALL SELECT 1 FROM learner_highlights_notes WHERE id = ?
            UNION ALL SELECT 1 FROM learner_state_snapshots WHERE id = ?
            UNION ALL SELECT 1 FROM learning_goals WHERE id = ?
            LIMIT 1`
        )
        .get(candidate, candidate, candidate, candidate, candidate);
      if (!taken) {
        return candidate;
      }
    }
  }

  private allocateUniqueGoalId(requestedGoalId: string, activeUserId: string): string {
    const checkStmt = this.store.db.prepare(`SELECT id FROM learning_goals WHERE id = ?`);
    if (!checkStmt.get(requestedGoalId)) {
      return requestedGoalId;
    }
    const base = `${requestedGoalId}-${activeUserId}`;
    if (!checkStmt.get(base)) {
      return base;
    }
    let attempt = 2;
    while (checkStmt.get(`${base}-${attempt}`)) {
      attempt++;
    }
    return `${base}-${attempt}`;
  }

  public ensureUserWorkspace(
    userId?: string,
    authProvider: "local_uat" | "supabase_jwt" = "local_uat",
    nowIso = new Date().toISOString()
  ): string {
    const resolvedUserId = userId ?? this.seeded.userId;
    if (resolvedUserId === this.seeded.userId) {
      return resolvedUserId;
    }

    ensureUserRecord(this.store, resolvedUserId, authProvider, nowIso);

    const existingGoal = this.store.db
      .prepare(`SELECT id FROM learning_goals WHERE user_id = ? LIMIT 1`)
      .get(resolvedUserId) as { id: string } | undefined;

    if (!existingGoal) {
      this.goalOrchestrator.conductGoalCreationInterview({
        userId: resolvedUserId,
        goalId: this.allocateUniqueGoalId(`GOAL-GIT-${resolvedUserId}`, resolvedUserId),
        templateId: "TEMPLATE-PYTHON-CLI",
        title: `Git & Python Starter Workspace (${resolvedUserId})`,
        nowIso,
      });
    }

    return resolvedUserId;
  }

  private resolveGoalId(requestedGoalId?: string, userId?: string): string {
    const activeUserId = userId ?? this.seeded.userId;
    if (requestedGoalId) {
      const owned = this.store.db
        .prepare(`SELECT id FROM learning_goals WHERE id = ? AND user_id = ?`)
        .get(requestedGoalId, activeUserId) as { id: string } | undefined;
      if (owned) {
        return owned.id;
      }
    }
    if (activeUserId === this.seeded.userId) {
      return this.seeded.primaryGoalId;
    }
    const firstOwned = this.store.db
      .prepare(`SELECT id FROM learning_goals WHERE user_id = ? ORDER BY created_at ASC LIMIT 1`)
      .get(activeUserId) as { id: string } | undefined;
    if (!firstOwned) {
      this.ensureUserWorkspace(activeUserId);
      const created = this.store.db
        .prepare(`SELECT id FROM learning_goals WHERE user_id = ? ORDER BY created_at ASC LIMIT 1`)
        .get(activeUserId) as { id: string } | undefined;
      if (created) {
        return created.id;
      }
    }
    return firstOwned ? firstOwned.id : this.seeded.primaryGoalId;
  }

  private buildBugReportUrl(params: {
    userId: string;
    goalId: string;
    routeVersion: number;
    activityId?: string;
  }): string {
    const base =
      process.env.MS_FORM_BUG_URL?.trim() ||
      "https://forms.office.com/r/learningtool-uat-feedback";
    const sep = base.includes("?") ? "&" : "?";
    const qs = new URLSearchParams({
      goalId: params.goalId,
      userId: params.userId,
      routeVersion: String(params.routeVersion),
      activityId: params.activityId ?? "none",
    });
    return `${base}${sep}${qs.toString()}`;
  }

  private resolveSourceSetId(goalId: string): string {
    const row = this.store.db
      .prepare(`SELECT id FROM source_sets WHERE goal_id = ? LIMIT 1`)
      .get(goalId) as { id: string } | undefined;
    return row ? row.id : this.seeded.sourceSetId;
  }

  public getWorkspaceState(
    requestedGoalId?: string,
    userId?: string,
    authModeOverride?: AuthMode,
    options?: { includeSourceChunks?: boolean }
  ): WorkspaceViewModel {
    const activeUserId = this.ensureUserWorkspace(userId);
    const resolvedId = this.resolveGoalId(requestedGoalId, activeUserId);
    const goals = this.store.db
      .prepare(
        `SELECT id, title, outcome_statement AS outcomeStatement,
                planned_session_minutes AS plannedSessionMinutes,
                recommended_weekly_sessions AS recommendedWeeklySessions,
                status,
                synthesis_source AS synthesisSource
           FROM learning_goals
          WHERE user_id = ?
          ORDER BY created_at ASC`
      )
      .all(activeUserId) as WorkspaceViewModel["goals"];

    const activeGoal =
      goals.find((g) => g.id === resolvedId) ??
      goals.find((g) => g.id === this.seeded.primaryGoalId) ??
      goals[0];

    const userRow = this.store.db
      .prepare(
        `SELECT id, email AS displayName, domain_background_notes AS domainBackgroundNotes
           FROM users
          WHERE id = ?`
      )
      .get(activeUserId) as WorkspaceViewModel["user"];

    const syllabusRoute = this.router.getRoute(activeGoal.id);

    const routeRevisions = this.store.db
      .prepare(
        `SELECT id, route_version AS routeVersion, trigger_type AS triggerType,
                human_summary AS humanSummary, created_at AS createdAt
           FROM route_revisions
          WHERE goal_id = ?
          ORDER BY route_version DESC
          LIMIT 15`
      )
      .all(activeGoal.id) as WorkspaceViewModel["routeRevisions"];

    const goalConceptRows = this.store.db
      .prepare(
        `SELECT c.id, c.title AS canonicalName, c.canonical_domain AS domain, c.description,
                gc.target_competency_level AS targetCompetencyLevel
           FROM goal_concepts gc
           JOIN concepts c ON c.id = gc.concept_id
          WHERE gc.goal_id = ?
          ORDER BY c.id ASC`
      )
      .all(activeGoal.id) as Array<{
      id: string;
      canonicalName: string;
      domain: string;
      description: string;
      targetCompetencyLevel: CompetencyLevel;
    }>;

    const concepts: ConceptNodeView[] = goalConceptRows.map((c) => {
      const prereqs = this.store.db
        .prepare(
          `SELECT prerequisite_concept_id AS prerequisiteId,
                  is_blocking AS isBlocking,
                  default_required_level AS requiredLevel
             FROM concept_dependencies
            WHERE parent_concept_id = ?`
        )
        .all(c.id) as Array<{
        prerequisiteId: string;
        isBlocking: number;
        requiredLevel: CompetencyLevel;
      }>;

      const crit = this.store.db
        .prepare(
          `SELECT id, observable_behavior_rubric AS criterionStatement, binary_subchecks_json
             FROM demonstration_criteria
            WHERE target_type = 'concept' AND target_id = ?
            ORDER BY CASE WHEN goal_id = ? THEN 0 ELSE 1 END
            LIMIT 1`
        )
        .get(c.id, activeGoal.id) as
        | { id: string; criterionStatement: string; binary_subchecks_json: string }
        | undefined;

      return {
        id: c.id,
        canonicalName: c.canonicalName,
        domain: c.domain,
        description: c.description,
        targetCompetencyLevel: c.targetCompetencyLevel,
        prerequisites: prereqs.map((p) => ({
          prerequisiteId: p.prerequisiteId,
          isBlocking: Boolean(p.isBlocking),
          requiredLevel: p.requiredLevel,
        })),
        criterion: crit
          ? {
              id: crit.id,
              criterionStatement: crit.criterionStatement,
              binarySubchecks: JSON.parse(crit.binary_subchecks_json),
            }
          : null,
        competencyState: this.competency.getCompetencyState(
          activeUserId,
          "concept",
          c.id
        ),
      };
    });

    const capabilityRows = this.store.db
      .prepare(
        `SELECT id, title, action_description AS description, sequence_order AS sequenceOrder
           FROM capabilities
          WHERE goal_id = ?
          ORDER BY sequence_order ASC`
      )
      .all(activeGoal.id) as Array<{
      id: string;
      title: string;
      description: string;
      sequenceOrder: number;
    }>;

    const capabilities: CapabilityNodeView[] = capabilityRows.map((cap) => {
      const blockingConcepts = this.store.db
        .prepare(
          `SELECT concept_id AS conceptId, required_concept_level AS requiredLevel
             FROM capability_concepts
            WHERE capability_id = ? AND is_blocking = 1`
        )
        .all(cap.id) as Array<{ conceptId: string; requiredLevel: CompetencyLevel }>;

      const crit = this.store.db
        .prepare(
          `SELECT id, observable_behavior_rubric AS criterionStatement, binary_subchecks_json
             FROM demonstration_criteria
            WHERE target_type = 'capability' AND target_id = ?
            ORDER BY CASE WHEN goal_id = ? THEN 0 ELSE 1 END
            LIMIT 1`
        )
        .get(cap.id, activeGoal.id) as
        | { id: string; criterionStatement: string; binary_subchecks_json: string }
        | undefined;

      const pathEntry = syllabusRoute.capabilityPath.find((p) => p.capabilityId === cap.id);

      return {
        id: cap.id,
        title: cap.title,
        description: cap.description,
        sequenceOrder: cap.sequenceOrder,
        prerequisiteReady: pathEntry?.prerequisiteReady ?? false,
        blockingConcepts,
        criterion: crit
          ? {
              id: crit.id,
              criterionStatement: crit.criterionStatement,
              binarySubchecks: JSON.parse(crit.binary_subchecks_json),
            }
          : null,
        competencyState: this.competency.getCompetencyState(
          activeUserId,
          "capability",
          cap.id
        ),
      };
    });

    const engRow = this.store.db
      .prepare(
        `SELECT typical_duration_minutes, days_since_last_session, consecutive_deferrals,
                retention_verification_due, goal_review_recommended, goal_review_reasons_json
           FROM learning_engagement_state
          WHERE user_id = ? AND goal_id = ?`
      )
      .get(activeUserId, activeGoal.id) as
      | {
          typical_duration_minutes: number;
          days_since_last_session: number;
          consecutive_deferrals: number;
          retention_verification_due: number;
          goal_review_recommended: number;
          goal_review_reasons_json: string;
        }
      | undefined;

    const engagementState = {
      typicalDurationMinutes: engRow?.typical_duration_minutes ?? activeGoal.plannedSessionMinutes,
      daysSinceLastSession: engRow?.days_since_last_session ?? 0,
      consecutiveDeferrals: engRow?.consecutive_deferrals ?? 0,
      retentionVerificationDue: Boolean(engRow?.retention_verification_due),
      goalReviewRecommended: Boolean(engRow?.goal_review_recommended),
      goalReviewReasons: engRow ? JSON.parse(engRow.goal_review_reasons_json) : [],
    };

    const sessionResumeBriefing = this.router.buildSessionResumeBriefing(
      activeUserId,
      activeGoal.id
    );

    const activeSourceSetId = this.resolveSourceSetId(activeGoal.id);
    const includeSourceChunks = options?.includeSourceChunks ?? true;

    const chunkRows = includeSourceChunks
      ? (this.store.db
          .prepare(
            `SELECT sc.id AS chunkId,
                    s.id AS sourceId,
                    s.title AS sourceTitle,
                    s.publisher AS publisher,
                    s.trust_tier AS trustTier,
                    COALESCE(ssm.context_role, 'learner_context') AS authorityJustification,
                    s.canonical_url AS canonicalUrl,
                    sc.section_heading AS sectionHeading,
                    sc.anchor_slug AS anchorSlug,
                    sc.content_markdown AS contentMarkdown,
                    COALESCE(ssm.conflict_note, '') AS conflictNote
               FROM source_chunks sc
               JOIN sources s ON s.id = sc.source_id
               JOIN source_set_members ssm ON ssm.source_id = s.id AND ssm.source_set_id = ?
              WHERE s.approval_status IN ('auto_accepted', 'approved')
                AND s.user_id = ?
              ORDER BY s.trust_tier ASC, sc.id ASC`
          )
          .all(activeSourceSetId, activeUserId) as Array<
          Omit<SourceChunkView, "directUrlWithAnchor">
        >)
      : [];

    const sourceChunks: SourceChunkView[] = chunkRows.map((ch) => ({
      ...ch,
      directUrlWithAnchor: `${ch.canonicalUrl}#${ch.anchorSlug}`,
    }));

    const noteRows = this.store.db
      .prepare(
        `SELECT n.id, n.source_chunk_id AS sourceChunkId, n.activity_event_id AS activityEventId,
                n.selection_text AS selectionText, n.note_type AS noteType,
                n.learner_comment AS learnerComment, n.created_at AS createdAt,
                s.canonical_url AS canonicalUrl, sc.anchor_slug AS anchorSlug
           FROM learner_highlights_notes n
           JOIN source_chunks sc ON sc.id = n.source_chunk_id
           JOIN sources s ON s.id = sc.source_id
          WHERE n.user_id = ?
          ORDER BY n.created_at DESC`
      )
      .all(activeUserId) as Array<{
      id: string;
      sourceChunkId: string;
      activityEventId: string;
      selectionText: string;
      noteType: string;
      learnerComment: string;
      createdAt: string;
      canonicalUrl: string;
      anchorSlug: string;
    }>;

    const highlightsAndNotes = noteRows.map((n) => ({
      id: n.id,
      sourceChunkId: n.sourceChunkId,
      activityEventId: n.activityEventId,
      selectionText: n.selectionText,
      noteType: n.noteType,
      learnerComment: n.learnerComment,
      createdAt: n.createdAt,
      directUrlWithAnchor: `${n.canonicalUrl}#${n.anchorSlug}`,
    }));

    const actRows = this.store.db
      .prepare(
        `SELECT id, activity_scope AS activityScope, status,
                current_assistance_level AS currentAssistanceLevel,
                started_at AS startedAt, ended_at AS endedAt
           FROM activity_events
          WHERE user_id = ? AND goal_id = ?
          ORDER BY rowid DESC
          LIMIT 20`
      )
      .all(activeUserId, activeGoal.id) as Array<{
      id: string;
      activityScope: string;
      status: string;
      currentAssistanceLevel: AssistanceLevel;
      startedAt: string;
      endedAt: string | null;
    }>;

    const recentActivities = actRows.map((a) => ({
      ...a,
      instantFeedbackEnabled: a.activityScope !== "diagnostic",
    }));

    const obsRows = this.store.db
      .prepare(
        `SELECT id, activity_event_id AS activityEventId, concept_id AS conceptId,
                capability_id AS capabilityId, criterion_id AS criterionId,
                observation_status AS observationStatus, evidence_dimension AS evidenceDimension,
                assistance_level AS assistanceLevel, learner_confidence AS learnerConfidence,
                misconception_tag AS misconceptionTag, evaluator_rationale AS evaluatorRationale,
                subcheck_results_json AS subcheckResultsJson, observed_at AS observedAt
           FROM evidence_observations
          WHERE user_id = ?
          ORDER BY rowid DESC
          LIMIT 25`
      )
      .all(activeUserId) as Array<{
      id: string;
      activityEventId: string;
      conceptId: string;
      capabilityId: string | null;
      criterionId: string;
      observationStatus: string;
      evidenceDimension: string;
      assistanceLevel: AssistanceLevel;
      learnerConfidence: string;
      misconceptionTag: string;
      evaluatorRationale: string;
      subcheckResultsJson: string;
      observedAt: string;
    }>;

    const recentObservations = obsRows.map((o) => ({
      id: o.id,
      activityEventId: o.activityEventId,
      conceptId: o.conceptId,
      capabilityId: o.capabilityId,
      criterionId: o.criterionId,
      observationStatus: o.observationStatus,
      evidenceDimension: o.evidenceDimension,
      assistanceLevel: o.assistanceLevel,
      learnerConfidence: o.learnerConfidence,
      misconceptionTag: o.misconceptionTag,
      evaluatorRationale: o.evaluatorRationale,
      subcheckResults: JSON.parse(o.subcheckResultsJson),
      observedAt: o.observedAt,
    }));

    const snapshots = this.store.db
      .prepare(
        `SELECT id, snapshot_version AS snapshotVersion, reason, created_at AS createdAt
           FROM learner_state_snapshots
          WHERE user_id = ? AND goal_id = ?
          ORDER BY snapshot_version DESC`
      )
      .all(activeUserId, activeGoal.id) as WorkspaceViewModel["snapshots"];

    const pendingCandidateSources = this.store.db
      .prepare(
        `SELECT id, title, publisher, trust_tier AS trustTier,
                canonical_url AS canonicalUrl, approval_status AS approvalStatus
           FROM sources
          WHERE user_id = ? AND approval_status = 'pending_learner'
          ORDER BY created_at DESC`
      )
      .all(activeUserId) as WorkspaceViewModel["pendingCandidateSources"];

    return {
      authMode: getActiveAuthMode(authModeOverride),
      bugReportUrl: this.buildBugReportUrl({
        userId: activeUserId,
        goalId: activeGoal.id,
        routeVersion: syllabusRoute.routeVersion,
        activityId: recentActivities[0]?.id,
      }),
      user: userRow,
      goals,
      activeGoal,
      sourceSetId: activeSourceSetId,
      syllabusRoute,
      routeRevisions,
      concepts,
      capabilities,
      engagementState,
      sessionResumeBriefing,
      sourceChunks,
      highlightsAndNotes,
      recentActivities,
      recentObservations,
      snapshots,
      pendingCandidateSources,
    };
  }

  public startWorkspaceActivity(params: {
    userId?: string;
    goalId?: string;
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
    activityEventId?: string;
    nowIso?: string;
  }): {
    activity: {
      activityEventId: string;
      instantFeedbackEnabled: boolean;
      initialAssistanceLevel: AssistanceLevel;
    };
    integrationChallenge?: IntegrationChallengePrompt;
    diagram?: InteractiveDiagramArtifact;
    workspace: WorkspaceViewModel;
  } {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const sourceSetId = this.resolveSourceSetId(goalId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const activityEventId = params.activityEventId ?? this.nextId("ACT");

    if (params.activityScope === "interactive_diagram") {
      const diagram = this.tutor.generateInteractiveDiagramWalkthrough({
        activityEventId,
        userId: activeUserId,
        goalId,
        sessionId: "SESS-UI",
        sourceSetId,
        nowIso,
      });
      return {
        activity: {
          activityEventId,
          instantFeedbackEnabled: true,
          initialAssistanceLevel: "unaided",
        },
        diagram,
        workspace: this.getWorkspaceState(goalId, activeUserId),
      };
    }

    if (params.activityScope === "integration_challenge") {
      const integrationChallenge = this.tutor.createIntegrationChallenge({
        activityEventId,
        userId: activeUserId,
        goalId,
        sessionId: "SESS-UI",
        sourceSetId,
        nowIso,
      });
      return {
        activity: {
          activityEventId,
          instantFeedbackEnabled: true,
          initialAssistanceLevel: "unaided",
        },
        integrationChallenge,
        workspace: this.getWorkspaceState(goalId, activeUserId),
      };
    }

    const activity = this.tutor.startActivity({
      activityEventId,
      userId: activeUserId,
      goalId,
      sessionId: "SESS-UI",
      activityScope: params.activityScope,
      capabilityId: params.capabilityId ?? null,
      targetCriterionIds: params.targetCriterionIds,
      sourceSetId,
      nowIso,
    });

    return {
      activity,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public async submitWorkspaceTurn(params: {
    userId?: string;
    goalId?: string;
    activityEventId?: string;
    observationId?: string;
    conceptId: string;
    capabilityId?: string | null;
    criterionId: string;
    learnerUtterance: string;
    modality?: "typed" | "voice_transcript";
    isCuedMultipleChoice?: boolean;
    isDelayedRecallCheck?: boolean;
    learnerConfidence?: "low" | "medium" | "high" | "unknown";
    requestDirectExplanationEscalation?: boolean;
    nowIso?: string;
  }): Promise<{
    turnResult: {
      evaluation: SubcheckEvaluationResult;
      competencyState: CompetencyStateRecord;
      syllabusRoute: SyllabusRouteState;
      tutorTurn: SocraticTurnOutput;
      effectiveAssistanceLevel: AssistanceLevel;
    };
    workspace: WorkspaceViewModel;
  }> {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();

    let activityEventId = params.activityEventId;
    if (!activityEventId) {
      const existingAct = this.store.db
        .prepare(
          `SELECT id FROM activity_events
            WHERE user_id = ? AND goal_id = ?
              AND status = 'started'
              AND current_assistance_level = 'unaided'
            ORDER BY rowid DESC LIMIT 1`
        )
        .get(activeUserId, goalId) as { id: string } | undefined;

      if (existingAct) {
        activityEventId = existingAct.id;
      } else {
        activityEventId = this.nextId("ACT");
        this.tutor.startActivity({
          activityEventId,
          userId: activeUserId,
          goalId,
          sessionId: "SESS-UI",
          activityScope: params.capabilityId ? "integration_challenge" : "concept_exercise",
          capabilityId: params.capabilityId ?? null,
          targetCriterionIds: [params.criterionId],
          sourceSetId: this.resolveSourceSetId(goalId),
          nowIso,
        });
      }
    }

    const observationId = params.observationId ?? this.nextId("OBS");

    const turnResult = await this.tutor.submitLearnerTurn({
      observationId,
      activityEventId,
      userId: activeUserId,
      goalId,
      conceptId: params.conceptId,
      capabilityId: params.capabilityId ?? null,
      criterionId: params.criterionId,
      learnerUtterance: params.learnerUtterance,
      modality: params.modality ?? "typed",
      isCuedMultipleChoice: params.isCuedMultipleChoice ?? false,
      isDelayedRecallCheck: params.isDelayedRecallCheck ?? false,
      learnerConfidence: params.learnerConfidence ?? "medium",
      requestDirectExplanationEscalation: params.requestDirectExplanationEscalation ?? false,
      nowIso,
    });

    return {
      turnResult,
      workspace: this.getWorkspaceState(goalId, activeUserId, undefined, {
        includeSourceChunks: false,
      }),
    };
  }

  public addWorkspaceNote(params: {
    userId?: string;
    goalId?: string;
    sourceChunkId: string;
    activityEventId?: string;
    selectionText: string;
    noteType: "highlight" | "tutor_note";
    learnerComment: string;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();

    let activityEventId = params.activityEventId;
    if (!activityEventId) {
      const existingAct = this.store.db
        .prepare(
          `SELECT id FROM activity_events
            WHERE user_id = ? AND goal_id = ?
              AND status = 'started'
              AND current_assistance_level = 'unaided'
            ORDER BY rowid DESC LIMIT 1`
        )
        .get(activeUserId, goalId) as { id: string } | undefined;
      if (existingAct) {
        activityEventId = existingAct.id;
      } else {
        activityEventId = this.nextId("ACT-READ");
        this.tutor.startActivity({
          activityEventId,
          userId: activeUserId,
          goalId,
          sessionId: "SESS-UI",
          activityScope: "reading",
          targetCriterionIds: ["CRIT-PULL-REQUESTS"],
          sourceSetId: this.resolveSourceSetId(goalId),
          nowIso,
        });
      }
    }

    const savedNote = this.tutor.addReadingHighlightOrNote({
      id: this.nextId("NOTE"),
      userId: activeUserId,
      sourceChunkId: params.sourceChunkId,
      activityEventId,
      selectionText: params.selectionText,
      noteType: params.noteType,
      learnerComment: params.learnerComment,
      nowIso,
    });

    return {
      savedNote,
      workspace: this.getWorkspaceState(goalId, activeUserId, undefined, {
        includeSourceChunks: false,
      }),
    };
  }

  public recordWorkspaceDeepDive(params: {
    userId?: string;
    goalId?: string;
    topic: string;
    minutesSpent: number;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const route = this.router.recordDeepDiveAndCheckDrift({
      userId: activeUserId,
      goalId,
      topic: params.topic,
      minutesSpent: params.minutesSpent,
      nowIso,
    });
    return {
      route,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public updateWorkspacePace(params: {
    userId?: string;
    goalId?: string;
    newPlannedSessionMinutes?: number;
    daysSinceLastSession?: number;
    consecutiveDeferrals?: number;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const result = this.router.updateEngagementAndPace({
      userId: activeUserId,
      goalId,
      newPlannedSessionMinutes: params.newPlannedSessionMinutes,
      daysSinceLastSession: params.daysSinceLastSession,
      consecutiveDeferrals: params.consecutiveDeferrals,
      nowIso,
    });
    return {
      ...result,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public createWorkspaceRelatedGoal(params?: {
    userId?: string;
    newGoalId?: string;
    title?: string;
    outcomeStatement?: string;
    sharedConceptIds?: string[];
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params?.userId);
    const nowIso = params?.nowIso ?? new Date().toISOString();
    const requestedGoalId = params?.newGoalId ?? "GOAL-DOC-PR-02";
    const existing = this.store.db
      .prepare(`SELECT id FROM learning_goals WHERE id IN (?, ?) AND user_id = ? LIMIT 1`)
      .get(requestedGoalId, `${requestedGoalId}-${activeUserId}`, activeUserId) as
      | { id: string }
      | undefined;

    if (existing) {
      return {
        reuseSummary: null,
        workspace: this.getWorkspaceState(existing.id, activeUserId),
      };
    }

    const newGoalId = this.allocateUniqueGoalId(requestedGoalId, activeUserId);

    const reuseSummary = this.router.createRelatedGoalWithKnowledgeReuse({
      userId: activeUserId,
      newGoalId,
      title:
        params?.title ??
        "Contribute Open-Source Documentation Correction via GitHub PR",
      outcomeStatement:
        params?.outcomeStatement ??
        "Fix a documentation typo in an upstream open-source project via fork, branch, and PR.",
      sharedConceptIds: params?.sharedConceptIds ?? [
        "CON-BRANCH-ISOLATION",
        "CON-REMOTE-FORK",
        "CON-PULL-REQUESTS",
      ],
      nowIso,
    });

    return {
      reuseSummary,
      workspace: this.getWorkspaceState(newGoalId, activeUserId),
    };
  }

  public createWorkspaceSnapshot(params: {
    userId?: string;
    goalId?: string;
    reason?: string;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const snapshotVersion = this.competency.createStateSnapshot(
      this.nextId("SNAP"),
      activeUserId,
      goalId,
      params.reason ?? "User-requested §29 state checkpoint",
      nowIso
    );
    return {
      snapshotVersion,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public rollbackWorkspaceSnapshot(params: {
    userId?: string;
    goalId?: string;
    snapshotVersion: number;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    this.competency.rollbackToSnapshot(
      activeUserId,
      goalId,
      params.snapshotVersion
    );
    this.router.recalculateRoute({
      userId: activeUserId,
      goalId,
      triggerType: "rollback",
      triggerRefId: `SNAP-V${params.snapshotVersion}`,
      humanSummary: `Restored learner competency state to Snapshot v${params.snapshotVersion} (§29 rollback; Activity & Evidence History preserved).`,
      nowIso,
    });
    return {
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public createGoalViaInterview(params: {
    userId?: string;
    goalId?: string;
    templateId?: "TEMPLATE-PYTHON-CLI" | "TEMPLATE-AV-DSP-QSYS" | "TEMPLATE-PMI-PMP";
    title?: string;
    outcomeStatement?: string;
    domainBackgroundNotesUpdate?: string;
    plannedSessionMinutes?: number;
    recommendedWeeklySessions?: number;
    customConcepts?: GoalInterviewInput["customConcepts"];
    customConceptEdges?: GoalInterviewInput["customConceptEdges"];
    customCapabilities?: GoalInterviewInput["customCapabilities"];
    customCapabilityEdges?: GoalInterviewInput["customCapabilityEdges"];
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.allocateUniqueGoalId(
      params.goalId ?? this.nextId("GOAL-CUSTOM"),
      activeUserId
    );
    const nowIso = params.nowIso ?? new Date().toISOString();
    const creationResult = this.goalOrchestrator.conductGoalCreationInterview({
      userId: activeUserId,
      goalId,
      templateId: params.templateId,
      title: params.title,
      outcomeStatement: params.outcomeStatement,
      domainBackgroundNotesUpdate: params.domainBackgroundNotesUpdate,
      plannedSessionMinutes: params.plannedSessionMinutes,
      recommendedWeeklySessions: params.recommendedWeeklySessions,
      customConcepts: params.customConcepts,
      customConceptEdges: params.customConceptEdges,
      customCapabilities: params.customCapabilities,
      customCapabilityEdges: params.customCapabilityEdges,
      nowIso,
    });

    return {
      creationResult,
      workspace: this.getWorkspaceState(creationResult.goalId, activeUserId),
    };
  }

  /**
   * NotebookLM-style async Goal Creation (`Slice 2A`):
   * Supports templates, explicit custom concepts, OR any arbitrary freeform `topic` (optionally
   * grounded in uploaded `rawSourceText` / `sourceExcerpts`), synthesizing a valid cycle-free DAG
   * and grading checks automatically.
   */
  public async createGoalWithSynthesis(params: {
    userId?: string;
    goalId?: string;
    templateId?: "TEMPLATE-PYTHON-CLI" | "TEMPLATE-AV-DSP-QSYS" | "TEMPLATE-PMI-PMP";
    topic?: string;
    title?: string;
    outcomeStatement?: string;
    domainBackgroundNotesUpdate?: string;
    plannedSessionMinutes?: number;
    recommendedWeeklySessions?: number;
    rawSourceText?: string;
    sourceTitle?: string;
    sourcePublisher?: string;
    customConcepts?: GoalInterviewInput["customConcepts"];
    customConceptEdges?: GoalInterviewInput["customConceptEdges"];
    customCapabilities?: GoalInterviewInput["customCapabilities"];
    customCapabilityEdges?: GoalInterviewInput["customCapabilityEdges"];
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.allocateUniqueGoalId(
      params.goalId ?? this.nextId("GOAL-CUSTOM"),
      activeUserId
    );
    const nowIso = params.nowIso ?? new Date().toISOString();

    const sourceExcerpts = params.rawSourceText?.trim()
      ? chunkDocumentByHeadings(
          params.rawSourceText,
          params.sourceTitle?.trim() || params.topic?.trim() || params.title?.trim() || "Uploaded Guide"
        ).map((ch) => ({
          title:
            params.sourceTitle?.trim() ||
            params.topic?.trim() ||
            params.title?.trim() ||
            "Uploaded Guide",
          sectionHeading: ch.sectionHeading,
          contentMarkdown: ch.contentMarkdown,
        }))
      : undefined;

    const creationResult = await this.goalOrchestrator.synthesizeAndCreateGoal({
      userId: activeUserId,
      goalId,
      templateId: params.templateId,
      topic: params.topic,
      title: params.title,
      outcomeStatement: params.outcomeStatement,
      domainBackgroundNotesUpdate: params.domainBackgroundNotesUpdate,
      plannedSessionMinutes: params.plannedSessionMinutes,
      recommendedWeeklySessions: params.recommendedWeeklySessions,
      sourceExcerpts,
      customConcepts: params.customConcepts,
      customConceptEdges: params.customConceptEdges,
      customCapabilities: params.customCapabilities,
      customCapabilityEdges: params.customCapabilityEdges,
      nowIso,
    });

    // If the learner supplied NotebookLM-style raw source text alongside the new goal,
    // immediately ingest and embed it into the new goal's Source Set!
    if (params.rawSourceText?.trim()) {
      const uploaded = this.sourcePipeline.ingestDirectUpload({
        userId: activeUserId,
        goalId: creationResult.goalId,
        sourceSetId: creationResult.sourceSetId,
        title: params.sourceTitle?.trim() || creationResult.title,
        publisher: params.sourcePublisher?.trim() || "Learner Uploaded Source",
        trustTier: 4,
        rawText: params.rawSourceText,
        nowIso,
      });
      if (!uploaded.deduplicatedExisting) {
        await this.sourcePipeline.computeAndStoreEmbeddingsForSource(
          uploaded.sourceId,
          this.llm
        );
      }
    }

    return {
      creationResult,
      workspace: this.getWorkspaceState(creationResult.goalId, activeUserId),
    };
  }

  public uploadWorkspaceSource(params: {
    userId?: string;
    goalId?: string;
    sourceId?: string;
    title: string;
    publisher: string;
    canonicalUrl?: string;
    trustTier?: 1 | 2 | 3 | 4;
    conflictNote?: string;
    rawText: string;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const sourceSetId = this.resolveSourceSetId(goalId);

    const ingestedSource = this.sourcePipeline.ingestDirectUpload({
      userId: activeUserId,
      goalId,
      sourceSetId,
      sourceId: params.sourceId,
      title: params.title,
      publisher: params.publisher,
      canonicalUrl: params.canonicalUrl,
      trustTier: params.trustTier ?? 4,
      conflictNote: params.conflictNote,
      rawText: params.rawText,
      nowIso,
    });

    return {
      ingestedSource,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public async uploadWorkspacePdfBinary(params: {
    userId?: string;
    goalId?: string;
    sourceId?: string;
    title: string;
    publisher: string;
    canonicalUrl?: string;
    trustTier?: 1 | 2 | 3 | 4;
    conflictNote?: string;
    pdfBuffer: Buffer;
    synthesizeGoal?: boolean;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const sourceSetId = this.resolveSourceSetId(goalId);

    if (params.synthesizeGoal) {
      const rawText = await extractTextFromPdfBufferAsync(params.pdfBuffer);
      const parsedChunks = chunkDocumentByHeadings(rawText, params.title);
      const created = await this.goalOrchestrator.synthesizeAndCreateGoal({
        userId: activeUserId,
        goalId: this.allocateUniqueGoalId(this.nextId("GOAL-PDF"), activeUserId),
        topic: params.title,
        sourceExcerpts: parsedChunks.map((c) => ({
          title: params.title,
          sectionHeading: c.sectionHeading,
          contentMarkdown: c.contentMarkdown,
        })),
        nowIso,
      });

      const ingestedSource = this.sourcePipeline.ingestDirectUpload({
        userId: activeUserId,
        goalId: created.goalId,
        sourceSetId: created.sourceSetId,
        sourceId: params.sourceId,
        title: params.title,
        publisher: params.publisher,
        canonicalUrl: params.canonicalUrl,
        trustTier: params.trustTier ?? 4,
        conflictNote: params.conflictNote,
        rawText,
        nowIso,
      });
      if (!ingestedSource.deduplicatedExisting) {
        await this.sourcePipeline.computeAndStoreEmbeddingsForSource(
          ingestedSource.sourceId,
          this.llm
        );
      }

      return {
        ingestedSource,
        creationResult: created,
        workspace: this.getWorkspaceState(created.goalId, activeUserId),
      };
    }

    const ingestedSource = await this.sourcePipeline.ingestPdfBinaryUpload(
      {
        userId: activeUserId,
        goalId,
        sourceSetId,
        sourceId: params.sourceId,
        title: params.title,
        publisher: params.publisher,
        canonicalUrl: params.canonicalUrl,
        trustTier: params.trustTier ?? 4,
        conflictNote: params.conflictNote,
        pdfBuffer: params.pdfBuffer,
        nowIso,
      },
      this.llm
    );

    return {
      ingestedSource,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public discoverWorkspaceSources(params: {
    userId?: string;
    goalId?: string;
    domainQuery: string;
    nowIso?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const sourceSetId = this.resolveSourceSetId(goalId);

    const discoveredSources = this.sourcePipeline.discoverPrimarySourcesForDomain({
      userId: activeUserId,
      goalId,
      sourceSetId,
      domainQuery: params.domainQuery,
      nowIso,
    });

    return {
      discoveredSources,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public async discoverWorkspaceSourcesLive(
    params: {
      userId?: string;
      goalId?: string;
      domainQuery: string;
      nowIso?: string;
    },
    options: { tavilyApiKey?: string; fetchFn?: typeof fetch } = {}
  ) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const nowIso = params.nowIso ?? new Date().toISOString();
    const sourceSetId = this.resolveSourceSetId(goalId);

    const result = await this.sourcePipeline.discoverPrimarySourcesWithTavily(
      {
        userId: activeUserId,
        goalId,
        sourceSetId,
        domainQuery: params.domainQuery,
        nowIso,
      },
      {
        tavilyApiKey: options.tavilyApiKey,
        fetchFn: options.fetchFn,
        llm: this.llm,
      }
    );

    return {
      discoveryProvider: result.discoveryProvider,
      discoveredSources: result.sources,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }

  public reviewWorkspaceSource(params: {
    userId?: string;
    goalId?: string;
    sourceId: string;
    decision: "approved" | "rejected";
    conflictNote?: string;
  }) {
    const activeUserId = this.ensureUserWorkspace(params.userId);
    const goalId = this.resolveGoalId(params.goalId, activeUserId);
    const sourceSetId = this.resolveSourceSetId(goalId);

    const reviewResult = this.sourcePipeline.reviewCandidateSource({
      userId: activeUserId,
      sourceId: params.sourceId,
      sourceSetId,
      decision: params.decision,
      conflictNote: params.conflictNote,
    });

    return {
      reviewResult,
      workspace: this.getWorkspaceState(goalId, activeUserId),
    };
  }
}
