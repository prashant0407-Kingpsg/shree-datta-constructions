import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { EnquiryRow } from '../db/types';
import { requireAuth, requireRole } from '../middleware/auth';
import { verifyCsrfForMutations } from '../middleware/csrf';
import { HttpError } from '../middleware/errorHandler';
import { enquirySubmitLimiter } from '../middleware/rateLimit';
import { insertEnquiryWithCustomer } from '../services/enquiryService';
import {
  enquiryStatusSchema,
  escapeCsvCell,
  followUpDateSchema,
  followUpFilterSchema,
  optionalEmailSchema,
  parsePagination,
  phoneSchema,
  uuidSchema,
  waStatusSchema,
} from '../utils/validation';
import {
  buildClientWhatsAppReplyUrl,
  buildWhatsAppShareUrl,
  formatWhatsAppEnquiryMessage,
} from '../utils/whatsapp';

const router = Router();

const createEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  phone: phoneSchema,
  email: optionalEmailSchema,
  projectType: z.string().trim().min(2, 'Please select a project type.').max(120),
  message: z.string().trim().min(5, 'Please tell us a little about your project.').max(3000),
  source: z.enum(['website', 'ai_assistant', 'manual']).optional().default('website'),
  followUpDate: followUpDateSchema,
});

const updateEnquirySchema = z
  .object({
    status: enquiryStatusSchema.optional(),
    assignedTo: z.union([uuidSchema, z.null()]).optional(),
    staffNotes: z.string().trim().max(3000).optional(),
    waStatus: waStatusSchema.optional(),
    followUpDate: followUpDateSchema,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

const updateWaStatusSchema = z.object({
  waStatus: waStatusSchema,
});

function buildEnquiryFilterClause(query: Record<string, unknown>): {
  whereClause: string;
  params: unknown[];
} {
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const status = typeof query.status === 'string' ? query.status.trim() : '';
  const waStatus = typeof query.waStatus === 'string' ? query.waStatus.trim() : '';
  const assignedTo = typeof query.assignedTo === 'string' ? query.assignedTo.trim() : '';
  const followUpFilter = typeof query.followUpFilter === 'string' ? query.followUpFilter.trim() : '';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(e.name ILIKE $${idx} OR e.phone ILIKE $${idx} OR COALESCE(e.email, '') ILIKE $${idx} OR e.project_type ILIKE $${idx} OR e.message ILIKE $${idx})`
    );
  }

  if (status) {
    const parsedStatus = enquiryStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      throw new HttpError(400, 'Invalid enquiry status filter.');
    }
    params.push(parsedStatus.data);
    conditions.push(`e.status = $${params.length}`);
  }

  if (waStatus) {
    const parsedWa = waStatusSchema.safeParse(waStatus);
    if (!parsedWa.success) {
      throw new HttpError(400, 'Invalid WhatsApp status filter.');
    }
    params.push(parsedWa.data);
    conditions.push(`e.wa_status = $${params.length}`);
  }

  if (assignedTo === 'unassigned') {
    conditions.push(`e.assigned_to IS NULL`);
  } else if (assignedTo) {
    const parsedId = uuidSchema.safeParse(assignedTo);
    if (!parsedId.success) {
      throw new HttpError(400, 'Invalid assignee filter.');
    }
    params.push(parsedId.data);
    conditions.push(`e.assigned_to = $${params.length}`);
  }

  if (followUpFilter && followUpFilter !== 'all') {
    const parsedFollowUp = followUpFilterSchema.safeParse(followUpFilter);
    if (!parsedFollowUp.success) {
      throw new HttpError(400, 'Invalid follow-up filter.');
    }
    if (parsedFollowUp.data === 'overdue') {
      conditions.push(`e.follow_up_date IS NOT NULL AND e.follow_up_date < CURRENT_DATE AND e.status <> 'Completed'`);
    } else if (parsedFollowUp.data === 'today') {
      conditions.push(`e.follow_up_date = CURRENT_DATE AND e.status <> 'Completed'`);
    } else if (parsedFollowUp.data === 'upcoming') {
      conditions.push(`e.follow_up_date > CURRENT_DATE AND e.status <> 'Completed'`);
    } else if (parsedFollowUp.data === 'scheduled') {
      conditions.push(`e.follow_up_date IS NOT NULL`);
    }
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

// Public endpoint used by the website enquiry form (rate-limited).
router.post('/', enquirySubmitLimiter, async (req, res, next) => {
  try {
    const input = createEnquirySchema.parse(req.body);
    const db = getDb();

    const result = await db.withTransaction(async (client) => {
      return insertEnquiryWithCustomer(client, input);
    });

    await recordAuditLog({
      actorUserId: req.authUser?.id ?? null,
      action: 'enquiry.create',
      entityType: 'enquiry',
      entityId: result.id,
      metadata: { projectType: result.project_type, source: result.source },
      ipAddress: req.ip || null,
    });

    const whatsappMessage = formatWhatsAppEnquiryMessage(result);

    res.status(201).json({
      message: 'Enquiry received successfully.',
      enquiry: result,
      whatsapp: {
        message: whatsappMessage,
        shareUrl: buildWhatsAppShareUrl(whatsappMessage),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Active staff options for assignment dropdown (accessible to staff & admin; exposes no emails/hashes).
router.get('/staff-options', requireAuth, requireRole('staff', 'admin'), async (_req, res, next) => {
  try {
    const db = getDb();
    const result = await db.query<{ id: string; full_name: string; role: string }>(
      `SELECT id, full_name, role
       FROM public.users
       WHERE is_active = true
       ORDER BY role ASC, full_name ASC`
    );
    res.json({ data: result.rows });
  } catch (error) {
    next(error);
  }
});

// Summary counters usable by both Staff and Admin dashboards.
router.get('/summary', requireAuth, requireRole('staff', 'admin'), async (_req, res, next) => {
  try {
    const db = getDb();
    const result = await db.query<{
      total: string;
      new_count: string;
      due_today: string;
      overdue: string;
      unassigned: string;
    }>(
      `SELECT
         COUNT(*)::text AS total,
         COUNT(*) FILTER (WHERE status = 'New')::text AS new_count,
         COUNT(*) FILTER (WHERE follow_up_date = CURRENT_DATE AND status <> 'Completed')::text AS due_today,
         COUNT(*) FILTER (WHERE follow_up_date IS NOT NULL AND follow_up_date < CURRENT_DATE AND status <> 'Completed')::text AS overdue,
         COUNT(*) FILTER (WHERE assigned_to IS NULL AND status <> 'Completed')::text AS unassigned
       FROM public.enquiries`
    );
    const row = result.rows[0];
    res.json({
      total: Number.parseInt(row?.total || '0', 10),
      newEnquiries: Number.parseInt(row?.new_count || '0', 10),
      followUpsDueToday: Number.parseInt(row?.due_today || '0', 10),
      overdueFollowUps: Number.parseInt(row?.overdue || '0', 10),
      unassigned: Number.parseInt(row?.unassigned || '0', 10),
    });
  } catch (error) {
    next(error);
  }
});

// Formula-safe RFC-4180 CSV export honoring current filters.
router.get('/export.csv', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const db = getDb();
    const { whereClause, params } = buildEnquiryFilterClause(req.query as Record<string, unknown>);

    const rowsResult = await db.query<EnquiryRow & { assigned_to_name: string | null }>(
      `SELECT e.id, e.name, e.phone, e.email, e.project_type, e.status,
              u.full_name AS assigned_to_name, e.follow_up_date,
              e.wa_status, e.source, e.message, e.staff_notes, e.created_at
       FROM public.enquiries e
       LEFT JOIN public.users u ON u.id = e.assigned_to
       ${whereClause}
       ORDER BY e.created_at DESC
       LIMIT 2000`,
      params
    );

    const headers = [
      'ID',
      'Name',
      'Phone',
      'Email',
      'Project Type',
      'Status',
      'Assigned To',
      'Follow-up Date',
      'WhatsApp Status',
      'Source',
      'Message',
      'Staff Notes',
      'Received Date',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...rowsResult.rows.map((row) =>
        [
          row.id,
          row.name,
          row.phone,
          row.email || '',
          row.project_type,
          row.status,
          row.assigned_to_name || 'Unassigned',
          row.follow_up_date ? String(row.follow_up_date).slice(0, 10) : '',
          row.wa_status,
          row.source,
          row.message,
          row.staff_notes || '',
          typeof row.created_at === 'string' ? row.created_at.slice(0, 10) : '',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      action: 'enquiry.export_csv',
      entityType: 'enquiry',
      entityId: null,
      metadata: { rowCount: rowsResult.rows.length },
      ipAddress: req.ip || null,
    });

    const filename = `shree-datta-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (error) {
    next(error);
  }
});

// Staff & Admin list endpoint
router.get('/', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const db = getDb();
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
    const { whereClause, params } = buildEnquiryFilterClause(req.query as Record<string, unknown>);

    const countResult = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public.enquiries e ${whereClause}`,
      params
    );
    const total = Number.parseInt(countResult.rows[0]?.count || '0', 10);

    const dataParams = [...params, limit, offset];
    const rowsResult = await db.query<EnquiryRow & { assigned_to_name: string | null }>(
      `SELECT e.id, e.customer_id, e.name, e.phone, e.email, e.project_type, e.message,
              e.status, e.assigned_to, u.full_name AS assigned_to_name,
              e.wa_status, e.source, e.staff_notes, e.follow_up_date, e.created_at, e.updated_at
       FROM public.enquiries e
       LEFT JOIN public.users u ON u.id = e.assigned_to
       ${whereClause}
       ORDER BY e.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      data: rowsResult.rows.map((row) => ({
        ...row,
        follow_up_date: row.follow_up_date ? String(row.follow_up_date).slice(0, 10) : null,
        clientWhatsAppUrl: buildClientWhatsAppReplyUrl(row.name, row.phone),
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

router.get('/:id', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const db = getDb();
    const result = await db.query<EnquiryRow & { assigned_to_name: string | null }>(
      `SELECT e.id, e.customer_id, e.name, e.phone, e.email, e.project_type, e.message,
              e.status, e.assigned_to, u.full_name AS assigned_to_name,
              e.wa_status, e.source, e.staff_notes, e.follow_up_date, e.created_at, e.updated_at
       FROM public.enquiries e
       LEFT JOIN public.users u ON u.id = e.assigned_to
       WHERE e.id = $1
       LIMIT 1`,
      [id]
    );
    const enquiry = result.rows[0];
    if (!enquiry) {
      throw new HttpError(404, 'Enquiry not found.');
    }

    res.json({
      enquiry: {
        ...enquiry,
        follow_up_date: enquiry.follow_up_date ? String(enquiry.follow_up_date).slice(0, 10) : null,
        clientWhatsAppUrl: buildClientWhatsAppReplyUrl(enquiry.name, enquiry.phone),
        whatsappShareMessage: formatWhatsAppEnquiryMessage(enquiry),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/:id',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('staff', 'admin'),
  async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const input = updateEnquirySchema.parse(req.body);
      const db = getDb();

      const setParts: string[] = [];
      const params: unknown[] = [];

      if (input.status !== undefined) {
        params.push(input.status);
        setParts.push(`status = $${params.length}`);
      }
      if (input.assignedTo !== undefined) {
        params.push(input.assignedTo);
        setParts.push(`assigned_to = $${params.length}`);
      }
      if (input.staffNotes !== undefined) {
        params.push(input.staffNotes);
        setParts.push(`staff_notes = $${params.length}`);
      }
      if (input.waStatus !== undefined) {
        params.push(input.waStatus);
        setParts.push(`wa_status = $${params.length}`);
      }
      if (input.followUpDate !== undefined) {
        params.push(input.followUpDate);
        setParts.push(`follow_up_date = $${params.length}`);
      }

      params.push(id);
      const result = await db.query<EnquiryRow>(
        `UPDATE public.enquiries
         SET ${setParts.join(', ')}
         WHERE id = $${params.length}
         RETURNING id, customer_id, name, phone, email, project_type, message, status, assigned_to, wa_status, source, staff_notes, follow_up_date, created_at, updated_at`,
        params
      );

      const updated = result.rows[0];
      if (!updated) {
        throw new HttpError(404, 'Enquiry not found.');
      }

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        action: 'enquiry.update',
        entityType: 'enquiry',
        entityId: updated.id,
        metadata: input as Record<string, unknown>,
        ipAddress: req.ip || null,
      });

      res.json({
        message: 'Enquiry updated.',
        enquiry: {
          ...updated,
          follow_up_date: updated.follow_up_date ? String(updated.follow_up_date).slice(0, 10) : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id/whatsapp-status',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('staff', 'admin'),
  async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const input = updateWaStatusSchema.parse(req.body);
      const db = getDb();

      const result = await db.query<EnquiryRow>(
        `UPDATE public.enquiries
         SET wa_status = $1
         WHERE id = $2
         RETURNING id, wa_status, updated_at`,
        [input.waStatus, id]
      );

      if (!result.rows[0]) {
        throw new HttpError(404, 'Enquiry not found.');
      }

      res.json({ message: 'WhatsApp notification status updated.', enquiry: result.rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

// Admin only delete
router.delete(
  '/:id',
  verifyCsrfForMutations,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const db = getDb();
      const deleted = await db.query<{ id: string; name: string }>(
        `DELETE FROM public.enquiries WHERE id = $1 RETURNING id, name`,
        [id]
      );
      if (!deleted.rows[0]) {
        throw new HttpError(404, 'Enquiry not found.');
      }

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        action: 'enquiry.delete',
        entityType: 'enquiry',
        entityId: deleted.rows[0].id,
        metadata: { name: deleted.rows[0].name },
        ipAddress: req.ip || null,
      });

      res.json({ message: 'Enquiry deleted.', id: deleted.rows[0].id });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
