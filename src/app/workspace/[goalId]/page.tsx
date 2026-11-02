/**
 * Next.js App Router 3-Pane Workspace Page (src/app/workspace/[goalId]/page.tsx)
 * Renders the 3-Pane Git/GitHub Learning Workspace (`Slice 1A.2`) for any `goalId`
 * (`GOAL-GIT-PR-01`, `GOAL-DOC-PR-02`, etc.) using the shared `WorkspaceService`
 * and `renderWorkspaceHtml` renderer.
 */

import {
  getSharedWorkspaceService,
  resolveWorkspacePage,
  type WorkspacePageProps,
} from "./page-controller.ts";

export { getSharedWorkspaceService, resolveWorkspacePage, type WorkspacePageProps };

export default async function WorkspaceGoalPage(props: WorkspacePageProps) {
  const { viewModel, html } = await resolveWorkspacePage(props);
  return {
    goalId: viewModel.activeGoal.id,
    title: viewModel.activeGoal.title,
    viewModel,
    html,
  };
}
