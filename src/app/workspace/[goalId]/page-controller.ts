/**
 * 3-Pane Workspace Page Controller (src/app/workspace/[goalId]/page-controller.ts)
 * Resolves the 3-Pane Git/GitHub Learning Workspace ViewModel and SSR HTML
 * for `/workspace/[goalId]` in both Node 24 native TypeScript and Next.js App Router.
 */

import {
  AuthError,
  getActiveAuthMode,
  resolveRequestUser,
  type AuthMode,
} from "../../../server/auth.ts";
import { WorkspaceService, type WorkspaceViewModel } from "../../../server/workspace-service.ts";
import { renderWorkspaceHtml } from "../../../ui/workspace-renderer.ts";

let singletonService: WorkspaceService | null = null;

export function getSharedWorkspaceService(): WorkspaceService {
  if (!singletonService) {
    singletonService = new WorkspaceService(":memory:");
  }
  return singletonService;
}

export interface WorkspacePageProps {
  params: Promise<{ goalId: string }> | { goalId: string };
  request?: Request;
}

export async function resolveWorkspacePage(
  props: WorkspacePageProps,
  service: WorkspaceService = getSharedWorkspaceService(),
  options: { userId?: string; authMode?: AuthMode } = {}
): Promise<{
  goalId: string;
  viewModel: WorkspaceViewModel;
  html: string;
}> {
  const resolvedParams = await Promise.resolve(props.params);
  const goalId = resolvedParams.goalId || "GOAL-GIT-PR-01";
  let effectiveUserId = options.userId;
  let effectiveAuthMode = getActiveAuthMode(options.authMode);

  if (!effectiveUserId && props.request) {
    const resolved = resolveRequestUser(props.request, {
      authMode: options.authMode,
      defaultUserId: service.seeded.userId,
    });
    service.ensureUserWorkspace(resolved.userId, resolved.authProvider);
    effectiveUserId = resolved.userId;
    effectiveAuthMode = resolved.authMode;
  } else if (effectiveAuthMode === "supabase_jwt" && !effectiveUserId) {
    throw new AuthError(
      401,
      "Authentication required: authenticated userId or Request is required when AUTH_MODE=supabase_jwt."
    );
  }

  const viewModel = service.getWorkspaceState(goalId, effectiveUserId, effectiveAuthMode);
  const html = renderWorkspaceHtml(viewModel);
  return { goalId: viewModel.activeGoal.id, viewModel, html };
}
