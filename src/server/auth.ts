/**
 * Gated Multi-User Session Resolver (`src/server/auth.ts` — Slice 2A)
 * Covers Spec §32 & Slice 2 Pass 5 security requirements:
 * - `AUTH_MODE=local_uat` (default for local dev/UAT): resolves learner from `x-learningtool-user`
 *   header, `?user=` query param, or `lt_user` cookie, strictly validated against
 *   `/^[A-Za-z0-9_-]{3,64}$/` and capped at `<=100` auto-provisioned UAT users.
 * - `AUTH_MODE=supabase_jwt` (cloud lockdown): completely ignores `x-learningtool-user`, `?user=`,
 *   and `lt_user` cookie; requires a valid signed `Authorization: Bearer <jwt>` token verified via
 *   `SUPABASE_JWT_SECRET` (HS256) with an unexpired `exp` claim and non-empty `sub`.
 */

import crypto from "node:crypto";
import type { LearningStore } from "../db/store.ts";

export type AuthMode = "local_uat" | "supabase_jwt";

export const USER_ID_REGEX = /^[A-Za-z0-9_-]{3,64}$/;
export const MAX_AUTO_PROVISIONED_UAT_USERS = 100;

export class AuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export interface ResolvedRequestUser {
  userId: string;
  authMode: AuthMode;
  authProvider: "local_uat" | "supabase_jwt";
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) {
    return out;
  }
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      if (k) {
        try {
          out[k] = decodeURIComponent(v);
        } catch {
          out[k] = v;
        }
      }
    }
  }
  return out;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
}

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Signs an HS256 JWT token (used by tests and local Supabase JWT verification checks).
 */
export function signHs256Jwt(payload: Record<string, unknown>, secret: string): string {
  const headerB64 = base64UrlEncode(Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" }), "utf8"));
  const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), "utf8"));
  const signingInput = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac("sha256", secret).update(signingInput, "utf8").digest();
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

/**
 * Verifies an HS256 JWT token using timing-safe signature comparison and expiration checking.
 */
