import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { AuditLogRow, SafeUser } from '../db/types';
import { requireAuth, requireRole } from '../middleware/auth';
import { verifyCsrfForMutations } from '../middleware/csrf';
import { HttpError } from '../middleware/errorHandler';
import {
  parsePagination,
  strongPasswordSchema,
  userRoleSchema,
  uuidSchema,
} from '../utils/validation';

const router = Router();

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Valid email is required.').transform((v) => v.toLowerCase()),
  password: strongPasswordSchema,
  role: userRoleSchema.optional().default('staff'),
  isActive: z.boolean().optional().default(true),
});

const updateStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    role: userRoleSchema.optional(),
    isActive: z.boolean().optional(),
    password: strongPasswordSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

// All routes in this router are strictly restricted to authenticated Admins.
router.use(requireAuth, requireRole('admin'));

router.get('/stats', async (_req, res, next) => {
  try {
    const db = getDb();
    const [
      enquiryStatusRes,
      projectStatusRes,
      countsRes,
      recentEnquiriesRes,
    ] = await Promise.all([
      db.query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count
         FROM public.enquiries
         GROUP BY status`
      ),
      db.query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count
         FROM public.projects
         GROUP BY status`
      ),
      db.query<{
        total_enquiries: string;
        follow_ups_due_today: string;
        overdue_follow_ups: string;
        total_customers: string;
        total_projects: string;
        published_projects: string;
        total_staff: string;
        active_staff: string;
        total_ai_conversations: string;
        total_ai_messages: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::text FROM public.enquiries) AS total_enquiries,
           (SELECT COUNT(*)::text FROM public.enquiries WHERE follow_up_date = CURRENT_DATE AND status <> 'Completed') AS follow_ups_due_today,
           (SELECT COUNT(*)::text FROM public.enquiries WHERE follow_up_date IS NOT NULL AND follow_up_date < CURRENT_DATE AND status <> 'Completed') AS overdue_follow_ups,
           (SELECT COUNT(*)::text FROM public.customers) AS total_customers,
           (SELECT COUNT(*)::text FROM public.projects) AS total_projects,
           (SELECT COUNT(*)::text FROM public.projects WHERE is_published = true) AS published_projects,
           (SELECT COUNT(*)::text FROM public.users) AS total_staff,
           (SELECT COUNT(*)::text FROM public.users WHERE is_active = true) AS active_staff,
           (SELECT COUNT(*)::text FROM public.ai_conversations) AS total_ai_conversations,
           (SELECT COUNT(*)::text FROM public.ai_messages) AS total_ai_messages`
      ),
      db.query(
        `SELECT id, name, phone, project_type, status, wa_status, source, follow_up_date, created_at
         FROM public.enquiries
         ORDER BY created_at DESC
         LIMIT 5`
      ),
    ]);

    const c = countsRes.rows[0];
    const enquiriesByStatus: Record<string, number> = {
      New: 0,
      Contacted: 0,
      'In Progress': 0,
      Completed: 0,
    };
    for (const row of enquiryStatusRes.rows) {
      enquiriesByStatus[row.status] = Number.parseInt(row.count, 10);
    }

    const projectsByStatus: Record<string, number> = {
      Planning: 0,
      Design: 0,
      'Working Drawings': 0,
      Execution: 0,
      Completed: 0,
    };
    for (const row of projectStatusRes.rows) {
      projectsByStatus[row.status] = Number.parseInt(row.count, 10);
    }

    res.json({
      totals: {
        enquiries: Number.parseInt(c?.total_enquiries || '0', 10),
        newEnquiries: enquiriesByStatus.New || 0,
        followUpsDueToday: Number.parseInt(c?.follow_ups_due_today || '0', 10),
        overdueFollowUps: Number.parseInt(c?.overdue_follow_ups || '0', 10),
        customers: Number.parseInt(c?.total_customers || '0', 10),
        projects: Number.parseInt(c?.total_projects || '0', 10),
        publishedProjects: Number.parseInt(c?.published_projects || '0', 10),
        users: Number.parseInt(c?.total_staff || '0', 10),
        activeUsers: Number.parseInt(c?.active_staff || '0', 10),
        aiConversations: Number.parseInt(c?.total_ai_conversations || '0', 10),
        aiMessages: Number.parseInt(c?.total_ai_messages || '0', 10),
      },
      breakdowns: {
        enquiriesByStatus,
        projectsByStatus,
      },
      recentEnquiries: recentEnquiriesRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    const db = getDb();
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
    const countRes = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public.audit_logs`
    );
    const total = Number.parseInt(countRes.rows[0]?.count || '0', 10);

    const rowsRes = await db.query<AuditLogRow & { actor_email: string | null }>(
      `SELECT a.id, a.actor_user_id, u.email AS actor_email,
              a.action, a.entity_type, a.entity_id, a.metadata, a.ip_address, a.created_at
       FROM public.audit_logs a
       LEFT JOIN public.users u ON u.id = a.actor_user_id
       ORDER BY a.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({
      data: rowsRes.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/staff', async (_req, res, next) => {
  try {
    const db = getDb();
    const result = await db.query<SafeUser>(
      `SELECT id, full_name, email, role, is_active, last_login_at, created_at, updated_at
       FROM public.users
       ORDER BY role ASC, created_at DESC`
    );
    res.json({ data: result.rows });
  } catch (error) {
    next(error);
  }
});

router.post('/staff', verifyCsrfForMutations, async (req, res, next) => {
  try {
    const input = createStaffSchema.parse(req.body);
    const db = getDb();
    const passwordHash = await bcrypt.hash(input.password, config.bcryptCost);

    const result = await db.query<SafeUser>(
      `INSERT INTO public.users (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, is_active, last_login_at, created_at, updated_at`,
      [input.fullName, input.email, passwordHash, input.role, input.isActive]
    );

    const created = result.rows[0];
    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'staff.create',
      entityType: 'user',
      entityId: created.id,
      metadata: { email: created.email, role: created.role },
      ipAddress: req.ip || null,
    });

    res.status(201).json({ message: 'Staff account created.', user: created });
  } catch (error) {
    next(error);
  }
});

router.patch('/staff/:id', verifyCsrfForMutations, async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const input = updateStaffSchema.parse(req.body);
    const db = getDb();

    if (
      id === req.authUser!.id &&
      (input.isActive === false || (input.role && input.role !== 'admin'))
    ) {
      throw new HttpError(400, 'You cannot deactivate or demote your own admin account.');
    }

    const setParts: string[] = [];
    const params: unknown[] = [];

    if (input.fullName !== undefined) {
      params.push(input.fullName);
      setParts.push(`full_name = $${params.length}`);
    }
    if (input.role !== undefined) {
      params.push(input.role);
      setParts.push(`role = $${params.length}`);
    }
    if (input.isActive !== undefined) {
      params.push(input.isActive);
      setParts.push(`is_active = $${params.length}`);
    }
    if (input.password !== undefined) {
      const hash = await bcrypt.hash(input.password, config.bcryptCost);
      params.push(hash);
      setParts.push(`password_hash = $${params.length}`);
    }

    params.push(id);
    const result = await db.query<SafeUser>(
      `UPDATE public.users
       SET ${setParts.join(', ')}
       WHERE id = $${params.length}
       RETURNING id, full_name, email, role, is_active, last_login_at, created_at, updated_at`,
      params
    );

    const updated = result.rows[0];
    if (!updated) {
      throw new HttpError(404, 'Staff account not found.');
    }

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'staff.update',
      entityType: 'user',
      entityId: updated.id,
      metadata: {
        role: updated.role,
        isActive: updated.is_active,
        passwordReset: Boolean(input.password),
      },
      ipAddress: req.ip || null,
    });

    res.json({ message: 'Staff account updated.', user: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/staff/:id', verifyCsrfForMutations, async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    if (id === req.authUser!.id) {
      throw new HttpError(400, 'You cannot delete your own admin account.');
    }

    const db = getDb();
    const deleted = await db.query<{ id: string; email: string }>(
      `DELETE FROM public.users WHERE id = $1 RETURNING id, email`,
      [id]
    );
    if (!deleted.rows[0]) {
      throw new HttpError(404, 'Staff account not found.');
    }

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'staff.delete',
      entityType: 'user',
      entityId: deleted.rows[0].id,
      metadata: { email: deleted.rows[0].email },
      ipAddress: req.ip || null,
    });

    res.json({ message: 'Staff account deleted.', id: deleted.rows[0].id });
  } catch (error) {
    next(error);
  }
});

export default router;
