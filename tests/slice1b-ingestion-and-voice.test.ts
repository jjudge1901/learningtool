/**
 * Slice 1B — Dynamic Goal Creation Interview, Source Acquisition Pipeline,
 * Reader Selection Popovers & §15B Voice Equivalence Regression Suite
 * (tests/slice1b-ingestion-and-voice.test.ts)
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeVoiceTranscript } from "../src/engine/source-pipeline.ts";
import { handleWorkspaceHttpRequest } from "../src/server/app-server.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

async function withWorkspaceTestHarness(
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

describe("Slice 1B — Dynamic Goal Interview, Source Pipeline, Reader Popover & Voice Equivalence Suite", () => {
  it("GoalOrchestrator & POST /api/workspace/create-goal provision §33 UAT templates, reuse shared Concept Graph states, and reject cyclic DAGs", async () => {
    await withWorkspaceTestHarness(async (baseUrl, service, fetch) => {
      // 1. Demonstrate CON-BRANCH-ISOLATION in primary Git goal first
      const branchRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PROFICIENCY",
          conceptId: "CON-BRANCH-ISOLATION",
          criterionId: "CRIT-BRANCH-ISOLATION",
          learnerUtterance:
            "A branch is an offshoot for feature development that keeps main isolated and unchanged.",
        }),
      });
      assert.equal(branchRes.status, 200);

      // 2. Provision §33 UAT Template `TEMPLATE-PYTHON-CLI` via POST /api/workspace/create-goal
      const pyRes = await fetch(`${baseUrl}/api/workspace/create-goal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-PYTHON-CLI-01",
          templateId: "TEMPLATE-PYTHON-CLI",
        }),
      });
      assert.equal(pyRes.status, 200);
      const pyJson = (await pyRes.json()) as {
        creationResult: {
          goalId: string;
          reusedConceptIds: string[];
          skippedFoundationalConceptIds: string[];
          remainingVerificationConceptIds: string[];
          syllabusConfirmationCard: {
            confirmedByLearner: boolean;
            proposedCapabilityOrder: string[];
          };
        };
      };

      assert.equal(pyJson.creationResult.goalId, "GOAL-PYTHON-CLI-01");
      assert.ok(
        pyJson.creationResult.reusedConceptIds.includes("CON-BRANCH-ISOLATION"),
        "Python CLI goal must reuse CON-BRANCH-ISOLATION from the account-wide Concept Graph"
      );
      assert.ok(
        pyJson.creationResult.skippedFoundationalConceptIds.includes(
          "CON-BRANCH-ISOLATION"
        ),
        "Already-demonstrated CON-BRANCH-ISOLATION must be skipped in the new goal's foundational queue"
      );
      assert.ok(
        pyJson.creationResult.remainingVerificationConceptIds.includes("CON-PY-VENV")
      );
      assert.deepEqual(
        pyJson.creationResult.syllabusConfirmationCard.proposedCapabilityOrder,
        ["CAP-PY-ENV-SETUP", "CAP-PY-CLI-BUILD"]
      );

      // 3. Provision `TEMPLATE-AV-DSP-QSYS` and `TEMPLATE-PMI-PMP` (§33 multi-domain UAT coverage)
      const dspRes = await fetch(`${baseUrl}/api/workspace/create-goal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-AV-DSP-01",
          templateId: "TEMPLATE-AV-DSP-QSYS",
        }),
      });
      assert.equal(dspRes.status, 200);

      const pmpRes = await fetch(`${baseUrl}/api/workspace/create-goal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-PMI-PMP-01",
          templateId: "TEMPLATE-PMI-PMP",
        }),
      });
      assert.equal(pmpRes.status, 200);

      // 4. Verify cyclic custom capability graph is rejected before DB mutation (Pass 5 Rank 2)
      const cycleRes = await fetch(`${baseUrl}/api/workspace/create-goal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-BROKEN-CYCLE",
          title: "Broken Cyclic Goal",
          customConcepts: [
            {
              id: "CON-CYC-1",
              slug: "cyc_1",
              title: "Cycle 1",
              description: "Desc",
              domain: "test",
              targetLevel: "working_knowledge",
              criterionId: "CRIT-CYC-1",
              observableRubric: "Rubric",
              binarySubchecks: ["check_one"],
            },
          ],
          customCapabilityEdges: [
            {
              parentId: "CAP-A",
              prerequisiteId: "CAP-B",
              isBlocking: true,
              requiredLevel: "working_knowledge",
            },
            {
              parentId: "CAP-B",
              prerequisiteId: "CAP-A",
              isBlocking: true,
              requiredLevel: "working_knowledge",
            },
          ],
        }),
      });
      assert.equal(cycleRes.status, 500);
      const cycleErr = (await cycleRes.json()) as { error: string };
      assert.match(cycleErr.error, /Cyclic dependency detected/);

      const brokenRow = service.store.db
        .prepare(`SELECT id FROM learning_goals WHERE id = 'GOAL-BROKEN-CYCLE'`)
        .get();
      assert.equal(brokenRow, undefined, "Failed cyclic goal must not persist in DB");
    });
  });

  it("SourceAcquisitionPipeline & /api/workspace/upload-source|discover-sources|review-source enforce SHA-256 deduplication, #anchor chunking, Tier 3 approval gating, and Google Search URL rejection", async () => {
    await withWorkspaceTestHarness(async (baseUrl, _service, fetch) => {
      // 1. Direct Upload of a multi-heading reference manual (Pass 5 Rank 3 paywalled domain mitigation)
      const uploadPayload = {
        goalId: "GOAL-GIT-PROFICIENCY",
        title: "Q-SYS / Crestron Field Commissioning Manual",
        publisher: "Learner Direct PDF Upload",
        canonicalUrl: "https://q-syshelp.qsc.com/field-manual",
        trustTier: 4,
        rawText:
          "# Section 1: AEC Reference Rules\nNever route local voice-lift microphones into their own AEC Reference.\n\n## Section 2: Gain Staging\nSet analog mic preamp gain before digital trim.",
      };

      const upRes1 = await fetch(`${baseUrl}/api/workspace/upload-source`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uploadPayload),
      });
      assert.equal(upRes1.status, 200);
      const upJson1 = (await upRes1.json()) as {
        ingestedSource: {
          sourceId: string;
          deduplicatedExisting: boolean;
          addedToActiveSourceSet: boolean;
          chunks: Array<{ anchorSlug: string; directUrlWithAnchor: string }>;
        };
      };
      assert.equal(upJson1.ingestedSource.deduplicatedExisting, false);
      assert.equal(upJson1.ingestedSource.addedToActiveSourceSet, true);
      assert.equal(upJson1.ingestedSource.chunks.length, 2);
      assert.equal(
        upJson1.ingestedSource.chunks[0].directUrlWithAnchor,
        "https://q-syshelp.qsc.com/field-manual#section-1-aec-reference-rules"
      );
      assert.equal(
        upJson1.ingestedSource.chunks[1].directUrlWithAnchor,
        "https://q-syshelp.qsc.com/field-manual#section-2-gain-staging"
      );

      // 2. Re-upload identical content -> verify SHA-256 deduplication
      const upRes2 = await fetch(`${baseUrl}/api/workspace/upload-source`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uploadPayload),
      });
      const upJson2 = (await upRes2.json()) as {
        ingestedSource: { sourceId: string; deduplicatedExisting: boolean };
      };
      assert.equal(upJson2.ingestedSource.deduplicatedExisting, true);
      assert.equal(
        upJson2.ingestedSource.sourceId,
        upJson1.ingestedSource.sourceId
      );

      // 3. Reject Google Search redirect URLs (0.37-0.38 fix)
      const badUrlRes = await fetch(`${baseUrl}/api/workspace/upload-source`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PROFICIENCY",
          title: "Bad Search Redirect Source",
          publisher: "Google Search",
          canonicalUrl: "https://www.google.com/search?q=git+rebase+docs",
          trustTier: 1,
          rawText: "Some content",
        }),
      });
      assert.equal(badUrlRes.status, 500);
      const badUrlErr = (await badUrlRes.json()) as { error: string };
      assert.match(badUrlErr.error, /Google Search redirect URLs are prohibited/);

      // 4. Discover primary sources for Python -> Tier 1 auto_accepted, Tier 3 pending_learner (§19 / A2)
      const discRes = await fetch(`${baseUrl}/api/workspace/discover-sources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PROFICIENCY",
          domainQuery: "python argparse venv",
        }),
      });
      assert.equal(discRes.status, 200);
      const discJson = (await discRes.json()) as {
        discoveredSources: Array<{
          sourceId: string;
          trustTier: number;
          approvalStatus: string;
          addedToActiveSourceSet: boolean;
        }>;
        workspace: {
          pendingCandidateSources: Array<{ id: string }>;
        };
      };

      const t1 = discJson.discoveredSources.find((s) => s.trustTier === 1);
      const t3 = discJson.discoveredSources.find((s) => s.trustTier === 3);
      assert.equal(t1?.approvalStatus, "auto_accepted");
      assert.equal(t1?.addedToActiveSourceSet, true);
      assert.equal(t3?.approvalStatus, "pending_learner");
      assert.equal(
        t3?.addedToActiveSourceSet,
        false,
        "Tier 3 community blog must stay out of active Source Set until learner approves (A2 / §19)"
      );
      assert.ok(
        discJson.workspace.pendingCandidateSources.some(
          (p) => p.id === "SRC-T3-PY-PACKAGING-BLOG"
        )
      );

      // 5. Approve Tier 3 source via POST /api/workspace/review-source
      const revRes = await fetch(`${baseUrl}/api/workspace/review-source`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PROFICIENCY",
          sourceId: "SRC-T3-PY-PACKAGING-BLOG",
          decision: "approved",
        }),
      });
      assert.equal(revRes.status, 200);
      const revJson = (await revRes.json()) as {
        reviewResult: { approvalStatus: string; addedToActiveSourceSet: boolean };
        workspace: { pendingCandidateSources: Array<{ id: string }> };
      };
      assert.equal(revJson.reviewResult.approvalStatus, "approved");
      assert.equal(revJson.reviewResult.addedToActiveSourceSet, true);
      assert.equal(revJson.workspace.pendingCandidateSources.length, 0);
    });
  });

  it("§15B Voice Transcript Normalization & Modality Equivalence + §25 Reader Selection Popover", async () => {
    await withWorkspaceTestHarness(async (baseUrl, _service, fetch) => {
      // 1. Verify UI renders Slice 1B Reader Selection Popover, Voice Dictate button, Goal Interview & Source Upload forms
      const html = await (
        await fetch(`${baseUrl}/workspace/GOAL-GIT-PROFICIENCY`)
      ).text();
      assert.match(html, /data-testid="reader-selection-popover"/);
      assert.match(html, /data-testid="btn-voice-dictate"/);
      assert.match(html, /data-testid="goal-interview-form"/);
      assert.match(html, /data-testid="source-upload-form"/);

      // 2. Verify §15B voice disfluency normalization (`um`, `uh`, `er`, `git dash b`)
      const rawSpoken =
        "Um, uh, a branch is an offshoot for feature work using git dash b that, er, keeps main isolated and unchanged.";
      const cleaned = normalizeVoiceTranscript(rawSpoken);
      assert.equal(cleaned.includes("um"), false);
      assert.ok(cleaned.includes("git -b"));

      // 3. Verify spoken voice_transcript turn and typed turn produce identical competency states (§15B equivalence)
      const voiceTurnRes = await fetch(`${baseUrl}/api/workspace/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PROFICIENCY",
          conceptId: "CON-BRANCH-ISOLATION",
          criterionId: "CRIT-BRANCH-ISOLATION",
          learnerUtterance: rawSpoken,
          modality: "voice_transcript",
        }),
      });
      assert.equal(voiceTurnRes.status, 200);
      const voiceJson = (await voiceTurnRes.json()) as {
        turnResult: {
          evaluation: { observationStatus: string; subcheckResults: Record<string, boolean> };
          competencyState: { currentLevel: string };
        };
      };

      assert.equal(voiceJson.turnResult.evaluation.observationStatus, "demonstrated");
      assert.equal(
        voiceJson.turnResult.evaluation.subcheckResults[
          "states_offshoot_or_feature_purpose"
        ],
        true
      );
      assert.equal(
        voiceJson.turnResult.evaluation.subcheckResults[
          "states_mainline_isolation_non_impact"
        ],
        true
      );
      assert.equal(voiceJson.turnResult.competencyState.currentLevel, "working_knowledge");
    });
  });
});
