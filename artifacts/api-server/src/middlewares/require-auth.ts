import type { Request, Response, NextFunction } from "express";
import { verifyToken, type JwtClaims } from "../lib/auth";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
        // Present when the access token carried a companyId claim. May be
        // undefined for government/super-admin users or for older tokens —
        // company-scoped middleware (requireCompanyAdmin) resolves it from the
        // DB as a fallback in that case.
        companyId?: number;
      };
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : undefined;
  const cookieToken = (req as any).cookies?.mts_jwt as string | undefined;
  const token = bearer || cookieToken;
  if (!token) {
    res.status(401).json({ error: "Missing Bearer token" });
    return;
  }

  let claims: JwtClaims;
  try {
    claims = verifyToken(token, "access");
  } catch (e: any) {
    res.status(401).json({ error: "Invalid or expired token", detail: e?.message });
    return;
  }

  req.user = {
    id: String(claims.sub),
    email: String(claims.email),
    role: String(claims.role),
    companyId:
      typeof claims.companyId === "number" ? claims.companyId : undefined,
  };
  next();
}
