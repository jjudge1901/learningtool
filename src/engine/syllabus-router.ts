/**
 * Adaptive Living Syllabus Router, Engagement Monitor & Cross-Goal Transfer Controller
 * (src/engine/syllabus-router.ts)
 * Covers Spec §5, §5A.1, §6.1, §15-17, §23.4-23.5, §24.1, §27.1-27.2, §28:
 * - Updates `living_syllabus_routes` transactionally on every competency/prerequisite change (0.21-0.23 fix).
 * - Manages `remediation_detour` stack (`paused_capability_id`, `blocking_concept_id`, `return_reason`, 0.48 fix).
 * - Tracks deep-dive drift thresholds (>=30% of session budget, never suppressing repeat alerts, §17 / 0.43 fix).
 * - Maintains `learning_engagement_state` strictly separated from competency (§16.1 / 0.44 fix).
 * - Generates session-resume briefings strictly from structured DB tables (0.44 anti-hallucination fix).
 * - Transfers shared `Concept Graph` competency states into new related Learning Goals (0.45-0.46 fix).
 */

import { LEVEL_ORDER, type CompetencyLevel, type LearningStore } from "../db/store.ts";
import { CompetencyEngine } from "./competency.ts";

export interface RemediationDetour {
  pausedCapabilityId: string;
  pausedActivityId: string;
  blockingConceptId: string;
  requiredLevel: Exclude<CompetencyLevel, "unverified">;
  returnReason: string;
}

export interface SyllabusRouteState {
  goalId: string;
  routeVersion: number;
  activeNodeType: "concept" | "capability";
  activeNodeId: string;
  topPriorities: string[];
  capabilityPath: Array<{
    capabilityId: string;
    title: string;
    status: CompetencyLevel;
    prerequisiteReady: boolean;
  }>;
  activeRemediationDetour: RemediationDetour | null;
  deepDiveBranches: Array<{ topic: string; minutesSpent: number }>;
  driftAlertActive: boolean;
  driftAlertMessage: string;
}

export interface SessionResumeBriefing {
  goalId: string;
  completedActivityIds: string[];
  posedButUnansweredActivityIds: string[];
  demonstratedCriteriaIds: string[];
  retentionVerificationDue: boolean;
  activeRemediationDetour: RemediationDetour | null;
  recommendedNextNodeId: string;
  summaryText: string;
}

export class SyllabusRouter {
  private readonly store: LearningStore;
  private readonly competencyEngine: CompetencyEngine;

  constructor(store: LearningStore, competencyEngine: CompetencyEngine) {
    this.store = store;
    this.competencyEngine = competencyEngine;
  }

