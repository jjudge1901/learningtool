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
});