export function verifyHs256Jwt(token: string, secret: string): Record<string, unknown> {
  if (!secret || secret.trim().length === 0) {
    throw new AuthError(500, "SUPABASE_JWT_SECRET is required when AUTH_MODE=supabase_jwt.");
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AuthError(401, "Malformed Bearer JWT token.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string };
  let payload: Record<string, unknown>;
  try {
    const parsedHeader: unknown = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
    const parsedPayload: unknown = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
    if (
      !parsedHeader ||
      typeof parsedHeader !== "object" ||
      Array.isArray(parsedHeader) ||
      !parsedPayload ||
      typeof parsedPayload !== "object" ||
      Array.isArray(parsedPayload)
    ) {
      throw new AuthError(401, "Invalid Bearer JWT JSON object structure.");
    }
    header = parsedHeader as { alg?: string };
    payload = parsedPayload as Record<string, unknown>;
  } catch (err) {
    if (err instanceof AuthError) {
      throw err;
    }
    throw new AuthError(401, "Invalid Bearer JWT encoding.");
  }
  if (header.alg !== "HS256") {
    throw new AuthError(401, `Unsupported JWT algorithm: ${String(header.alg ?? "none")}`);
  }

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${headerB64}.${payloadB64}`, "utf8")
    .digest();
  const actualSig = base64UrlDecode(sigB64);

  if (
    expectedSig.byteLength !== actualSig.byteLength ||
    !crypto.timingSafeEqual(expectedSig, actualSig)
  ) {
    throw new AuthError(401, "Invalid Bearer JWT signature.");
  }

  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
    throw new AuthError(401, "Bearer JWT token is missing a valid numeric 'exp' claim.");
  }
  if (Date.now() / 1000 > payload.exp) {
    throw new AuthError(401, "Bearer JWT token has expired.");
  }

  return payload;
}

export function getActiveAuthMode(override?: AuthMode): AuthMode {
  if (override) {
    return override;
  }
  const raw = process.env.AUTH_MODE?.trim();
  if (!raw || raw === "local_uat") {
    return "local_uat";
  }
  if (raw === "supabase_jwt") {
    return "supabase_jwt";
  }
  throw new AuthError(
    500,
    `Invalid AUTH_MODE value: expected 'local_uat' or 'supabase_jwt'.`
  );
}

/**
 * Resolves the authenticated learner `userId` from an incoming HTTP `Request`.
 */
export function resolveRequestUser(
  request: Request,
  options: {
    authMode?: AuthMode;
    defaultUserId?: string;
    jwtSecret?: string;
  } = {}
): ResolvedRequestUser {
  const authMode = getActiveAuthMode(options.authMode);
  const defaultUserId = options.defaultUserId ?? "USR-UAT-01";

  if (authMode === "supabase_jwt") {
    // Hard lockdown: ignore `x-learningtool-user`, `?user=`, and `lt_user` cookie completely
    const authHeader = request.headers.get("authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      throw new AuthError(
        401,
        "Authentication required: provide Authorization: Bearer <jwt> when AUTH_MODE=supabase_jwt."
      );
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const secret = options.jwtSecret ?? process.env.SUPABASE_JWT_SECRET ?? "";
    const claims = verifyHs256Jwt(token, secret);
    const sub = typeof claims.sub === "string" ? claims.sub.trim() : "";
    if (!sub || !USER_ID_REGEX.test(sub)) {
      throw new AuthError(401, "Bearer JWT token is missing a valid 'sub' user identifier.");
    }
    return {
      userId: sub,
      authMode,
      authProvider: "supabase_jwt",
    };
  }

  // `local_uat` mode: allow explicit learner switching via header, query param, or cookie
  const url = new URL(request.url);
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const candidate =
    request.headers.get("x-learningtool-user")?.trim() ||
    url.searchParams.get("user")?.trim() ||
    cookies["lt_user"]?.trim() ||
    defaultUserId;

  if (!USER_ID_REGEX.test(candidate)) {
    throw new AuthError(
      400,
      "Invalid learner userId format: must match /^[A-Za-z0-9_-]{3,64}$/."
    );
  }

  return {
    userId: candidate,
    authMode,
    authProvider: "local_uat",
  };
}

/**
 * Ensures the resolved learner exists in `users`, enforcing the `<=100` auto-provisioned
 * UAT user cap when `authProvider === 'local_uat'`.
 */
export function ensureUserRecord(
  store: LearningStore,
  userId: string,
  authProvider: "local_uat" | "supabase_jwt",
  nowIso: string
): { created: boolean } {
  const existing = store.db
    .prepare(`SELECT id FROM users WHERE id = ?`)
    .get(userId) as { id: string } | undefined;
  if (existing) {
    return { created: false };
  }

  if (authProvider === "local_uat") {
    const countRow = store.db
      .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE auth_provider = 'local_uat'`)
      .get() as { cnt: number };
    if (countRow.cnt >= MAX_AUTO_PROVISIONED_UAT_USERS) {
      throw new AuthError(
        429,
        `Auto-provisioned UAT learner limit (${MAX_AUTO_PROVISIONED_UAT_USERS}) reached.`
      );
    }
  }

  const baseEmail = `${userId.toLowerCase()}@uat.learningtool.local`;
  const emailTaken = store.db
    .prepare(`SELECT id FROM users WHERE email = ?`)
    .get(baseEmail) as { id: string } | undefined;
  const uniqueEmail = emailTaken
    ? `${userId.toLowerCase()}.${crypto
        .createHash("sha256")
        .update(userId, "utf8")
        .digest("hex")
        .slice(0, 8)}@uat.learningtool.local`
    : baseEmail;

  store.db
    .prepare(
      `INSERT INTO users (id, email, passkey_credential_id, domain_background_notes, auth_provider, created_at)
       VALUES (?, ?, NULL, '', ?, ?)`
    )
    .run(userId, uniqueEmail, authProvider, nowIso);

  return { created: true };
}
