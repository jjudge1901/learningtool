/**
 * 3-Pane Workspace Page Controller (src/app/workspace/[goalId]/page-controller.ts)
 * Resolves the 3-Pane Git/GitHub Learning Workspace ViewModel and SSR HTML
 * for `/workspace/[goalId]` in both Node 24 native TypeScript and Next.js App Router.
 */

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
}

export async function resolveWorkspacePage(
  props: WorkspacePageProps,
  service: WorkspaceService = getSharedWorkspaceService()
): Promise<{
  goalId: string;
  viewModel: WorkspaceViewModel;
  html: string;
}> {
  const resolvedParams = await Promise.resolve(props.params);
  const goalId = resolvedParams.goalId || "GOAL-GIT-PR-01";
  const viewModel = service.getWorkspaceState(goalId);
  const html = renderWorkspaceHtml(viewModel);
  return { goalId: viewModel.activeGoal.id, viewModel, html };
}
