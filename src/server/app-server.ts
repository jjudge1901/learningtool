/**
 * Standalone Node 24 HTTP Server for the 3-Pane Learning Workspace (src/server/app-server.ts)
 * Serves `/workspace/:goalId` and `/api/workspace/:action` using built-in `node:http`
 * and `node:sqlite` (`DatabaseSync`) with zero external dependencies required.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dispatchWorkspaceAction } from "../app/api/workspace/[action]/route.ts";
import { resolveWorkspacePage } from "../app/workspace/[goalId]/page-controller.ts";
import { GeminiLLMProvider } from "../lib/llm/gemini-provider.ts";
import { WorkspaceService } from "./workspace-service.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");

export function loadDotEnvIfPresent(
  envPath = path.resolve(PROJECT_ROOT, ".env")
): Record<string, string> {
  const loaded: Record<string, string> = {};
  if (!fs.existsSync(envPath)) {
    return loaded;
  }
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    loaded[key] = val;
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
  return loaded;
}

const MAX_BODY_BYTES = 1_048_576;

async function readRawBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error("Payload Too Large: request body exceeds 1 MB limit.");
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString("utf8");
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
      let body: Record<string, unknown> = {};
      if (request.method === "POST") {
        const rawText = (await request.text()).trim();
        if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
          return new Response(
            JSON.stringify({ error: "Payload Too Large: request body exceeds 1 MB limit." }),
            {
              status: 413,
              headers: { "Content-Type": "application/json; charset=utf-8" },
            }
          );
        }
        if (rawText.length > 0) {
          let parsed: unknown;
          try {
            parsed = JSON.parse(rawText);
          } catch {
            return new Response(JSON.stringify({ error: "Invalid JSON request body." }), {
              status: 400,
              headers: { "Content-Type": "application/json; charset=utf-8" },
            });
          }
          body =
            parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
              ? (parsed as Record<string, unknown>)
              : {};
        }
      } else if (request.method === "GET" && action === "state") {
        body = { goalId: url.searchParams.get("goalId") ?? undefined };
      } else {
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
}

export function createWorkspaceHttpServer(
  service: WorkspaceService = new WorkspaceService(":memory:")
): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const rawBody = req.method === "POST" ? await readRawBody(req) : undefined;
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
    } catch (err) {
      const message = err instanceof Error ? err.message : "Bad request";
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: message }));
    }
  });
}

// Run standalone server when invoked directly via `node src/server/app-server.ts`
const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isMain) {
  loadDotEnvIfPresent();
  const port = Number(process.env.PORT ?? 3000);
  const defaultDbPath = path.resolve(PROJECT_ROOT, "data/learningtool.db");
  const dbPath = process.env.LEARNINGTOOL_DB ?? defaultDbPath;
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const service = new WorkspaceService(dbPath);
  const isLiveGemini =
    service.llm instanceof GeminiLLMProvider && service.llm.isConfiguredWithApiKey();
  const server = createWorkspaceHttpServer(service);
  server.listen(port, "127.0.0.1", () => {
    console.log(
      `Adaptive Mastery 3-Pane Workspace listening at http://127.0.0.1:${port}/workspace/GOAL-GIT-PR-01`
    );
    console.log(
      `[Runtime] SQLite Storage: ${dbPath} | LLM Mode: ${
        isLiveGemini
          ? "Live Gemini (gemini-2.5-flash / gemini-2.5-pro)"
          : "Deterministic Rubric Fallback (set GEMINI_API_KEY in .env to enable live Gemini)"
      }`
    );
  });
}
