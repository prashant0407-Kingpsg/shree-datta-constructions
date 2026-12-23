import type { QueryableClient } from '../db/pool';
import type { EnquiryRow, EnquirySource } from '../db/types';
import { normalizePhoneDigits } from '../utils/validation';

export interface CreateEnquiryInput {
  name: string;
  phone: string;
  email: string | null;
  projectType: string;
  message: string;
  source: EnquirySource;
  followUpDate?: string | null;
}

/**
 * Creates or links the matching customer record by normalized phone digits
 * and inserts the enquiry row within the caller's PostgreSQL transaction.
 */
export async function insertEnquiryWithCustomer(
  client: QueryableClient,
  input: CreateEnquiryInput
): Promise<EnquiryRow> {
  const normalizedDigits = normalizePhoneDigits(input.phone);

  const existingCustomer = await client.query<{ id: string }>(
    `SELECT id
     FROM public.customers
     WHERE regexp_replace(phone, '\\D', '', 'g') = $1
     ORDER BY created_at ASC
     LIMIT 1`,
    [normalizedDigits]
  );

  let customerId: string;
  if (existingCustomer.rows[0]) {
    customerId = existingCustomer.rows[0].id;
  } else {
    const createdCustomer = await client.query<{ id: string }>(
      `INSERT INTO public.customers (full_name, phone, email, location, notes)
       VALUES ($1, $2, $3, 'Kolhapur', $4)
       RETURNING id`,
      [
        input.name,
        input.phone,
        input.email,
        `Auto-created from ${input.source} enquiry`,
      ]
    );
    customerId = createdCustomer.rows[0].id;
  }

  const inserted = await client.query<EnquiryRow>(
    `INSERT INTO public.enquiries (
       customer_id, name, phone, email, project_type, message, status, wa_status, source, follow_up_date
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'New', 'pending', $7, $8)
     RETURNING id, customer_id, name, phone, email, project_type, message, status, assigned_to, wa_status, source, staff_notes, follow_up_date, created_at, updated_at`,
    [
      customerId,
      input.name,
      input.phone,
      input.email,
      input.projectType,
      input.message,
      input.source,
      input.followUpDate ?? null,
    ]
  );
  return inserted.rows[0];
}
