import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { CustomerRow } from '../db/types';
import { requireAuth, requireRole } from '../middleware/auth';
import { verifyCsrfForMutations } from '../middleware/csrf';
import { HttpError } from '../middleware/errorHandler';
import { optionalEmailSchema, parsePagination, phoneSchema, uuidSchema } from '../utils/validation';

const router = Router();

const createCustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'Customer name is required.').max(120),
  phone: phoneSchema,
  email: optionalEmailSchema,
  location: z.string().trim().max(160).optional().default('Kolhapur'),
  notes: z.string().trim().max(3000).optional().default(''),
});

const updateCustomerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: phoneSchema.optional(),
    email: optionalEmailSchema,
    location: z.string().trim().max(160).optional(),
    notes: z.string().trim().max(3000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

router.use(requireAuth);

router.get('/', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const db = getDb();
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const params: unknown[] = [];
    let whereClause = '';
    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE (c.full_name ILIKE $1 OR c.phone ILIKE $1 OR COALESCE(c.email, '') ILIKE $1 OR c.location ILIKE $1)`;
    }

    const countResult = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public.customers c ${whereClause}`,
      params
    );
    const total = Number.parseInt(countResult.rows[0]?.count || '0', 10);

    const dataParams = [...params, limit, offset];
    const rowsResult = await db.query<
      CustomerRow & { enquiry_count: string; project_count: string }
    >(
      `SELECT c.id, c.full_name, c.phone, c.email, c.location, c.notes, c.created_by, c.created_at, c.updated_at,
              (SELECT COUNT(*)::text FROM public.enquiries e WHERE e.customer_id = c.id) AS enquiry_count,
              (SELECT COUNT(*)::text FROM public.projects p WHERE p.customer_id = c.id) AS project_count
       FROM public.customers c
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      data: rowsResult.rows.map((row) => ({
        ...row,
        enquiry_count: Number.parseInt(row.enquiry_count || '0', 10),
        project_count: Number.parseInt(row.project_count || '0', 10),
      })),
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

router.get('/:id', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const db = getDb();
    const customerRes = await db.query<CustomerRow>(
      `SELECT id, full_name, phone, email, location, notes, created_by, created_at, updated_at
       FROM public.customers
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    const customer = customerRes.rows[0];
    if (!customer) {
      throw new HttpError(404, 'Customer not found.');
    }

    const [enquiriesRes, projectsRes] = await Promise.all([
      db.query(
        `SELECT id, project_type, status, wa_status, source, created_at
         FROM public.enquiries
         WHERE customer_id = $1
         ORDER BY created_at DESC`,
        [id]
      ),
      db.query(
        `SELECT id, title, category, status, location, created_at
         FROM public.projects
         WHERE customer_id = $1
         ORDER BY created_at DESC`,
        [id]
      ),
    ]);

    res.json({
      customer,
      enquiries: enquiriesRes.rows,
      projects: projectsRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', verifyCsrfForMutations, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const input = createCustomerSchema.parse(req.body);
    const db = getDb();

    const result = await db.query<CustomerRow>(
      `INSERT INTO public.customers (full_name, phone, email, location, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, phone, email, location, notes, created_by, created_at, updated_at`,
      [input.fullName, input.phone, input.email, input.location, input.notes, req.authUser!.id]
    );

    const created = result.rows[0];
    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'customer.create',
      entityType: 'customer',
      entityId: created.id,
      metadata: { fullName: created.full_name },
      ipAddress: req.ip || null,
    });

    res.status(201).json({ message: 'Customer created.', customer: created });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', verifyCsrfForMutations, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const input = updateCustomerSchema.parse(req.body);
    const db = getDb();

    const setParts: string[] = [];
    const params: unknown[] = [];

    if (input.fullName !== undefined) {
      params.push(input.fullName);
      setParts.push(`full_name = $${params.length}`);
    }
    if (input.phone !== undefined) {
      params.push(input.phone);
      setParts.push(`phone = $${params.length}`);
    }
    if (input.email !== undefined) {
      params.push(input.email);
      setParts.push(`email = $${params.length}`);
    }
    if (input.location !== undefined) {
      params.push(input.location);
      setParts.push(`location = $${params.length}`);
    }
    if (input.notes !== undefined) {
      params.push(input.notes);
      setParts.push(`notes = $${params.length}`);
    }

    params.push(id);
    const result = await db.query<CustomerRow>(
      `UPDATE public.customers
       SET ${setParts.join(', ')}
       WHERE id = $${params.length}
       RETURNING id, full_name, phone, email, location, notes, created_by, created_at, updated_at`,
      params
    );

    const updated = result.rows[0];
    if (!updated) {
      throw new HttpError(404, 'Customer not found.');
    }

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'customer.update',
      entityType: 'customer',
      entityId: updated.id,
      metadata: Object.keys(input).reduce<Record<string, boolean>>((acc, key) => {
        acc[key] = true;
        return acc;
      }, {}),
      ipAddress: req.ip || null,
    });

    res.json({ message: 'Customer updated.', customer: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', verifyCsrfForMutations, requireRole('admin'), async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const db = getDb();
    const deleted = await db.query<{ id: string; full_name: string }>(
      `DELETE FROM public.customers WHERE id = $1 RETURNING id, full_name`,
      [id]
    );
    if (!deleted.rows[0]) {
      throw new HttpError(404, 'Customer not found.');
    }

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'customer.delete',
      entityType: 'customer',
      entityId: deleted.rows[0].id,
      metadata: { fullName: deleted.rows[0].full_name },
      ipAddress: req.ip || null,
    });

    res.json({ message: 'Customer deleted.', id: deleted.rows[0].id });
  } catch (error) {
    next(error);
  }
});

export default router;
