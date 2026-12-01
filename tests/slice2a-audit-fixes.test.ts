/**
 * Slice 2A Audit Fixes Verification Suite (`tests/slice2a-audit-fixes.test.ts`)
 * Test-proven fixes for `/audit_code all` v03 findings (`C13–C22`, `P9–P15`, `S10–S15`, `X8–X18`).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import zlib from "node:zlib";
import { extractTextFromPdfBuffer } from "../src/engine/source-pipeline.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

describe("Slice 2A Audit Fixes Verification Suite (/fix_code all)", () => {
  it("X9: reviewCandidateSource rejects cross-user source approval/rejection and scopes workspace chunks by user_id", () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    const victimUpload = svc.uploadWorkspaceSource({
      userId: "USR-UAT-01",
      title: "Victim Private Tier 3 Notes",
      publisher: "Private Draft",
      trustTier: 3,
      rawText: "# Confidential\nSECRET-ALPHA-999 internal architecture details.",
    });

    assert.equal(victimUpload.ingestedSource.approvalStatus, "pending_learner");

    assert.throws(
      () =>
        svc.reviewWorkspaceSource({
          userId: "USR-UAT-02",
          sourceId: victimUpload.ingestedSource.sourceId,
          decision: "approved",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    assert.throws(
      () =>
        svc.reviewWorkspaceSource({
          userId: "USR-UAT-02",
          sourceId: victimUpload.ingestedSource.sourceId,
          decision: "rejected",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    const attackerVm = svc.getWorkspaceState(undefined, "USR-UAT-02");
    assert.equal(
      attackerVm.sourceChunks.some((c) => c.contentMarkdown.includes("SECRET-ALPHA-999")),
      false
    );

    // Owner can still approve their own source cleanly
    const ownerReview = svc.reviewWorkspaceSource({
      userId: "USR-UAT-01",
      sourceId: victimUpload.ingestedSource.sourceId,
      decision: "approved",
    });
    assert.equal(ownerReview.reviewResult.approvalStatus, "approved");
  });

  it("X10: submitLearnerTurn and addReadingHighlightOrNote reject cross-user activityEventId and sourceChunkId", async () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    const victimUpload = svc.uploadWorkspaceSource({
      userId: "USR-UAT-01",
      title: "Victim Secret Manual",
      publisher: "Internal",
      trustTier: 4,
      rawText: "# Private\nSECRET-BETA-777 proprietary formula.",
    });
    const victimChunkId = victimUpload.ingestedSource.chunks[0].chunkId;
    const victimVm = svc.getWorkspaceState(undefined, "USR-UAT-01");
    const victimConcept = victimVm.concepts[0];

    const started = svc.startWorkspaceActivity({
      userId: "USR-UAT-01",
      goalId: victimVm.activeGoal.id,
      activityEventId: "ACT-VICTIM-X10",
      activityScope: "concept_exercise",
      targetCriterionIds: [victimConcept.criterion.id],
    });
    assert.equal(started.activity.activityEventId, "ACT-VICTIM-X10");

    await assert.rejects(
      () =>
        svc.submitWorkspaceTurn({
          userId: "USR-UAT-02",
          activityEventId: "ACT-VICTIM-X10",
          conceptId: victimConcept.id,
          criterionId: victimConcept.criterion.id,
          learnerUtterance: "explain it",
          requestDirectExplanationEscalation: true,
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    const actAfter = svc.store.db
      .prepare(`SELECT current_assistance_level, status FROM activity_events WHERE id = ?`)
      .get("ACT-VICTIM-X10") as { current_assistance_level: string; status: string };
    assert.equal(actAfter.current_assistance_level, "unaided");
    assert.equal(actAfter.status, "started");

    assert.throws(
      () =>
        svc.addWorkspaceNote({
          userId: "USR-UAT-02",
          sourceChunkId: victimChunkId,
          selectionText: "SECRET-BETA-777",
          noteType: "highlight",
          learnerComment: "stolen",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );
  });

  it("X8: extractTextFromPdfBuffer enforces maxOutputLength and cumulative byte limits against zlib bombs", () => {
    const hugeStream = `BT (${"A".repeat(10 * 1024 * 1024)}) Tj ET`;
    const compressed = zlib.deflateSync(Buffer.from(hugeStream, "utf8"));
    const bombPdf = Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
    ]);
    assert.ok(bombPdf.byteLength < 64 * 1024, "Compressed bomb PDF should be tiny");

    assert.throws(
      () => extractTextFromPdfBuffer(bombPdf),
      /exceeds|limit|too large|decompressed/i
    );
  });
});