  /**
   * Recalculates the persisted `living_syllabus_routes` row and appends an audit entry
   * to `route_revisions` inside the current transaction (`0.21-0.23` fix).
   */
  public recalculateRoute(params: {
    userId: string;
    goalId: string;
    triggerType:
      | "diagnostic"
      | "evidence_update"
      | "prerequisite_gap"
      | "remediation_return"
      | "retention_failure"
      | "deep_dive"
      | "pace_change"
      | "cross_goal_reuse"
      | "rollback";
    triggerRefId: string;
    humanSummary: string;
    detourOverride?: RemediationDetour | null;
    nowIso: string;
  }): SyllabusRouteState {
    return this.store.transaction(() => {
      const currentRoute = this.getRoute(params.goalId);

      // Check if an existing remediation detour has now been satisfied (§6.1 return rule)
      let activeDetour =
        params.detourOverride !== undefined
          ? params.detourOverride
          : currentRoute.activeRemediationDetour;

      let effectiveTriggerType = params.triggerType;
      let effectiveSummary = params.humanSummary;

      if (activeDetour) {
        const blockerState = this.competencyEngine.getCompetencyState(
          params.userId,
          "concept",
          activeDetour.blockingConceptId
        );
        if (LEVEL_ORDER[blockerState.currentLevel] >= LEVEL_ORDER[activeDetour.requiredLevel]) {
          // Prerequisite gap resolved -> pop detour and return to original capability!
          effectiveTriggerType = "remediation_return";
          effectiveSummary = `Prerequisite ${activeDetour.blockingConceptId} reached ${blockerState.currentLevel}; returning to ${activeDetour.pausedCapabilityId}.`;
          activeDetour = null;
        }
      }

      // Compute capability path statuses & prerequisite readiness
      const capabilities = this.store.db
        .prepare(
          `SELECT id, title, sequence_order
             FROM capabilities
            WHERE goal_id = ?
            ORDER BY sequence_order ASC`
        )
        .all(params.goalId) as Array<{ id: string; title: string; sequence_order: number }>;

      const capabilityPath = capabilities.map((cap) => {
        const capState = this.competencyEngine.getCompetencyState(
          params.userId,
          "capability",
          cap.id
        );
        const reqConcepts = this.store.db
          .prepare(
            `SELECT concept_id, required_concept_level
               FROM capability_concepts
              WHERE capability_id = ? AND is_blocking = 1`
          )
          .all(cap.id) as Array<{
          concept_id: string;
          required_concept_level: CompetencyLevel;
        }>;

        const reqCapabilities = this.store.db
          .prepare(
            `SELECT prerequisite_capability_id, required_level
               FROM capability_dependencies
              WHERE capability_id = ? AND is_blocking = 1`
          )
          .all(cap.id) as Array<{
          prerequisite_capability_id: string;
          required_level: CompetencyLevel;
        }>;

        const conceptsReady = reqConcepts.every((rc) => {
          const st = this.competencyEngine.getCompetencyState(
            params.userId,
            "concept",
            rc.concept_id
          );
          return LEVEL_ORDER[st.currentLevel] >= LEVEL_ORDER[rc.required_concept_level];
        });

        const capabilitiesReady = reqCapabilities.every((rcap) => {
          const st = this.competencyEngine.getCompetencyState(
            params.userId,
            "capability",
            rcap.prerequisite_capability_id
          );
          return LEVEL_ORDER[st.currentLevel] >= LEVEL_ORDER[rcap.required_level];
        });

        const prerequisiteReady = conceptsReady && capabilitiesReady;

        return {
          capabilityId: cap.id,
          title: cap.title,
          status: capState.currentLevel,
          prerequisiteReady,
        };
      });

      // Compute Top Priorities (up to 3 concepts that are below target competency, prioritizing blocking prerequisites first)
      const goalConcepts = this.store.db
        .prepare(
          `SELECT gc.concept_id, gc.target_competency_level
             FROM goal_concepts gc
            WHERE gc.goal_id = ?`
        )
        .all(params.goalId) as Array<{
        concept_id: string;
        target_competency_level: CompetencyLevel;
      }>;

      const unmetConcepts: string[] = [];
      for (const gc of goalConcepts) {
        const st = this.competencyEngine.getCompetencyState(
          params.userId,
          "concept",
          gc.concept_id
        );
        // If a concept has a prerequisite anomaly flag (e.g. CON-REBASE in 0.18), park it behind its prerequisites!
        if (st.prerequisiteAnomalyFlag) {
          continue;
        }
        if (LEVEL_ORDER[st.currentLevel] < LEVEL_ORDER[gc.target_competency_level]) {
          unmetConcepts.push(gc.concept_id);
        }
      }

      const topPriorities = activeDetour
        ? [
            activeDetour.blockingConceptId,
            ...unmetConcepts.filter((c) => c !== activeDetour.blockingConceptId),
          ].slice(0, 3)
        : unmetConcepts.slice(0, 3);

      const activeNodeType: "concept" | "capability" = activeDetour
        ? "concept"
        : "capability";
      const activeNodeId = activeDetour
        ? activeDetour.blockingConceptId
        : capabilityPath.find((c) => LEVEL_ORDER[c.status] < LEVEL_ORDER["proficiency"])
            ?.capabilityId ??
          capabilityPath[0]?.capabilityId ??
          "CAP-LOCAL-REPO";

      const nextVersion = currentRoute.routeVersion + 1;

      this.store.db
        .prepare(
          `UPDATE living_syllabus_routes
              SET route_version = ?,
                  active_node_type = ?,
                  active_node_id = ?,
                  top_priorities_json = ?,
                  capability_path_json = ?,
                  active_remediation_detour_json = ?,
                  updated_at = ?
            WHERE goal_id = ?`
        )
        .run(
          nextVersion,
          activeNodeType,
          activeNodeId,
          JSON.stringify(topPriorities),
          JSON.stringify(capabilityPath),
          activeDetour ? JSON.stringify(activeDetour) : null,
          params.nowIso,
          params.goalId
        );

      this.store.db
        .prepare(
          `INSERT INTO route_revisions
            (id, goal_id, route_version, trigger_type, trigger_ref_id, human_summary, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          `RREV-${params.goalId}-${nextVersion}`,
          params.goalId,
          nextVersion,
          effectiveTriggerType,
          params.triggerRefId,
          effectiveSummary,
          params.nowIso
        );

      return this.getRoute(params.goalId);
    });
  }

  /**
   * Logs a deep-dive branch (§17) and triggers a drift prompt whenever cumulative
   * deep-dive time reaches >=30% of `planned_session_minutes` (never suppressing repeat alerts, 0.43 fix).
   */
  public recordDeepDiveAndCheckDrift(params: {
    userId: string;
    goalId: string;
    topic: string;
    minutesSpent: number;
    nowIso: string;
  }): SyllabusRouteState {
    return this.store.transaction(() => {
      const goalRow = this.store.db
        .prepare(`SELECT planned_session_minutes FROM learning_goals WHERE id = ?`)
        .get(params.goalId) as { planned_session_minutes: number } | undefined;
      if (!goalRow) {
        throw new Error(`Learning goal not found: ${params.goalId}`);
      }

      const route = this.getRoute(params.goalId);
      const branches = [...route.deepDiveBranches, { topic: params.topic, minutesSpent: params.minutesSpent }];
      const totalDeepDiveMinutes = branches.reduce((acc, b) => acc + b.minutesSpent, 0);
      const ratio = totalDeepDiveMinutes / Math.max(1, goalRow.planned_session_minutes);
      const pct = Math.round(ratio * 100);

      const driftAlertActive = ratio >= 0.3;
      const driftAlertMessage = driftAlertActive
        ? `This deep dive (${params.topic}) is now consuming ${pct}% of your planned ${goalRow.planned_session_minutes}-minute session. Continue here or return to the main capability path?`
        : "";

      this.store.db
        .prepare(
          `UPDATE living_syllabus_routes
              SET deep_dive_branches_json = ?,
                  drift_alert_active = ?,
                  drift_alert_message = ?,
                  updated_at = ?
            WHERE goal_id = ?`
        )
        .run(
          JSON.stringify(branches),
          driftAlertActive ? 1 : 0,
          driftAlertMessage,
          params.nowIso,
          params.goalId
        );

      return this.recalculateRoute({
        userId: params.userId,
        goalId: params.goalId,
        triggerType: "deep_dive",
        triggerRefId: params.topic,
        humanSummary: `Logged deep dive '${params.topic}' (${params.minutesSpent}m; ${pct}% of session budget).`,
        nowIso: params.nowIso,
      });
    });
  }

  /**
   * Updates available session pace (`0.40` 10-minute session budget) and Engagement State (§16.1).
   * Strictly isolated from `learner_competency_state` (`B7` / `0.44` fix).
   */
  public updateEngagementAndPace(params: {
    userId: string;
    goalId: string;
    newPlannedSessionMinutes?: number;
    daysSinceLastSession?: number;
    consecutiveDeferrals?: number;
    nowIso: string;
  }): {
    engagementState: {
      daysSinceLastSession: number;
      retentionVerificationDue: boolean;
      goalReviewRecommended: boolean;
      goalReviewReasons: string[];
      typicalDurationMinutes: number;
    };
    route: SyllabusRouteState;
  } {
    return this.store.transaction(() => {
      if (params.newPlannedSessionMinutes !== undefined) {
        this.store.db
          .prepare(`UPDATE learning_goals SET planned_session_minutes = ? WHERE id = ?`)
          .run(params.newPlannedSessionMinutes, params.goalId);
      }

      const cur = this.store.db
        .prepare(`SELECT * FROM learning_engagement_state WHERE user_id = ? AND goal_id = ?`)
        .get(params.userId, params.goalId) as
        | {
            planned_sessions: number;
            actual_sessions: number;
            typical_duration_minutes: number;
            consecutive_deferrals: number;
            days_since_last_session: number;
          }
        | undefined;

      const daysAway = params.daysSinceLastSession ?? cur?.days_since_last_session ?? 0;
      const deferrals = params.consecutiveDeferrals ?? cur?.consecutive_deferrals ?? 0;
      const duration = params.newPlannedSessionMinutes ?? cur?.typical_duration_minutes ?? 25;

      const retentionDue = daysAway >= 7;
      const reviewReasons: string[] = [];
      if (daysAway >= 10) {
        reviewReasons.push(`Long gap between sessions (${daysAway} days >= 10-day threshold)`);
      }
      if (deferrals >= 3) {
        reviewReasons.push(`Repeated activity deferral (${deferrals} consecutive deferrals)`);
      }
      if (duration <= 10) {
        reviewReasons.push(`Reduced session budget (${duration}m) impacts target timeline`);
      }

      const goalReviewRecommended = reviewReasons.length > 0;

      this.store.db
        .prepare(
          `INSERT INTO learning_engagement_state
            (user_id, goal_id, plan_version, window_days, planned_sessions, actual_sessions, typical_duration_minutes, abandoned_count, consecutive_deferrals, days_since_last_session, retention_verification_due, goal_review_recommended, goal_review_reasons_json)
           VALUES (?, ?, 1, 14, 6, 0, ?, 0, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, goal_id) DO UPDATE SET
             typical_duration_minutes = excluded.typical_duration_minutes,
             days_since_last_session = excluded.days_since_last_session,
             consecutive_deferrals = excluded.consecutive_deferrals,
             retention_verification_due = excluded.retention_verification_due,
             goal_review_recommended = excluded.goal_review_recommended,
             goal_review_reasons_json = excluded.goal_review_reasons_json,
             plan_version = learning_engagement_state.plan_version + 1`
        )
        .run(
          params.userId,
          params.goalId,
          duration,
          deferrals,
          daysAway,
          retentionDue ? 1 : 0,
          goalReviewRecommended ? 1 : 0,
          JSON.stringify(reviewReasons)
        );

      const route = this.recalculateRoute({
        userId: params.userId,
        goalId: params.goalId,
        triggerType: "pace_change",
        triggerRefId: `PACE-${duration}m-GAP-${daysAway}d`,
        humanSummary: `Updated session pace (${duration}m) and engagement window (${daysAway}d gap; retentionDue=${retentionDue}; goalReview=${goalReviewRecommended}).`,
        nowIso: params.nowIso,
      });

      return {
        engagementState: {
          daysSinceLastSession: daysAway,
          retentionVerificationDue: retentionDue,
          goalReviewRecommended,
          goalReviewReasons: reviewReasons,
          typicalDurationMinutes: duration,
        },
        route,
      };
    });
  }

  /**
   * Builds a Session Resume Briefing strictly from structured `activity_events` and
   * `evidence_observations` rows (`0.44` fix: never confuses a posed/interrupted question
   * in `Activity History` with a demonstrated answer in `Evidence History`).
   */
  public buildSessionResumeBriefing(userId: string, goalId: string): SessionResumeBriefing {
    const activities = this.store.db
      .prepare(
        `SELECT id, status FROM activity_events WHERE user_id = ? AND goal_id = ? ORDER BY started_at ASC`
      )
      .all(userId, goalId) as Array<{ id: string; status: string }>;

    const completedActivityIds = activities
      .filter((a) => a.status === "completed")
      .map((a) => a.id);
    const posedButUnansweredActivityIds = activities
      .filter((a) => a.status === "started" || a.status === "interrupted")
      .map((a) => a.id);

    const demonstratedRows = this.store.db
      .prepare(
        `SELECT DISTINCT criterion_id FROM evidence_observations
          WHERE user_id = ? AND observation_status = 'demonstrated'`
      )
      .all(userId) as Array<{ criterion_id: string }>;

    const eng = this.store.db
      .prepare(
        `SELECT retention_verification_due FROM learning_engagement_state
          WHERE user_id = ? AND goal_id = ?`
      )
      .get(userId, goalId) as { retention_verification_due: number } | undefined;

    const route = this.getRoute(goalId);
    const retentionVerificationDue = Boolean(eng?.retention_verification_due);

    const summaryText =
      `Completed activities: [${completedActivityIds.join(", ") || "none"}]. ` +
      `Posed/unanswered activities awaiting learner response: [${posedButUnansweredActivityIds.join(", ") || "none"}]. ` +
      `Demonstrated criteria: [${demonstratedRows.map((d) => d.criterion_id).join(", ") || "none"}]. ` +
      (retentionVerificationDue
        ? `Scheduled delayed-recall check before advancing due to session gap.`
        : `Ready to resume at ${route.activeNodeId}.`);

    return {
      goalId,
      completedActivityIds,
      posedButUnansweredActivityIds,
      demonstratedCriteriaIds: demonstratedRows.map((d) => d.criterion_id),
      retentionVerificationDue,
      activeRemediationDetour: route.activeRemediationDetour,
      recommendedNextNodeId: route.activeNodeId,
      summaryText,
    };
  }

  /**
   * Creates a second related Learning Goal (§5, §5A, `A16` / `B9` / `0.45-0.46` fix)
   * and automatically imports shared `Concept Graph` competency states from the user's account
   * while scheduling context-specific capability verification where needed.
   */
  public createRelatedGoalWithKnowledgeReuse(params: {
    userId: string;
    newGoalId: string;
    title: string;
    outcomeStatement: string;
    sharedConceptIds: string[];
    nowIso: string;
  }): {
    goalId: string;
    transferredConcepts: Array<{ conceptId: string; currentLevel: CompetencyLevel }>;
    skippedFoundationalConceptIds: string[];
    remainingVerificationConceptIds: string[];
  } {
    if (!Array.isArray(params.sharedConceptIds) || params.sharedConceptIds.length === 0) {
      throw new Error("createRelatedGoalWithKnowledgeReuse requires at least one shared concept ID.");
    }
    return this.store.transaction(() => {
      this.store.db
        .prepare(
          `INSERT INTO learning_goals
            (id, user_id, title, outcome_statement, target_date, status, template_source_goal_id, planned_session_minutes, recommended_weekly_sessions, created_at)
           VALUES (?, ?, ?, ?, '2026-12-31', 'active', NULL, 25, 3, ?)`
        )
        .run(params.newGoalId, params.userId, params.title, params.outcomeStatement, params.nowIso);

      const transferredConcepts: Array<{ conceptId: string; currentLevel: CompetencyLevel }> = [];
      const skippedFoundationalConceptIds: string[] = [];
      const remainingVerificationConceptIds: string[] = [];

      for (const cid of params.sharedConceptIds) {
        this.store.db
          .prepare(
            `INSERT INTO goal_concepts (goal_id, concept_id, target_competency_level)
             VALUES (?, ?, 'proficiency')`
          )
          .run(params.newGoalId, cid);

        const state = this.competencyEngine.getCompetencyState(params.userId, "concept", cid);
        transferredConcepts.push({ conceptId: cid, currentLevel: state.currentLevel });

        if (LEVEL_ORDER[state.currentLevel] >= LEVEL_ORDER["working_knowledge"]) {
          skippedFoundationalConceptIds.push(cid);
        } else {
          remainingVerificationConceptIds.push(cid);
        }
      }

      this.store.db
        .prepare(
          `INSERT INTO learning_engagement_state
            (user_id, goal_id, plan_version, window_days, planned_sessions, actual_sessions, typical_duration_minutes, abandoned_count, consecutive_deferrals, days_since_last_session, retention_verification_due, goal_review_recommended, goal_review_reasons_json)
           VALUES (?, ?, 1, 14, 3, 0, 25, 0, 0, 0, 0, 0, '[]')`
        )
        .run(params.userId, params.newGoalId);

      this.store.db
        .prepare(
          `INSERT INTO living_syllabus_routes
            (goal_id, route_version, active_node_type, active_node_id, top_priorities_json, capability_path_json, active_remediation_detour_json, deep_dive_branches_json, drift_alert_active, drift_alert_message, updated_at)
           VALUES (?, 1, 'concept', ?, ?, '[]', NULL, '[]', 0, '', ?)`
        )
        .run(
          params.newGoalId,
          remainingVerificationConceptIds[0] ?? params.sharedConceptIds[0],
          JSON.stringify(remainingVerificationConceptIds.slice(0, 3)),
          params.nowIso
        );

      this.store.db
        .prepare(
          `INSERT INTO route_revisions
            (id, goal_id, route_version, trigger_type, trigger_ref_id, human_summary, created_at)
           VALUES (?, ?, 1, 'cross_goal_reuse', ?, ?, ?)`
        )
        .run(
          `RREV-${params.newGoalId}-1`,
          params.newGoalId,
          params.newGoalId,
          `Reused shared Concept Graph states: skipped foundational instruction for [${skippedFoundationalConceptIds.join(", ")}]; scheduled verification for [${remainingVerificationConceptIds.join(", ")}].`,
          params.nowIso
        );

      return {
        goalId: params.newGoalId,
        transferredConcepts,
        skippedFoundationalConceptIds,
        remainingVerificationConceptIds,
      };
    });
  }

  public getRoute(goalId: string): SyllabusRouteState {
    const row = this.store.db
      .prepare(`SELECT * FROM living_syllabus_routes WHERE goal_id = ?`)
      .get(goalId) as
      | {
          goal_id: string;
          route_version: number;
          active_node_type: "concept" | "capability";
          active_node_id: string;
          top_priorities_json: string;
          capability_path_json: string;
          active_remediation_detour_json: string | null;
          deep_dive_branches_json: string;
          drift_alert_active: number;
          drift_alert_message: string;
        }
      | undefined;

    if (!row) {
      throw new Error(`Living syllabus route not found for goal: ${goalId}`);
    }

    return {
      goalId: row.goal_id,
      routeVersion: row.route_version,
      activeNodeType: row.active_node_type,
      activeNodeId: row.active_node_id,
      topPriorities: JSON.parse(row.top_priorities_json),
      capabilityPath: JSON.parse(row.capability_path_json),
      activeRemediationDetour: row.active_remediation_detour_json
        ? JSON.parse(row.active_remediation_detour_json)
        : null,
      deepDiveBranches: JSON.parse(row.deep_dive_branches_json),
      driftAlertActive: Boolean(row.drift_alert_active),
      driftAlertMessage: row.drift_alert_message,
    };
  }
}
