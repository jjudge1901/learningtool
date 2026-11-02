/**
 * Standalone Node 24 HTTP Server for the 3-Pane Learning Workspace (src/server/app-server.ts)
 * Serves `/workspace/:goalId` and `/api/workspace/:action` using built-in `node:http`
 * and `node:sqlite` (`DatabaseSync`) with zero external dependencies required.
 */

import http from "node:http";
import { fileURLToPath } from "node:url";
import { dispatchWorkspaceAction } from "../app/api/workspace/[action]/route.ts";
import { resolveWorkspacePage } from "../app/workspace/[goalId]/page-controller.ts";
import { WorkspaceService } from "./workspace-service.ts";

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw) as Record<string, unknown>;
}

export async function handleWorkspaceHttpRequest(
  request: Request,
  service: WorkspaceService = new WorkspaceService(":memory:")
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/" || pathname === "/workspace") {
      return new Response(null, {
        status: 302,
        headers: { Location: "/workspace/GOAL-GIT-PR-01" },
      });
    }

    if (pathname.startsWith("/workspace/")) {
      const goalId = decodeURIComponent(pathname.slice("/workspace/".length));
      const { html } = await resolveWorkspacePage({ params: { goalId } }, service);
      return new Response(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (pathname.startsWith("/api/workspace/")) {
      const action = decodeURIComponent(pathname.slice("/api/workspace/".length));
      const body =
        request.method === "POST"
          ? ((await request.json().catch(() => ({}))) as Record<string, unknown>)
          : { goalId: url.searchParams.get("goalId") ?? undefined };
      const { status, payload } = await dispatchWorkspaceAction(action, body, service);
      return new Response(JSON.stringify(payload), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    return new Response(JSON.stringify({ error: `Not found: ${pathname}` }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}

export function createWorkspaceHttpServer(
  service: WorkspaceService = new WorkspaceService(":memory:")
): http.Server {
  return http.createServer(async (req, res) => {
    const rawBody =
      req.method === "POST" ? JSON.stringify(await readJsonBody(req)) : undefined;
    const webReq = new Request(
      `http://${req.headers.host ?? "127.0.0.1"}${req.url ?? "/"}`,
      {
        method: req.method ?? "GET",
        headers: { "Content-Type": "application/json" },
        body: rawBody,
      }
    );
    const webRes = await handleWorkspaceHttpRequest(webReq, service);
    const headersObj: Record<string, string> = {};
    webRes.headers.forEach((v, k) => {
      headersObj[k] = v;
    });
    res.writeHead(webRes.status, headersObj);
    res.end(await webRes.text());
  });
}

// Run standalone server when invoked directly via `node src/server/app-server.ts`
const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const dbPath = process.env.LEARNINGTOOL_DB ?? ":memory:";
  const service = new WorkspaceService(dbPath);
  const server = createWorkspaceHttpServer(service);
  server.listen(port, "127.0.0.1", () => {
    console.log(
      `Adaptive Mastery 3-Pane Workspace listening at http://127.0.0.1:${port}/workspace/GOAL-GIT-PR-01`
    );
  });
}
