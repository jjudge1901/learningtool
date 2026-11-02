import assert from "node:assert/strict";
import { describe, it } from "node:test";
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
});
