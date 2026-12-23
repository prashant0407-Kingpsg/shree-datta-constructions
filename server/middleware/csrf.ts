import type { NextFunction, Request, Response } from 'express';
import { isOriginAllowed } from '../config';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getRequestHost(req: Request): string {
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string' && forwardedHost.trim().length > 0) {
    return forwardedHost.split(',')[0].trim().toLowerCase();
  }
  return (req.headers.host || '').trim().toLowerCase();
}

function originMatchesHost(origin: string, host: string): boolean {
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === host;
  } catch {
    return false;
  }
}

/**
 * Verifies same-origin/allowlisted Origin (or custom X-Requested-With header when
 * Origin is omitted) on cookie-authenticated state-changing requests.
 */
export function verifyCsrfForMutations(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.headers.origin;
  const host = getRequestHost(req);

  if (typeof originHeader === 'string' && originHeader.trim().length > 0) {
    const origin = originHeader.trim();
    if (originMatchesHost(origin, host) || isOriginAllowed(origin)) {
      next();
      return;
    }
    res.status(403).json({ error: 'Cross-origin request blocked by CSRF protection.' });
    return;
  }

  const refererHeader = req.headers.referer;
  if (typeof refererHeader === 'string' && refererHeader.trim().length > 0) {
    if (originMatchesHost(refererHeader, host)) {
      next();
      return;
    }
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (isOriginAllowed(refOrigin)) {
        next();
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid Referer header.' });
      return;
    }
    res.status(403).json({ error: 'Cross-origin request blocked by CSRF protection.' });
    return;
  }

  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.trim().length > 0) {
    next();
    return;
  }

  res.status(403).json({
    error: 'Missing Origin or X-Requested-With header on state-changing request.',
  });
}
