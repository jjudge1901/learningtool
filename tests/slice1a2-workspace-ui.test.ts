/**
 * Slice 1A.2 — End-to-End 3-Pane Workspace UI & HTTP API Regression Suite
 * (tests/slice1a2-workspace-ui.test.ts)
 * Verifies the responsive 3-pane workspace (`/workspace/[goalId]`) and all
 * `/api/workspace/[action]` endpoints over live HTTP (`node:http`) inside a single process.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleWorkspaceHttpRequest } from "../src/server/app-server.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

async function withTestServer(
  fn: (
    baseUrl: string,
    service: WorkspaceService,
    appFetch: (url: string, init?: RequestInit) => Promise<Response>
  ) => Promise<void>
): Promise<void> {
  const service = new WorkspaceService(":memory:");
  const baseUrl = "http://127.0.0.1:3000";
  const appFetch = (url: string, init?: RequestInit) =>
    handleWorkspaceHttpRequest(new Request(url, init), service);
  await fn(baseUrl, service, appFetch);
}

describe("Slice 1A.2 — Responsive 3-Pane Workspace UI & HTTP API Suite", () => {
  it("GET /workspace/GOAL-GIT-PR-01 renders all 3 panes, Tier 1-4 sources with direct #anchors, 8-step PR diagram, and §3.2 Direct Explanation button", async () => {
    await withTestServer(async (baseUrl, _service, fetch) => {
      const res = await fetch(`${baseUrl}/workspace/GOAL-GIT-PR-01`);
      assert.equal(res.status, 200);
      const html = await res.text();

      // Verify 3-pane structure
      assert.match(html, /data-testid="pane-left-syllabus"/);
      assert.match(html, /data-testid="pane-center-tutor"/);
      assert.match(html, /data-testid="pane-right-reader"/);

      // Verify Left Pane: Top 3 Priorities, 4 Capabilities, 6 Concepts
      assert.match(html, /data-testid="top-priorities-list"/);
      assert.match(html, /data-testid="capability-path-list"/);
      assert.match(html, /CAP-LOCAL-REPO/);
      assert.match(html, /CAP-BRANCH-MERGE/);
      assert.match(html, /CAP-REMOTE-PR/);
      assert.match(html, /CAP-SAFE-HISTORY/);
      assert.match(html, /CON-BRANCH-ISOLATION/);
      assert.match(html, /CON-REBASE/);

      // Verify Center Pane: Borrowed 8-Step Interactive PR Diagram (0.30) & §3.2 Direct Explanation button (Pass 5 Rank 3)
      assert.match(html, /data-testid="interactive-pr-diagram"/);
      assert.match(html, /Activity Only · Never Counts as Competency Evidence/);
      assert.match(html, /data-testid="btn-direct-explanation"/);
      assert.match(
        html,
        /Switch to Direct Explanation \(Marks Attempt Assisted — §3\.2\)/
      );

      // Verify Right Pane: Tiers 1-4 badges, direct #anchor links, zero Google Search redirects, and §21 Conflict Note
      assert.match(html, /Tier 1 · Primary Official/);
      assert.match(html, /Tier 2 · Maintainer Practice/);
      assert.match(html, /Tier 3 · Vetted Teaching/);
      assert.match(html, /Tier 4 · Supplemental/);
      assert.match(
        html,
        /https:\/\/docs\.github\.com\/en\/pull-requests\/reference\/pull-requests#draft-pull-requests/
      );
      assert.equal(
        html.includes("google.com/search"),
        false,
        "Right Pane Source Reader must never render Google Search redirect URLs (0.37 fix)"
      );
      assert.match(html, /§21 Conflict Note \(Official Docs vs Engineering Practice\)/);
    });
  });

  it("POST /api/workspace/* synchronizes Socratic turns, 0.18 Anomaly badges, 0.48 Remediation Detour banners, §3.2 Escalation, Notes, Drift, Pace, Cross-Goal Reuse & §29 Rollback across the 3-Pane UI", async () => {
    await withTestServer(async (baseUrl, _service, fetch) => {
      // 1. Start Diagnostic Activity — verify instant feedback is suppressed (0.10 fix)
      const diagRes = await fetch(`${baseUrl}/api/workspace/start-activity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          activityScope: "diagnostic",
          targetCriterionIds: ["CRIT-REBASE", "CRIT-BRANCH-ISOLATION"],
        }),
      });
      assert.equal(diagRes.status, 200);
      const diagJson = (await diagRes.json()) as {
        activity: { activityEventId: string; instantFeedbackEnabled: boolean };
      };
      assert.equal(diagJson.activity.instantFeedbackEnabled, false);

      // 2. Submit 0.16 Rebasing MCQ recognition turn -> caps at awareness + flags Prerequisite Anomaly (0.18 fix)
      const rebaseRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          activityEventId: diagJson.activity.activityEventId,
          conceptId: "CON-REBASE",
          criterionId: "CRIT-REBASE",
          learnerUtterance:
            "Rebasing replays commits onto a new base creating new SHA hashes and is dangerous on shared public history.",
          isCuedMultipleChoice: true,
          learnerConfidence: "low",
        }),
      });
      assert.equal(rebaseRes.status, 200);
      const rebaseJson = (await rebaseRes.json()) as {
        turnResult: {
          competencyState: {
            currentLevel: string;
            prerequisiteAnomalyFlag: boolean;
          };
        };
      };
      assert.equal(rebaseJson.turnResult.competencyState.currentLevel, "awareness");
      assert.equal(rebaseJson.turnResult.competencyState.prerequisiteAnomalyFlag, true);

      // Verify SSR HTML reflects the Prerequisite Anomaly badge on CON-REBASE in the Left Pane
      const htmlAfterRebase = await (
        await fetch(`${baseUrl}/workspace/GOAL-GIT-PR-01`)
      ).text();
      assert.match(htmlAfterRebase, /data-testid="anomaly-CON-REBASE"/);

      // 3. Submit 0.48 "i have no idea" on CAP-REMOTE-PR -> pushes Remediation Detour Banner without dumping solution
      const stuckRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          conceptId: "CON-REMOTE-FORK",
          capabilityId: "CAP-REMOTE-PR",
          criterionId: "CRIT-CAP-REMOTE-PR",
          learnerUtterance: "i have no idea",
        }),
      });
      const stuckJson = (await stuckRes.json()) as {
        turnResult: {
          tutorTurn: { revealedFullSolution: boolean; socraticStage: string };
          syllabusRoute: {
            activeRemediationDetour: {
              pausedCapabilityId: string;
              blockingConceptId: string;
            } | null;
          };
        };
      };
      assert.equal(stuckJson.turnResult.tutorTurn.revealedFullSolution, false);
      assert.equal(
        stuckJson.turnResult.tutorTurn.socraticStage,
        "prerequisite_decomposition"
      );
      assert.equal(
        stuckJson.turnResult.syllabusRoute.activeRemediationDetour?.blockingConceptId,
        "CON-REMOTE-FORK"
      );

      // Verify SSR HTML displays the active Remediation Detour Banner
      const htmlWithDetour = await (
        await fetch(`${baseUrl}/workspace/GOAL-GIT-PR-01`)
      ).text();
      assert.match(
        htmlWithDetour,
        /Active Prerequisite Remediation Detour \(§6\.1 \/ 0\.48\)/
      );

      // 4. Click §3.2 "Switch to Direct Explanation (Marks Attempt Assisted)" escape hatch
      const escRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          conceptId: "CON-REMOTE-FORK",
          criterionId: "CRIT-REMOTE-FORK",
          learnerUtterance: "Switch to direct explanation please.",
          requestDirectExplanationEscalation: true,
        }),
      });
      const escJson = (await escRes.json()) as {
        turnResult: {
          effectiveAssistanceLevel: string;
          tutorTurn: { revealedFullSolution: boolean };
          competencyState: { currentLevel: string };
        };
      };
      assert.equal(escJson.turnResult.effectiveAssistanceLevel, "solution_revealed");
      assert.equal(escJson.turnResult.tutorTurn.revealedFullSolution, true);
      assert.equal(escJson.turnResult.competencyState.currentLevel, "unverified");

      // 5. Remediate CON-REMOTE-FORK unaided -> pops detour and reaches working_knowledge
      const remRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          conceptId: "CON-REMOTE-FORK",
          criterionId: "CRIT-REMOTE-FORK",
          learnerUtterance:
            "I fork the maintainer's upstream repository to create my own personal copy on GitHub (origin), and git push sends my branch to my origin fork.",
        }),
      });
      const remJson = (await remRes.json()) as {
        turnResult: {
          competencyState: { currentLevel: string };
          syllabusRoute: { activeRemediationDetour: unknown };
        };
      };
      assert.equal(remJson.turnResult.competencyState.currentLevel, "working_knowledge");
      assert.equal(remJson.turnResult.syllabusRoute.activeRemediationDetour, null);

      // 6. Save a Reading Highlight / Tutor Note in the Right Pane (0.42 fix)
      const noteRes = await fetch(`${baseUrl}/api/workspace/note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          sourceChunkId: "CHK-SRC-T1-GH-PR-1",
          noteType: "tutor_note",
          selectionText:
            "Draft pull requests cannot be merged until marked ready for review.",
          learnerComment: "Remember this for team PR workflow.",
        }),
      });
      const noteJson = (await noteRes.json()) as {
        savedNote: { directUrlWithAnchor: string };
        workspace: { highlightsAndNotes: Array<{ id: string }> };
      };
      assert.equal(
        noteJson.savedNote.directUrlWithAnchor,
        "https://docs.github.com/en/pull-requests/reference/pull-requests#draft-pull-requests"
      );
      assert.equal(noteJson.workspace.highlightsAndNotes.length, 1);

      // 7. Log a 10m Deep Dive (40% >= 30% of 25m budget) -> triggers Drift Alert Banner (0.43 fix)
      const driftRes = await fetch(`${baseUrl}/api/workspace/deep-dive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          topic: "Git packfile internals",
          minutesSpent: 10,
        }),
      });
      const driftJson = (await driftRes.json()) as {
        route: { driftAlertActive: boolean; driftAlertMessage: string };
      };
      assert.equal(driftJson.route.driftAlertActive, true);
      assert.match(driftJson.route.driftAlertMessage, /40%/);

      // 8. Simulate 10m Session Pace + 10d Absence -> updates Engagement State without touching Competency (0.44 / B6 / B7)
      const paceRes = await fetch(`${baseUrl}/api/workspace/pace`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          newPlannedSessionMinutes: 10,
          daysSinceLastSession: 10,
        }),
      });
      const paceJson = (await paceRes.json()) as {
        engagementState: {
          retentionVerificationDue: boolean;
          goalReviewRecommended: boolean;
        };
      };
      assert.equal(paceJson.engagementState.retentionVerificationDue, true);
      assert.equal(paceJson.engagementState.goalReviewRecommended, true);

      // 9. Create §29 Checkpoint Snapshot and Rollback
      const snapRes = await fetch(`${baseUrl}/api/workspace/snapshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          reason: "Checkpoint after CON-REMOTE-FORK working_knowledge",
        }),
      });
      const snapJson = (await snapRes.json()) as { snapshotVersion: number };
      assert.equal(snapJson.snapshotVersion, 1);

      const rbRes = await fetch(`${baseUrl}/api/workspace/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          snapshotVersion: 1,
        }),
      });
      assert.equal(rbRes.status, 200);

      // 10. Create Second Related Goal (A16 / B9 / 0.46) and verify `/workspace/GOAL-DOC-PR-02` renders reused CON-REMOTE-FORK state
      const relRes = await fetch(`${baseUrl}/api/workspace/related-goal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const relJson = (await relRes.json()) as {
        reuseSummary: { skippedFoundationalConceptIds: string[] };
        workspace: { activeGoal: { id: string } };
      };
      assert.equal(relJson.workspace.activeGoal.id, "GOAL-DOC-PR-02");
      assert.ok(
        relJson.reuseSummary.skippedFoundationalConceptIds.includes("CON-REMOTE-FORK")
      );

      const goal2Html = await (
        await fetch(`${baseUrl}/workspace/GOAL-DOC-PR-02`)
      ).text();
      assert.match(
        goal2Html,
        /Contribute Open-Source Documentation Correction via GitHub PR/
      );
      assert.match(goal2Html, /working_knowledge/);
    });
  });
});
