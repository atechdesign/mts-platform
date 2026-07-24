import crypto from "node:crypto";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { revokedRefreshTokensTable } from "../db/schema/admin";

export type AuthRole = string;

export interface JwtClaims extends JwtPayload {
  sub: string;
  email: string;
  role: AuthRole;
  // Company the user belongs to, when applicable (company-side users). Absent
  // for government/super-admin users and for tokens minted before this claim
  // was introduced — consumers must treat it as optional and fall back to a
  // DB lookup (resolveCompanyForUser) when scoping is required.
  companyId?: number;
  type: "access" | "refresh";
  // jti is standard JWT registered claim (RFC 7519) — present on refresh
  // tokens issued from `signRefreshToken` so we can revoke them individually.
  jti?: string;
}

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set — cannot sign or verify tokens");
  }
  return secret;
}

function getAccessTtl(): SignOptions["expiresIn"] {
  return (process.env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"]) ?? "1h";
}

function getRefreshTtl(): SignOptions["expiresIn"] {
  return (process.env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"]) ?? "7d";
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(":")) return false;
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  let computed: Buffer;
  try {
    computed = crypto.scryptSync(plain, salt, 64);
  } catch {
    return false;
  }
  const expectedBuf = Buffer.from(expected, "hex");
  if (computed.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(computed, expectedBuf);
}

export function signAccessToken(payload: {
  sub: string;
  email: string;
  role: AuthRole;
  companyId?: number | null;
}): string {
  // `user_id` mirrors `sub` for the portal's RouteGuard which decodes the
  // JWT client-side and expects `user_id` (a legacy claim from v2's auth).
  const { companyId, ...rest } = payload;
  return jwt.sign(
    {
      ...rest,
      user_id: payload.sub,
      ...(companyId != null ? { companyId } : {}),
      type: "access",
    },
    getSecret(),
    { algorithm: "HS256", expiresIn: getAccessTtl() },
  );
}

export function signRefreshToken(payload: {
  sub: string;
  email: string;
  role: AuthRole;
  companyId?: number | null;
}): string {
  const { companyId, ...rest } = payload;
  // Generate a random JWT ID so we can revoke individual refresh tokens
  // (the revoked_refresh_tokens table stores jti values).
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      ...rest,
      user_id: payload.sub,
      ...(companyId != null ? { companyId } : {}),
      type: "refresh",
    },
    getSecret(),
    { algorithm: "HS256", expiresIn: getRefreshTtl(), jwtid: jti },
  );
}

// Returns true when the given refresh-token jti has been revoked. Caller
// (typically the /api/auth/refresh handler) should reject the request with
// 401 when this returns true.
export async function isRefreshTokenRevoked(jti: string): Promise<boolean> {
  if (!jti) return false;
  const [row] = await db
    .select({ jti: revokedRefreshTokensTable.jti })
    .from(revokedRefreshTokensTable)
    .where(eq(revokedRefreshTokensTable.jti, jti))
    .limit(1);
  return !!row;
}

// Record a refresh-token jti as revoked. Idempotent (onConflictDoNothing)
// so concurrent logout+rotate paths cannot collide. expiresAt mirrors the
// JWT's exp claim so the cleanup cron knows when it's safe to delete.
export async function revokeRefreshToken(
  jti: string,
  userId: number,
  expiresAt: Date,
): Promise<void> {
  if (!jti) return;
  await db
    .insert(revokedRefreshTokensTable)
    .values({ jti, userId, expiresAt })
    .onConflictDoNothing();
}

export function verifyToken(token: string, expectedType: "access" | "refresh"): JwtClaims {
  const decoded = jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
  if (typeof decoded === "string" || !decoded || typeof decoded !== "object") {
    throw new Error("Invalid token payload");
  }
  const claims = decoded as JwtClaims;
  if (claims.type !== expectedType) {
    throw new Error(`Token type mismatch: expected ${expectedType}, got ${claims.type}`);
  }
  return claims;
}
