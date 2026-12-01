/**
 * Next.js App Router Workspace API Handler (src/app/api/workspace/[action]/route.ts)
 * Dispatches JSON workspace actions (`state`, `start-activity`, `turn`, `note`,
 * `deep-dive`, `pace`, `related-goal`, `snapshot`, `rollback`) to `WorkspaceService`.
 */

import { AuthError, resolveRequestUser, type AuthMode } from "../../../../server/auth.ts";
import { getSharedWorkspaceService } from "../../../workspace/[goalId]/page-controller.ts";
import type { WorkspaceService } from "../../../../server/workspace-service.ts";

const ROUTE_MAX_BODY_BYTES = 1_048_576;
const ROUTE_MAX_PDF_BODY_BYTES = 100 * 1024 * 1024;

export async function dispatchWorkspaceAction(
  action: string,
  rawBody: Record<string, unknown> | null | undefined,
  service: WorkspaceService = getSharedWorkspaceService(),
  options: { userId?: string; authMode?: AuthMode } = {}
): Promise<{ status: number; payload: unknown }> {
  const body: Record<string, unknown> =
    rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {};
  const userId = options.userId;
  switch (action) {
    case "state": {
      const goalId = typeof body.goalId === "string" ? body.goalId : undefined;
      return {
        status: 200,
        payload: { workspace: service.getWorkspaceState(goalId, userId, options.authMode) },
      };
    }
    case "start-activity": {
      const result = service.startWorkspaceActivity({
        userId,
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
        userId,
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
        userId,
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
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        topic: String(body.topic ?? "Deep dive topic"),
        minutesSpent: Number(body.minutesSpent ?? 10),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "pace": {
      const result = service.updateWorkspacePace({
        userId,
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
        userId,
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
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        reason: typeof body.reason === "string" ? body.reason : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "rollback": {
      const result = service.rollbackWorkspaceSnapshot({
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        snapshotVersion: Number(body.snapshotVersion ?? 1),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "create-goal": {
      const result = await service.createGoalWithSynthesis({
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        templateId: body.templateId as
          | "TEMPLATE-PYTHON-CLI"
          | "TEMPLATE-AV-DSP-QSYS"
          | "TEMPLATE-PMI-PMP"
          | undefined,
        topic: typeof body.topic === "string" ? body.topic : undefined,
        title: typeof body.title === "string" ? body.title : undefined,
        outcomeStatement:
          typeof body.outcomeStatement === "string" ? body.outcomeStatement : undefined,
        domainBackgroundNotesUpdate:
          typeof body.domainBackgroundNotesUpdate === "string"
            ? body.domainBackgroundNotesUpdate
            : undefined,
        plannedSessionMinutes:
          body.plannedSessionMinutes !== undefined
            ? Number(body.plannedSessionMinutes)
            : undefined,
        recommendedWeeklySessions:
          body.recommendedWeeklySessions !== undefined
            ? Number(body.recommendedWeeklySessions)
            : undefined,
        rawSourceText: typeof body.rawSourceText === "string" ? body.rawSourceText : undefined,
        sourceTitle: typeof body.sourceTitle === "string" ? body.sourceTitle : undefined,
        sourcePublisher:
          typeof body.sourcePublisher === "string" ? body.sourcePublisher : undefined,
        customConcepts: Array.isArray(body.customConcepts) ? body.customConcepts : undefined,
        customConceptEdges: Array.isArray(body.customConceptEdges)
          ? body.customConceptEdges
          : undefined,
        customCapabilities: Array.isArray(body.customCapabilities)
          ? body.customCapabilities
          : undefined,
        customCapabilityEdges: Array.isArray(body.customCapabilityEdges)
          ? body.customCapabilityEdges
          : undefined,
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "upload-source": {
      const parsedTier = Number(body.trustTier ?? 4);
      const validTier: 1 | 2 | 3 | 4 =
        parsedTier === 1 || parsedTier === 2 || parsedTier === 3 || parsedTier === 4
          ? parsedTier
          : 4;
      const result = service.uploadWorkspaceSource({
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        sourceId: typeof body.sourceId === "string" ? body.sourceId : undefined,
        title: String(body.title ?? "Uploaded Reference Document"),
        publisher: String(body.publisher ?? "Learner Direct Upload"),
        canonicalUrl: typeof body.canonicalUrl === "string" ? body.canonicalUrl : undefined,
        trustTier: validTier,
        conflictNote: typeof body.conflictNote === "string" ? body.conflictNote : undefined,
        rawText: String(body.rawText ?? ""),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "discover-sources": {
      const result = await service.discoverWorkspaceSourcesLive({
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        domainQuery: String(body.domainQuery ?? "python"),
        nowIso: typeof body.nowIso === "string" ? body.nowIso : undefined,
      });
      return { status: 200, payload: result };
    }
    case "review-source": {
      const result = service.reviewWorkspaceSource({
        userId,
        goalId: typeof body.goalId === "string" ? body.goalId : undefined,
        sourceId: String(body.sourceId ?? ""),
        decision: body.decision === "rejected" ? "rejected" : "approved",
        conflictNote: typeof body.conflictNote === "string" ? body.conflictNote : undefined,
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

function routeErrorResponse(err: unknown): Response {
  if (err instanceof AuthError) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: err.status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const rawMessage = err instanceof Error ? err.message : String(err);
  const sanitizedMessage = rawMessage.replace(
    /[A-Za-z]:\\[^\s"']+|\/(?:Users|home|var|etc|app|tmp)\/[^\s"']+/g,
    "[redacted-path]"
  );
  return new Response(JSON.stringify({ error: sanitizedMessage }), {
    status: 500,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> | { action: string } }
): Promise<Response> {
  try {
    const { action } = await Promise.resolve(context.params);
    const service = getSharedWorkspaceService();
    const resolvedUser = resolveRequestUser(request, {
      defaultUserId: service.seeded.userId,
    });
    service.ensureUserWorkspace(resolvedUser.userId, resolvedUser.authProvider);

    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (action === "upload-source" && contentType.startsWith("application/pdf")) {
      const arrayBuf = await request.arrayBuffer();
      if (arrayBuf.byteLength > ROUTE_MAX_PDF_BODY_BYTES) {
        return new Response(
          JSON.stringify({
            error: "Payload Too Large: binary PDF upload exceeds 100 MB limit.",
          }),
          {
            status: 413,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }
        );
      }
      const parsedTier = Number(request.headers.get("x-upload-trust-tier") ?? 4);
      const validTier: 1 | 2 | 3 | 4 =
        parsedTier === 1 || parsedTier === 2 || parsedTier === 3 || parsedTier === 4
          ? parsedTier
          : 4;
      const result = await service.uploadWorkspacePdfBinary({
        userId: resolvedUser.userId,
        goalId: request.headers.get("x-upload-goal-id") ?? undefined,
        sourceId: request.headers.get("x-upload-source-id") ?? undefined,
        title: request.headers.get("x-upload-title")?.trim() || "Uploaded PDF Reference Manual",
        publisher: request.headers.get("x-upload-publisher")?.trim() || "Learner Direct PDF Upload",
        canonicalUrl: request.headers.get("x-upload-canonical-url") ?? undefined,
        trustTier: validTier,
        conflictNote: request.headers.get("x-upload-conflict-note") ?? undefined,
        pdfBuffer: Buffer.from(arrayBuf),
        synthesizeGoal:
          (request.headers.get("x-upload-synthesize-goal") ?? "").toLowerCase() === "true",
      });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    let body: Record<string, unknown> = {};
    const rawText = (await request.text()).trim();
    if (Buffer.byteLength(rawText, "utf8") > ROUTE_MAX_BODY_BYTES) {
      return new Response(
        JSON.stringify({ error: "Payload Too Large: request body exceeds 1 MB limit." }),
        {
          status: 413,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }
    if (rawText.length > 0) {
      try {
        const parsed = JSON.parse(rawText);
        body =
          parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {};
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON request body." }), {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }
    }
    const { status, payload } = await dispatchWorkspaceAction(action, body, service, {
      userId: resolvedUser.userId,
      authMode: resolvedUser.authMode,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    return routeErrorResponse(err);
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ action: string }> | { action: string } }
): Promise<Response> {
  try {
    const { action } = await Promise.resolve(context.params);
    if (action !== "state") {
      return new Response(
        JSON.stringify({
          error: "Method Not Allowed: state-mutating workspace actions require POST.",
        }),
        {
          status: 405,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            Allow: "POST",
          },
        }
      );
    }
    const service = getSharedWorkspaceService();
    const resolvedUser = resolveRequestUser(request, {
      defaultUserId: service.seeded.userId,
    });
    service.ensureUserWorkspace(resolvedUser.userId, resolvedUser.authProvider);
    const url = new URL(request.url);
    const goalId = url.searchParams.get("goalId") ?? undefined;
    const { status, payload } = await dispatchWorkspaceAction(action, { goalId }, service, {
      userId: resolvedUser.userId,
      authMode: resolvedUser.authMode,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    return routeErrorResponse(err);
  }
}
