/**
 * Next.js App Router Workspace API Handler (src/app/api/workspace/[action]/route.ts)
 * Dispatches JSON workspace actions (`state`, `start-activity`, `turn`, `note`,
 * `deep-dive`, `pace`, `related-goal`, `snapshot`, `rollback`) to `WorkspaceService`.
 */

import { getSharedWorkspaceService } from "../../../workspace/[goalId]/page-controller.ts";
import type { WorkspaceService } from "../../../../server/workspace-service.ts";

export async function dispatchWorkspaceAction(
  action: string,
  body: Record<string, unknown>,
  service: WorkspaceService = getSharedWorkspaceService()
): Promise<{ status: number; payload: unknown }> {
  switch (action) {
    case "state": {
      const goalId = typeof body.goalId === "string" ? body.goalId : undefined;
      return {
        status: 200,
        payload: { workspace: service.getWorkspaceState(goalId) },
      };
    }
    case "start-activity": {
      const result = service.startWorkspaceActivity({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        activityScope: (body.activityScope as "diagnostic" | "concept_exercise" | "integration_challenge" | "interactive_diagram") ?? "concept_exercise",
        capabilityId: typeof body.capabilityId === "string" ? body.capabilityId : null,
        targetCriterionIds: Array.isArray(body.targetCriterionIds)
          ? (body.targetCriterionIds as string[])
          : ["CRIT-BRANCH-ISOLATION"],
        activityEventId: typeof body.activityEventId === "string" ? body.activityEventId : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "turn": {
      const result = await service.submitWorkspaceTurn({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        activityEventId: typeof body.activityEventId === "string" ? body.activityEventId : undefined,
        observationId: typeof body.observationId === "string" ? body.observationId : undefined,
        conceptId: String(body.conceptId ?? "CON-BRANCH-ISOLATION"),
        capabilityId: typeof body.capabilityId === "string" && body.capabilityId !== "" ? body.capabilityId : null,
        criterionId: String(body.criterionId ?? "CRIT-BRANCH-ISOLATION"),
        learnerUtterance: String(body.learnerUtterance ?? ""),
        modality: body.modality === "voice_transcript" ? "voice_transcript" : "typed",
        isCuedMultipleChoice: Boolean(body.isCuedMultipleChoice),
        isDelayedRecallCheck: Boolean(body.isDelayedRecallCheck),
        learnerConfidence:
          (body.learnerConfidence as "low" | "medium" | "high" | "unknown") ?? "medium",
        requestDirectExplanationEscalation: Boolean(body.requestDirectExplanationEscalation),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "note": {
      const result = service.addWorkspaceNote({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        sourceChunkId: String(body.sourceChunkId ?? "CHK-SRC-T1-GH-PR-1"),
        activityEventId: typeof body.activityEventId === "string" ? body.activityEventId : undefined,
        selectionText: String(body.selectionText ?? ""),
        noteType: body.noteType === "highlight" ? "highlight" : "tutor_note",
        learnerComment: String(body.learnerComment ?? ""),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "deep-dive": {
      const result = service.recordWorkspaceDeepDive({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        topic: String(body.topic ?? "Deep dive topic"),
        minutesSpent: Number(body.minutesSpent ?? 10),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "pace": {
      const result = service.updateWorkspacePace({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        newPlannedSessionMinutes:
          body.newPlannedSessionMinutes !== undefined
            ? Number(body.newPlannedSessionMinutes)
            : undefined,
        daysSinceLastSession:
          body.daysSinceLastSession !== undefined
            ? Number(body.daysSinceLastSession)
            : undefined,
        consecutiveDeferrals:
          body.consecutiveDeferrals !== undefined
            ? Number(body.consecutiveDeferrals)
            : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "related-goal": {
      const result = service.createWorkspaceRelatedGoal({
        newGoalId: typeof body.newGoalId === "string" ? body.newGoalId : undefined,
        title: typeof body.title === "string" ? body.title : undefined,
        outcomeStatement:
          typeof body.outcomeStatement === "string" ? body.outcomeStatement : undefined,
        sharedConceptIds: Array.isArray(body.sharedConceptIds)
          ? (body.sharedConceptIds as string[])
          : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "snapshot": {
      const result = service.createWorkspaceSnapshot({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        reason: typeof body.reason === "string" ? body.reason : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "rollback": {
      const result = service.rollbackWorkspaceSnapshot({
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        snapshotVersion: Number(body.snapshotVersion ?? 1),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    default:
      return {
        status: 404,
        payload: { error: `Unknown workspace action: ${action}` },
      };
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> | { action: string } }
): Promise<Response> {
  const { action } = await Promise.resolve(context.params);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { status, payload } = await dispatchWorkspaceAction(action, body);
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ action: string }> | { action: string } }
): Promise<Response> {
  const { action } = await Promise.resolve(context.params);
  const url = new URL(request.url);
  const goalId = url.searchParams.get("goalId") ?? undefined;
  const { status, payload } = await dispatchWorkspaceAction(action, { goalId });
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
