import type { CookieOptions, NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { getDb } from '../db/pool';
import type { SafeUser, UserRole } from '../db/types';

export interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  fullName: string;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: SafeUser;
      sessionPayload?: SessionPayload;
    }
  }
}

export function signSessionToken(user: Pick<SafeUser, 'id' | 'email' | 'role' | 'full_name'>): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.full_name,
  };
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  });
}

export function getSessionCookieOptions(req?: Request): CookieOptions {
  const options: CookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
  if (config.cookieDomain) {
    const cleaned = config.cookieDomain.trim().replace(/^['"]+|['"]+$/g, '').toLowerCase();
    const bare = cleaned.startsWith('.') ? cleaned.slice(1) : cleaned;
    const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
    if (domainRegex.test(bare)) {
      const reqHost = (req?.hostname || '').toLowerCase();
      // Only attach Domain if it actually matches the current request host,
      // otherwise browsers reject the cookie (e.g. Cloud Run / preview URLs).
      if (!reqHost || reqHost === bare || reqHost.endsWith(`.${bare}`)) {
        options.domain = cleaned;
      }
    }
  }
  return options;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(config.sessionCookieName, token, getSessionCookieOptions(res.req));
}

export function clearSessionCookie(res: Response): void {
  const opts = getSessionCookieOptions(res.req);
  delete opts.maxAge;
  res.clearCookie(config.sessionCookieName, opts);
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[config.sessionCookieName];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }
  return null;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof decoded !== 'object' || decoded === null) return null;
    const payload = decoded as SessionPayload;
    if (!payload.sub || !payload.role || !payload.email) return null;
    if (payload.role !== 'admin' && payload.role !== 'staff') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.' });
    return;
  }

  try {
    const db = getDb();
    if (!db.isConfigured()) {
      res.status(503).json({ error: 'Database is not configured. Set DATABASE_URL.' });
      return;
    }

    const result = await db.query<SafeUser>(
      `SELECT id, full_name, email, role, is_active, last_login_at, created_at, updated_at
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [payload.sub]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Account is disabled or no longer exists.' });
      return;
    }

    req.sessionPayload = payload;
    req.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
