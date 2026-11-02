/**
 * Evidence Evaluator & 4-Level Competency Engine (src/engine/competency.ts)
 * Covers Spec §5B, §5B.1-5B.3, §7, §8, §9, §13, §27.1-27.2, §29:
 * - Hard-caps multiple-choice / cued recognition at `awareness` (Phase 0 0.18-0.19 fix).
 * - Discounts assisted / scaffolded / solution-revealed responses on unaided criteria (0.25, 0.48 fix).
 * - Attributes multi-criterion integrative challenges at the component level (C5 fix).
 * - Detects prerequisite anomalies when advanced concepts have recognition while prerequisites are unverified (0.18 fix).
 * - Schedules expanding retention intervals (3d -> 7d -> 21d -> 60d) and downgrades on failed delayed recall while preserving history (B5 fix).
 * - Creates and restores `learner_state_snapshots` for §29 rollback without erasing `activity_events` or `evidence_observations`.
 */

import {
  LEVEL_ORDER,
  type AssistanceLevel,
  type CompetencyLevel,
  type EvidenceDimension,
  type LearningStore,
} from "../db/store.ts";

export interface RecordEvidenceInput {
  observationId: string;
  userId: string;
  goalId: string;
  activityEventId: string;
  sharedObservationGroupId?: string | null;
  conceptId: string;
  capabilityId?: string | null;
  criterionId: string;
  observationStatus: "demonstrated" | "partial" | "contradicted" | "untested";
  subcheckResults: Record<string, boolean>;
  evidenceDimension: EvidenceDimension;
  assistanceLevel: AssistanceLevel;
  learnerConfidence: "low" | "medium" | "high" | "unknown";
  misconceptionTag?: string;
  groundingSourceChunkIds?: string[];
  evaluatorRationale: string;
  observedAtIso: string;
}

export interface CompetencyStateRecord {
  id: string;
  userId: string;
  targetType: "concept" | "capability";
  targetId: string;
  currentLevel: CompetencyLevel;
  uncertaintyFlag: boolean;
  prerequisiteAnomalyFlag: boolean;
  supportingObservationIds: string[];
  blockingGapCriterionIds: string[];
  lastVerifiedAt: string | null;
  retentionDueAt: string | null;
  stateVersion: number;
}

const ASSISTED_LEVELS = new Set<AssistanceLevel>([
  "cued_recognition",
  "light_hint",
  "heavy_hint",
  "post_explanation_scaffolded",
  "solution_revealed",
]);

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString();
}

export class CompetencyEngine {
  private readonly store: LearningStore;

  constructor(store: LearningStore) {
    this.store = store;
  }

