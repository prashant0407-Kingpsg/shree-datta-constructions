import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { ProjectRow } from '../db/types';
import { requireAuth, requireRole } from '../middleware/auth';
import { verifyCsrfForMutations } from '../middleware/csrf';
import { HttpError } from '../middleware/errorHandler';
import {
  parsePagination,
  projectCategorySchema,
  projectStatusSchema,
  safeImageUrlSchema,
  uuidSchema,
} from '../utils/validation';

const router = Router();

const createProjectSchema = z.object({
  customerId: z.union([uuidSchema, z.null()]).optional().default(null),
  title: z.string().trim().min(2, 'Project title is required.').max(160),
  category: projectCategorySchema,
  location: z.string().trim().max(160).optional().default('Kolhapur'),
  scope: z.string().trim().max(160).optional().default('Planning & Design'),
  description: z.string().trim().max(4000).optional().default(''),
  imageUrl: safeImageUrlSchema,
  status: projectStatusSchema.optional().default('Planning'),
  assignedEngineerId: z.union([uuidSchema, z.null()]).optional().default(null),
  isPublished: z.boolean().optional().default(false),
});

const updateProjectSchema = z
  .object({
    customerId: z.union([uuidSchema, z.null()]).optional(),
    title: z.string().trim().min(2).max(160).optional(),
    category: projectCategorySchema.optional(),
    location: z.string().trim().max(160).optional(),
    scope: z.string().trim().max(160).optional(),
    description: z.string().trim().max(4000).optional(),
    imageUrl: safeImageUrlSchema,
    status: projectStatusSchema.optional(),
    assignedEngineerId: z.union([uuidSchema, z.null()]).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

// Public portfolio showcase endpoint (never exposes customer details).
router.get('/public', async (req, res, next) => {
  try {
    const db = getDb();
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const params: unknown[] = [];
    let categoryFilter = '';
    if (category && category !== 'All') {
      const parsed = projectCategorySchema.safeParse(category);
      if (!parsed.success) {
        throw new HttpError(400, 'Invalid project category.');
      }
      params.push(parsed.data);
      categoryFilter = `AND category = $1`;
    }

    const result = await db.query<
      Pick<ProjectRow, 'id' | 'title' | 'category' | 'location' | 'scope' | 'description' | 'image_url' | 'status'>
    >(
      `SELECT id, title, category, location, scope, description, image_url, status
       FROM public.projects
       WHERE is_published = true ${categoryFilter}
       ORDER BY created_at DESC
       LIMIT 50`,
      params
    );

    res.json({ data: result.rows });
  } catch (error) {
    next(error);
  }
});

// Staff & Admin routes
router.get('/', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const db = getDb();
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(`(p.title ILIKE $${idx} OR p.location ILIKE $${idx} OR p.description ILIKE $${idx})`);
    }
    if (category) {
      const parsed = projectCategorySchema.safeParse(category);
      if (!parsed.success) throw new HttpError(400, 'Invalid project category filter.');
      params.push(parsed.data);
      conditions.push(`p.category = $${params.length}`);
    }
    if (status) {
      const parsed = projectStatusSchema.safeParse(status);
      if (!parsed.success) throw new HttpError(400, 'Invalid project status filter.');
      params.push(parsed.data);
      conditions.push(`p.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public.projects p ${whereClause}`,
      params
    );
    const total = Number.parseInt(countResult.rows[0]?.count || '0', 10);

    const dataParams = [...params, limit, offset];
    const rowsResult = await db.query<
      ProjectRow & { customer_name: string | null; assigned_engineer_name: string | null }
    >(
      `SELECT p.id, p.customer_id, c.full_name AS customer_name,
              p.title, p.category, p.location, p.scope, p.description,
              p.image_url, p.status, p.assigned_engineer_id,
              u.full_name AS assigned_engineer_name,
              p.is_published, p.created_at, p.updated_at
       FROM public.projects p
       LEFT JOIN public.customers c ON c.id = p.customer_id
       LEFT JOIN public.users u ON u.id = p.assigned_engineer_id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      data: rowsResult.rows,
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

router.get('/:id', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const db = getDb();
    const result = await db.query<
      ProjectRow & { customer_name: string | null; assigned_engineer_name: string | null }
    >(
      `SELECT p.id, p.customer_id, c.full_name AS customer_name,
              p.title, p.category, p.location, p.scope, p.description,
              p.image_url, p.status, p.assigned_engineer_id,
              u.full_name AS assigned_engineer_name,
              p.is_published, p.created_at, p.updated_at
       FROM public.projects p
       LEFT JOIN public.customers c ON c.id = p.customer_id
       LEFT JOIN public.users u ON u.id = p.assigned_engineer_id
       WHERE p.id = $1
       LIMIT 1`,
      [id]
    );
    if (!result.rows[0]) {
      throw new HttpError(404, 'Project not found.');
    }
    res.json({ project: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('staff', 'admin'),
  async (req, res, next) => {
    try {
      const input = createProjectSchema.parse(req.body);
      const db = getDb();
      const result = await db.query<ProjectRow>(
        `INSERT INTO public.projects (
           customer_id, title, category, location, scope, description,
           image_url, status, assigned_engineer_id, is_published
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, customer_id, title, category, location, scope, description,
                   image_url, status, assigned_engineer_id, is_published, created_at, updated_at`,
        [
          input.customerId,
          input.title,
          input.category,
          input.location,
          input.scope,
          input.description,
          input.imageUrl,
          input.status,
          input.assignedEngineerId,
          input.isPublished,
        ]
      );

      const created = result.rows[0];
      await recordAuditLog({
        actorUserId: req.authUser!.id,
        action: 'project.create',
        entityType: 'project',
        entityId: created.id,
        metadata: { title: created.title, category: created.category },
        ipAddress: req.ip || null,
      });

      res.status(201).json({ message: 'Project created.', project: created });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('staff', 'admin'),
  async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const input = updateProjectSchema.parse(req.body);
      const db = getDb();

      const fieldMap: Array<[keyof typeof input, string]> = [
        ['customerId', 'customer_id'],
        ['title', 'title'],
        ['category', 'category'],
        ['location', 'location'],
        ['scope', 'scope'],
        ['description', 'description'],
        ['imageUrl', 'image_url'],
        ['status', 'status'],
        ['assignedEngineerId', 'assigned_engineer_id'],
        ['isPublished', 'is_published'],
      ];

      const setParts: string[] = [];
      const params: unknown[] = [];
      for (const [key, column] of fieldMap) {
        if (input[key] !== undefined) {
          params.push(input[key]);
          setParts.push(`${column} = $${params.length}`);
        }
      }

      params.push(id);
      const result = await db.query<ProjectRow>(
        `UPDATE public.projects
         SET ${setParts.join(', ')}
         WHERE id = $${params.length}
         RETURNING id, customer_id, title, category, location, scope, description,
                   image_url, status, assigned_engineer_id, is_published, created_at, updated_at`,
        params
      );

      const updated = result.rows[0];
      if (!updated) {
        throw new HttpError(404, 'Project not found.');
      }

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        action: 'project.update',
        entityType: 'project',
        entityId: updated.id,
        metadata: { status: updated.status, isPublished: updated.is_published },
        ipAddress: req.ip || null,
      });

      res.json({ message: 'Project updated.', project: updated });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const db = getDb();
      const deleted = await db.query<{ id: string; title: string }>(
        `DELETE FROM public.projects WHERE id = $1 RETURNING id, title`,
        [id]
      );
      if (!deleted.rows[0]) {
        throw new HttpError(404, 'Project not found.');
      }

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        action: 'project.delete',
        entityType: 'project',
        entityId: deleted.rows[0].id,
        metadata: { title: deleted.rows[0].title },
        ipAddress: req.ip || null,
      });

      res.json({ message: 'Project deleted.', id: deleted.rows[0].id });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
