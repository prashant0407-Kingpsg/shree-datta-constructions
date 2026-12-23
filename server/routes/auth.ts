import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { SafeUser, UserRow } from '../db/types';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from '../middleware/auth';
import { verifyCsrfForMutations } from '../middleware/csrf';
import { HttpError } from '../middleware/errorHandler';
import { authLimiter } from '../middleware/rateLimit';
import { strongPasswordSchema } from '../utils/validation';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required.').max(128),
});

const bootstrapSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').transform((v) => v.toLowerCase()),
  password: strongPasswordSchema,
});

function sanitizeUser(user: UserRow | SafeUser): SafeUser {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

router.get('/setup-status', async (_req, res, next) => {
  try {
    const db = getDb();
    const envAdminConfigured = Boolean(config.adminEmail && config.adminPassword);

    if (!db.isConfigured()) {
      res.json({
        databaseConfigured: false,
        envAdminConfigured,
        needsAdminBootstrap: false,
      });
      return;
    }

    const result = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public.users WHERE role = 'admin'`
    );
    const adminCount = Number.parseInt(result.rows[0]?.count || '0', 10);

    res.json({
      databaseConfigured: true,
      envAdminConfigured,
      needsAdminBootstrap: !envAdminConfigured && adminCount === 0,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/bootstrap-admin', authLimiter, verifyCsrfForMutations, async (req, res, next) => {
  try {
    if (config.adminEmail && config.adminPassword) {
      throw new HttpError(
        403,
        'Admin bootstrap is disabled because ADMIN_EMAIL and ADMIN_PASSWORD are configured on the server.'
      );
    }

    const input = bootstrapSchema.parse(req.body);
    const db = getDb();
    if (!db.isConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Set DATABASE_URL before bootstrapping the admin account.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(input.password, config.bcryptCost);

    const createdUser = await db.withTransaction(async (client) => {
      // Advisory lock prevents concurrent first-run bootstrap races.
      await client.query(`SELECT pg_advisory_xact_lock(781234561)`);
      const countRes = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM public.users WHERE role = 'admin'`
      );
      const existingAdmins = Number.parseInt(countRes.rows[0]?.count || '0', 10);
      if (existingAdmins > 0) {
        throw new HttpError(403, 'Initial admin account has already been configured.');
      }

      const insertRes = await client.query<UserRow>(
        `INSERT INTO public.users (full_name, email, password_hash, role, is_active, last_login_at)
         VALUES ($1, $2, $3, 'admin', true, now())
         RETURNING id, full_name, email, password_hash, role, is_active, last_login_at, created_at, updated_at`,
        [input.fullName, input.email, passwordHash]
      );
      return insertRes.rows[0];
    });

    const safeUser = sanitizeUser(createdUser);
    const token = signSessionToken(safeUser);
    setSessionCookie(res, token);

    await recordAuditLog({
      actorUserId: safeUser.id,
      action: 'admin.bootstrap',
      entityType: 'user',
      entityId: safeUser.id,
      metadata: { email: safeUser.email },
      ipAddress: req.ip || null,
    });

    res.status(201).json({
      message: 'Primary admin account created and signed in.',
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', authLimiter, verifyCsrfForMutations, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const db = getDb();
    if (!db.isConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Set DATABASE_URL to enable login.',
      });
      return;
    }

    const result = await db.query<UserRow>(
      `SELECT id, full_name, email, password_hash, role, is_active, last_login_at, created_at, updated_at
       FROM public.users
       WHERE email = $1
       LIMIT 1`,
      [input.email]
    );

    const user = result.rows[0];
    const invalidMsg = 'Invalid email or password.';

    if (!user || !user.is_active) {
      // Constant-time-like dummy compare prevents fast user enumeration.
      await bcrypt.compare(input.password, '$2b$12$C6UzMDM.H6dfI/f/IKcEeO4V6l2F2wK4Z0x4Z7bX7X0e2M3aR5lW6');
      res.status(401).json({ error: invalidMsg });
      return;
    }

    const passwordOk = await bcrypt.compare(input.password, user.password_hash);
    if (!passwordOk) {
      await recordAuditLog({
        actorUserId: user.id,
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user.id,
        metadata: { email: input.email },
        ipAddress: req.ip || null,
      });
      res.status(401).json({ error: invalidMsg });
      return;
    }

    const updateRes = await db.query<SafeUser>(
      `UPDATE public.users
       SET last_login_at = now()
       WHERE id = $1
       RETURNING id, full_name, email, role, is_active, last_login_at, created_at, updated_at`,
      [user.id]
    );

    const safeUser = updateRes.rows[0] || sanitizeUser(user);
    const token = signSessionToken(safeUser);
    setSessionCookie(res, token);

    await recordAuditLog({
      actorUserId: safeUser.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: safeUser.id,
      metadata: { role: safeUser.role },
      ipAddress: req.ip || null,
    });

    res.json({
      message: 'Signed in successfully.',
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', verifyCsrfForMutations, async (req, res) => {
  clearSessionCookie(res);
  if (req.authUser?.id) {
    await recordAuditLog({
      actorUserId: req.authUser.id,
      action: 'auth.logout',
      entityType: 'user',
      entityId: req.authUser.id,
      ipAddress: req.ip || null,
    });
  }
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.authUser });
});

export default router;
