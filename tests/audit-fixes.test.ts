import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleWorkspaceHttpRequest } from "../src/server/app-server.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

describe("Audit Fixes Verification Suite (/fix_code all)", () => {
  it("C1: createRelatedGoalWithKnowledgeReuse initializes learning_engagement_state so updateWorkspacePace succeeds", () => {
    const svc = new WorkspaceService(":memory:");
    svc.createWorkspaceRelatedGoal({ newGoalId: "GOAL-DOC-PR-02" });
    const res = svc.updateWorkspacePace({
      goalId: "GOAL-DOC-PR-02",
      newPlannedSessionMinutes: 15,
    });
    assert.equal(res.engagementState.typicalDurationMinutes, 15);
    assert.equal(res.engagementState.daysSinceLastSession, 0);
  });

  it("C2: malformed or non-object JSON POST bodies return HTTP 400 without crashing", async () => {
    const svc = new WorkspaceService(":memory:");
    const badRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad json",
      }),
      svc
    );
    assert.equal(badRes.status, 400);

    const nullRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "null",
      }),
      svc
    );
    assert.equal(nullRes.status, 200);
  });

  it("C3: unguarded .get(...) queries throw descriptive domain Errors instead of TypeError on unknown IDs", async () => {
    const svc = new WorkspaceService(":memory:");
    assert.throws(
      () => svc.router.getRoute("GOAL-NONEXISTENT"),
      /Living syllabus route not found for goal: GOAL-NONEXISTENT/
    );
    await assert.rejects(
      () =>
        svc.submitWorkspaceTurn({
          conceptId: "CON-BRANCH-ISOLATION",
          criterionId: "CRIT-NONEXISTENT",
          learnerUtterance: "test",
        }),
      /Demonstration criterion not found: CRIT-NONEXISTENT/
    );
  });

  it("C4: submitLearnerTurn does not commit partial DB state if generateSocraticTurn throws", async () => {
    const failingTurnLlm = {
      async evaluateCriterionAttempt() {
        return {
          criterionId: "CRIT-BRANCH-ISOLATION",
          subcheckResults: {
            states_offshoot_or_feature_purpose: true,
            states_mainline_isolation_non_impact: true,
          },
          observationStatus: "demonstrated" as const,
          misconceptionTag: "",
          blockingPrerequisiteConceptId: null,
          rationale: "Passed",
        };
      },
      async generateSocraticTurn(): Promise<never> {
        throw new Error("Simulated LLM Socratic turn failure");
      },
    };
    const svc = new WorkspaceService(":memory:", failingTurnLlm);
    const act = svc.startWorkspaceActivity({
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-BRANCH-ISOLATION"],
    });
    await assert.rejects(
      () =>
        svc.submitWorkspaceTurn({
          activityEventId: act.activity.activityEventId,
          conceptId: "CON-BRANCH-ISOLATION",
          criterionId: "CRIT-BRANCH-ISOLATION",
          learnerUtterance: "A branch isolates feature work without affecting main.",
        }),
      /Simulated LLM Socratic turn failure/
    );
    const afterState = svc.getWorkspaceState();
    assert.equal(afterState.recentObservations.length, 0);
    assert.equal(afterState.syllabusRoute.routeVersion, 1);
  });
});
