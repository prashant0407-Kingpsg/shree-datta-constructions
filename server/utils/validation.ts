import { z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid UUID format.');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,18}$/, 'Please enter a valid phone number.');

export const optionalEmailSchema = z
  .union([z.string().trim().email('Please enter a valid email address.'), z.literal('')])
  .optional()
  .transform((value) => (value ? value.toLowerCase() : null));

export const safeImageUrlSchema = z
  .union([
    z
      .string()
      .trim()
      .max(1000)
      .refine(
        (val) => {
          if (val.startsWith('/') && !val.startsWith('//')) return true;
          try {
            const parsed = new URL(val);
            return parsed.protocol === 'https:' || parsed.protocol === 'http:';
          } catch {
            return false;
          }
        },
        { message: 'Image URL must use http://, https://, or a safe relative path.' }
      ),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => (val ? val : null));

export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

export const enquiryStatusSchema = z.enum(['New', 'Contacted', 'In Progress', 'Completed']);

export const waStatusSchema = z.enum(['pending', 'sent', 'failed']);

export const projectCategorySchema = z.enum([
  'Residential',
  'Interior',
  'Exterior',
  '2D Planning',
  'Working Drawings',
  'AutoCAD Planning',
  'Commercial',
  'Other',
]);

export const projectStatusSchema = z.enum([
  'Planning',
  'Design',
  'Working Drawings',
  'Execution',
  'Completed',
]);

export const userRoleSchema = z.enum(['admin', 'staff']);

export const preferredLanguageSchema = z.enum(['auto', 'en', 'hi', 'mr']);

export function parsePagination(query: Record<string, unknown>): {
  page: number;
  limit: number;
  offset: number;
} {
  const rawPage = Number.parseInt(String(query.page ?? '1'), 10);
  const rawLimit = Number.parseInt(String(query.limit ?? '25'), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 25;
  return { page, limit, offset: (page - 1) * limit };
}

export const followUpDateSchema = z
  .union([
    z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Follow-up date must be in YYYY-MM-DD format.'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((value) => (value ? value : null));

export const followUpFilterSchema = z.enum(['all', 'overdue', 'today', 'upcoming', 'scheduled']);

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Escapes a value as an RFC-4180 CSV cell and neutralizes spreadsheet formula
 * injection (=, +, -, @, tab, CR) so exported enquiry sheets open safely in Excel/Sheets.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