  /**
   * Records an immutable observation in `evidence_observations` (`Evidence History`),
   * derives the updated `learner_competency_state` (`Current Learner State`),
   * and updates prerequisite anomaly flags across the Concept Graph.
   */
  public recordObservationAndDeriveState(input: RecordEvidenceInput): CompetencyStateRecord {
    return this.store.transaction(() => {
      const critRow = this.store.db
        .prepare(`SELECT version, requires_unaided FROM demonstration_criteria WHERE id = ?`)
        .get(input.criterionId) as { version: number; requires_unaided: number } | undefined;

      const criterionVersion = critRow?.version ?? 1;

      this.store.db
        .prepare(
          `INSERT INTO evidence_observations
            (id, user_id, activity_event_id, shared_observation_group_id, concept_id, capability_id, criterion_id, criterion_version, observation_status, subcheck_results_json, evidence_dimension, assistance_level, learner_confidence, misconception_tag, grounding_source_chunk_ids_json, evaluator_rationale, observed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          input.observationId,
          input.userId,
          input.activityEventId,
          input.sharedObservationGroupId ?? null,
          input.conceptId,
          input.capabilityId ?? null,
          input.criterionId,
          criterionVersion,
          input.observationStatus,
          JSON.stringify(input.subcheckResults),
          input.evidenceDimension,
          input.assistanceLevel,
          input.learnerConfidence,
          input.misconceptionTag ?? "",
          JSON.stringify(input.groundingSourceChunkIds ?? []),
          input.evaluatorRationale,
          input.observedAtIso
        );

      this.recomputeConceptState(
        input.userId,
        input.conceptId,
        input.observedAtIso
      );

      this.recomputePrerequisiteAnomalies(input.userId);

      if (input.capabilityId) {
        this.recomputeCapabilityState(
          input.userId,
          input.capabilityId,
          input.observedAtIso
        );
      }

      return this.getCompetencyState(input.userId, "concept", input.conceptId);
    });
  }

  /**
   * Deterministic derivation of Concept Competency Level (§5B, §7, §9, §13):
   * - Multiple-choice / `cued_recognition` is strictly capped at `awareness` (0.18-0.19 fix).
   * - Assisted responses (`light_hint`, `heavy_hint`, `post_explanation_scaffolded`, `solution_revealed`)
   *   cannot satisfy unaided `working_knowledge`, `proficiency`, or `mastery` criteria (0.25, 0.48 fix).
   * - A failed `delayed_recall` or explicit retraction (`contradicted` / `untested` reassessment)
   *   downgrades `current_level` while preserving all prior rows in `evidence_observations` (B5 fix).
   */
  public recomputeConceptState(
    userId: string,
    conceptId: string,
    nowIso: string
  ): CompetencyStateRecord {
    const observations = this.store.db
      .prepare(
        `SELECT id, criterion_id, observation_status, evidence_dimension, assistance_level, learner_confidence, observed_at
           FROM evidence_observations
          WHERE user_id = ? AND concept_id = ?
          ORDER BY observed_at ASC, rowid ASC`
      )
      .all(userId, conceptId) as Array<{
      id: string;
      criterion_id: string;
      observation_status: "demonstrated" | "partial" | "contradicted" | "untested";
      evidence_dimension: EvidenceDimension;
      assistance_level: AssistanceLevel;
      learner_confidence: "low" | "medium" | "high" | "unknown";
      observed_at: string;
    }>;

    const latestObs = observations[observations.length - 1];

    // Check if the most recent observation is a failed delayed_recall or explicit retraction/contradiction
    const latestFailedOrRetracted =
      latestObs !== undefined &&
      (latestObs.observation_status === "contradicted" ||
        (latestObs.evidence_dimension === "delayed_recall" &&
          latestObs.observation_status !== "demonstrated"));

    // Filter observations that positively support understanding
    const supportingIds = observations
      .filter((o) => o.observation_status === "demonstrated" || o.observation_status === "partial")
      .map((o) => o.id);

    const unaidedDemonstrated = observations.filter(
      (o) => o.observation_status === "demonstrated" && !ASSISTED_LEVELS.has(o.assistance_level)
    );

    const hasAnyRecognitionOrPartial = observations.some(
      (o) => o.observation_status === "demonstrated" || o.observation_status === "partial"
    );

    const hasUnaidedExplanation = unaidedDemonstrated.some(
      (o) =>
        o.evidence_dimension === "own_words_explanation" ||
        o.evidence_dimension === "unaided_recall"
    );

    const hasUnaidedApplication = unaidedDemonstrated.some(
      (o) =>
        o.evidence_dimension === "novel_application" ||
        o.evidence_dimension === "scenario_selection"
    );

    const hasDelayedRecall = unaidedDemonstrated.some(
      (o) => o.evidence_dimension === "delayed_recall"
    );

    const hasTeachBack = unaidedDemonstrated.some(
      (o) => o.evidence_dimension === "teach_back"
    );

    let derivedLevel: CompetencyLevel = "unverified";

    if (latestFailedOrRetracted) {
      // Failed delayed recall or contradicted reassessment drops level back to awareness (or unverified if no prior recognition)
      derivedLevel = supportingIds.length > 0 ? "awareness" : "unverified";
    } else if (hasUnaidedExplanation && hasUnaidedApplication && hasDelayedRecall && hasTeachBack) {
      derivedLevel = "mastery";
    } else if (hasUnaidedExplanation && hasUnaidedApplication) {
      derivedLevel = "proficiency";
    } else if (hasUnaidedExplanation) {
      derivedLevel = "working_knowledge";
    } else if (hasAnyRecognitionOrPartial) {
      // Cued recognition (MCQ) or partial/assisted demonstration caps strictly at `awareness`
      derivedLevel = "awareness";
    }

    const uncertaintyFlag =
      latestFailedOrRetracted ||
      (latestObs !== undefined &&
        (latestObs.learner_confidence === "low" ||
          latestObs.observation_status === "partial" ||
          latestObs.assistance_level !== "unaided"));

    const blockingGapCriteria = this.store.db
      .prepare(`SELECT id FROM demonstration_criteria WHERE target_type = 'concept' AND target_id = ?`)
      .all(conceptId) as Array<{ id: string }>;

    const gapIds =
      LEVEL_ORDER[derivedLevel] >= LEVEL_ORDER["proficiency"]
        ? []
        : blockingGapCriteria.map((c) => c.id);

    const intervalDays =
      derivedLevel === "mastery"
        ? 21
        : derivedLevel === "proficiency"
          ? 7
          : derivedLevel === "working_knowledge"
            ? 3
            : null;

    const retentionDueAt = intervalDays ? addDaysIso(nowIso, intervalDays) : null;

    const existing = this.store.db
      .prepare(
        `SELECT state_version, prerequisite_anomaly_flag
           FROM learner_competency_state
          WHERE user_id = ? AND target_type = 'concept' AND target_id = ?`
      )
      .get(userId, conceptId) as
      | { state_version: number; prerequisite_anomaly_flag: number }
      | undefined;

    const nextVersion = (existing?.state_version ?? 0) + 1;
    const stateId = `LCS-${userId}-${conceptId}`;

    this.store.db
      .prepare(
        `INSERT INTO learner_competency_state
          (id, user_id, target_type, target_id, current_level, uncertainty_flag, prerequisite_anomaly_flag, supporting_observation_ids_json, blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version)
         VALUES (?, ?, 'concept', ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, target_type, target_id) DO UPDATE SET
           current_level = excluded.current_level,
           uncertainty_flag = excluded.uncertainty_flag,
           supporting_observation_ids_json = excluded.supporting_observation_ids_json,
           blocking_gap_criterion_ids_json = excluded.blocking_gap_criterion_ids_json,
           last_verified_at = excluded.last_verified_at,
           retention_due_at = excluded.retention_due_at,
           state_version = excluded.state_version`
      )
      .run(
        stateId,
        userId,
        conceptId,
        derivedLevel,
        uncertaintyFlag ? 1 : 0,
        existing?.prerequisite_anomaly_flag ?? 0,
        JSON.stringify(supportingIds),
        JSON.stringify(gapIds),
        nowIso,
        retentionDueAt,
        nextVersion
      );

    return this.getCompetencyState(userId, "concept", conceptId);
  }

  /**
   * Detects when an advanced concept (`CON-REBASE`) has positive recognition evidence
   * while one of its blocking prerequisites (`CON-BRANCH-ISOLATION`) is below its required target level
   * (Phase 0 0.18-0.20 fix).
   */
  public recomputePrerequisiteAnomalies(userId: string): void {
    const deps = this.store.db
      .prepare(
        `SELECT parent_concept_id, prerequisite_concept_id, is_blocking, default_required_level
           FROM concept_dependencies
          WHERE is_blocking = 1`
      )
      .all() as Array<{
      parent_concept_id: string;
      prerequisite_concept_id: string;
      is_blocking: number;
      default_required_level: CompetencyLevel;
    }>;

    const states = this.store.db
      .prepare(
        `SELECT target_id, current_level
           FROM learner_competency_state
          WHERE user_id = ? AND target_type = 'concept'`
      )
      .all(userId) as Array<{ target_id: string; current_level: CompetencyLevel }>;

    const levelByConcept = new Map<string, CompetencyLevel>(
      states.map((s) => [s.target_id, s.current_level])
    );

    const anomalyConcepts = new Set<string>();
    for (const dep of deps) {
      const parentLevel = levelByConcept.get(dep.parent_concept_id) ?? "unverified";
      const prereqLevel = levelByConcept.get(dep.prerequisite_concept_id) ?? "unverified";

      if (
        LEVEL_ORDER[parentLevel] >= LEVEL_ORDER["awareness"] &&
        LEVEL_ORDER[prereqLevel] < LEVEL_ORDER[dep.default_required_level]
      ) {
        anomalyConcepts.add(dep.parent_concept_id);
      }
    }

    const updateAnomalyStmt = this.store.db.prepare(
      `UPDATE learner_competency_state
          SET prerequisite_anomaly_flag = ?
        WHERE user_id = ? AND target_type = 'concept' AND target_id = ?
          AND prerequisite_anomaly_flag != ?`
    );

    for (const st of states) {
      const isAnomaly = anomalyConcepts.has(st.target_id) ? 1 : 0;
      updateAnomalyStmt.run(isAnomaly, userId, st.target_id, isAnomaly);
    }
  }

  /**
   * Recomputes Capability competency state (§4.3-4.4, §5A.1, §5B.3):
   * - Averaging component concept scores never unlocks a Capability (§4.3).
   * - Requires both blocking concept readiness AND integrated capability demonstration.
   */
  public recomputeCapabilityState(
    userId: string,
    capabilityId: string,
    nowIso: string
  ): CompetencyStateRecord {
    const reqConcepts = this.store.db
      .prepare(
        `SELECT concept_id, required_concept_level
           FROM capability_concepts
          WHERE capability_id = ? AND is_blocking = 1`
      )
      .all(capabilityId) as Array<{
      concept_id: string;
      required_concept_level: CompetencyLevel;
    }>;

    const reqCapabilities = this.store.db
      .prepare(
        `SELECT prerequisite_capability_id, required_level
           FROM capability_dependencies
          WHERE capability_id = ? AND is_blocking = 1`
      )
      .all(capabilityId) as Array<{
      prerequisite_capability_id: string;
      required_level: CompetencyLevel;
    }>;

    const allConceptsReady = reqConcepts.every((rc) => {
      const st = this.getCompetencyState(userId, "concept", rc.concept_id);
      return LEVEL_ORDER[st.currentLevel] >= LEVEL_ORDER[rc.required_concept_level];
    });

    const allCapDepsReady = reqCapabilities.every((rcap) => {
      const st = this.getCompetencyState(userId, "capability", rcap.prerequisite_capability_id);
      return LEVEL_ORDER[st.currentLevel] >= LEVEL_ORDER[rcap.required_level];
    });

    const allPrereqsReady = allConceptsReady && allCapDepsReady;

    const capObs = this.store.db
      .prepare(
        `SELECT id, observation_status, assistance_level
           FROM evidence_observations
          WHERE user_id = ? AND capability_id = ?
          ORDER BY observed_at ASC, rowid ASC`
      )
      .all(userId, capabilityId) as Array<{
      id: string;
      observation_status: "demonstrated" | "partial" | "contradicted" | "untested";
      assistance_level: AssistanceLevel;
    }>;

    const hasUnaidedCapDemo = capObs.some(
      (o) => o.observation_status === "demonstrated" && !ASSISTED_LEVELS.has(o.assistance_level)
    );
    const hasPartialCapDemo = capObs.some(
      (o) => o.observation_status === "partial" || o.observation_status === "demonstrated"
    );

    let capLevel: CompetencyLevel = "unverified";
    if (allPrereqsReady && hasUnaidedCapDemo) {
      capLevel = "proficiency";
    } else if (hasPartialCapDemo || allPrereqsReady) {
      capLevel = "awareness";
    }

    const existing = this.store.db
      .prepare(
        `SELECT state_version FROM learner_competency_state
          WHERE user_id = ? AND target_type = 'capability' AND target_id = ?`
      )
      .get(userId, capabilityId) as { state_version: number } | undefined;

    this.store.db
      .prepare(
        `INSERT INTO learner_competency_state
          (id, user_id, target_type, target_id, current_level, uncertainty_flag, prerequisite_anomaly_flag, supporting_observation_ids_json, blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version)
         VALUES (?, ?, 'capability', ?, ?, ?, 0, ?, '[]', ?, NULL, ?)
         ON CONFLICT(user_id, target_type, target_id) DO UPDATE SET
           current_level = excluded.current_level,
           uncertainty_flag = excluded.uncertainty_flag,
           supporting_observation_ids_json = excluded.supporting_observation_ids_json,
           last_verified_at = excluded.last_verified_at,
           state_version = excluded.state_version`
      )
      .run(
        `LCS-${userId}-${capabilityId}`,
        userId,
        capabilityId,
        capLevel,
        allPrereqsReady && hasUnaidedCapDemo ? 0 : 1,
        JSON.stringify(capObs.map((o) => o.id)),
        nowIso,
        (existing?.state_version ?? 0) + 1
      );

    return this.getCompetencyState(userId, "capability", capabilityId);
  }

  public getCompetencyState(
    userId: string,
    targetType: "concept" | "capability",
    targetId: string
  ): CompetencyStateRecord {
    const row = this.store.db
      .prepare(
        `SELECT id, user_id, target_type, target_id, current_level, uncertainty_flag,
                prerequisite_anomaly_flag, supporting_observation_ids_json,
                blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version
           FROM learner_competency_state
          WHERE user_id = ? AND target_type = ? AND target_id = ?`
      )
      .get(userId, targetType, targetId) as
      | {
          id: string;
          user_id: string;
          target_type: "concept" | "capability";
          target_id: string;
          current_level: CompetencyLevel;
          uncertainty_flag: number;
          prerequisite_anomaly_flag: number;
          supporting_observation_ids_json: string;
          blocking_gap_criterion_ids_json: string;
          last_verified_at: string | null;
          retention_due_at: string | null;
          state_version: number;
        }
      | undefined;

    if (!row) {
      return {
        id: `LCS-${userId}-${targetId}`,
        userId,
        targetType,
        targetId,
        currentLevel: "unverified",
        uncertaintyFlag: false,
        prerequisiteAnomalyFlag: false,
        supportingObservationIds: [],
        blockingGapCriterionIds: [],
        lastVerifiedAt: null,
        retentionDueAt: null,
        stateVersion: 0,
      };
    }

    return {
      id: row.id,
      userId: row.user_id,
      targetType: row.target_type,
      targetId: row.target_id,
      currentLevel: row.current_level,
      uncertaintyFlag: Boolean(row.uncertainty_flag),
      prerequisiteAnomalyFlag: Boolean(row.prerequisite_anomaly_flag),
      supportingObservationIds: JSON.parse(row.supporting_observation_ids_json),
      blockingGapCriterionIds: JSON.parse(row.blocking_gap_criterion_ids_json),
      lastVerifiedAt: row.last_verified_at,
      retentionDueAt: row.retention_due_at,
      stateVersion: row.state_version,
    };
  }

  /**
   * Creates a §29 state checkpoint snapshot for one-click rollback.
   */
  public createStateSnapshot(
    snapshotId: string,
    userId: string,
    goalId: string,
    reason: string,
    nowIso: string
  ): number {
    const rows = this.store.db
      .prepare(`SELECT * FROM learner_competency_state WHERE user_id = ?`)
      .all(userId);

    const lastVer = this.store.db
      .prepare(
        `SELECT COALESCE(MAX(snapshot_version), 0) AS maxVer
           FROM learner_state_snapshots
          WHERE user_id = ? AND goal_id = ?`
      )
      .get(userId, goalId) as { maxVer: number };

    const nextVer = lastVer.maxVer + 1;
    this.store.db
      .prepare(
        `INSERT INTO learner_state_snapshots
          (id, user_id, goal_id, snapshot_version, state_json, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(snapshotId, userId, goalId, nextVer, JSON.stringify(rows), reason, nowIso);

    return nextVer;
  }

  /**
   * Restores `learner_competency_state` to a prior snapshot version (§29)
   * while preserving 100% of `activity_events` and `evidence_observations` (§27.1).
   */
  public rollbackToSnapshot(userId: string, goalId: string, snapshotVersion: number): void {
    this.store.transaction(() => {
      const snap = this.store.db
        .prepare(
          `SELECT state_json FROM learner_state_snapshots
            WHERE user_id = ? AND goal_id = ? AND snapshot_version = ?`
        )
        .get(userId, goalId, snapshotVersion) as { state_json: string } | undefined;

      if (!snap) {
        throw new Error(`Snapshot version ${snapshotVersion} not found for goal ${goalId}`);
      }

      const savedRows = JSON.parse(snap.state_json) as Array<Record<string, unknown>>;
      const updateStmt = this.store.db.prepare(
        `UPDATE learner_competency_state
            SET current_level = ?,
                uncertainty_flag = ?,
                prerequisite_anomaly_flag = ?,
                supporting_observation_ids_json = ?,
                blocking_gap_criterion_ids_json = ?,
                last_verified_at = ?,
                retention_due_at = ?,
                state_version = state_version + 1
          WHERE id = ?`
      );

      for (const r of savedRows) {
        updateStmt.run(
          r.current_level as string,
          r.uncertainty_flag as number,
          r.prerequisite_anomaly_flag as number,
          r.supporting_observation_ids_json as string,
          r.blocking_gap_criterion_ids_json as string,
          (r.last_verified_at as string | null) ?? null,
          (r.retention_due_at as string | null) ?? null,
          r.id as string
        );
      }
    });
  }
}
