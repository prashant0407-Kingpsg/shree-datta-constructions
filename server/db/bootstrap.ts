import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config';
import { getDb } from './pool';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REQUIRED_TABLES = [
  'public.users',
  'public.customers',
  'public.enquiries',
  'public.projects',
  'public.ai_conversations',
  'public.ai_messages',
  'public.audit_logs',
];

function loadSchemaSql(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'supabase', 'schema.sql'),
    path.resolve(__dirname, '..', '..', 'supabase', 'schema.sql'),
    path.resolve(__dirname, '..', 'supabase', 'schema.sql'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
  }
  return null;
}

/**
 * Ensures all required Supabase PostgreSQL tables, indexes, triggers, and
 * the follow_up_date column exist on startup using the idempotent schema.sql.
 * Safe with Supavisor Transaction Pooler (uses transaction-scoped advisory lock).
 */
export async function ensureDatabaseSchema(): Promise<boolean> {
  const db = getDb();
  if (!db.isConfigured()) return false;

  try {
    const schemaReady = await db.withTransaction(async (client) => {
      await client.query(`SELECT pg_advisory_xact_lock(781234562)`);

      const checkRes = await client.query<{
        missing_table: boolean;
        has_follow_up_date: boolean;
      }>(
        `SELECT
           (
             ${REQUIRED_TABLES.map((t) => `to_regclass('${t}') IS NULL`).join(' OR ')}
           ) AS missing_table,
           EXISTS (
             SELECT 1
             FROM information_schema.columns
             WHERE table_schema = 'public'
               AND table_name = 'enquiries'
               AND column_name = 'follow_up_date'
           ) AS has_follow_up_date`
      );

      const status = checkRes.rows[0];
      if (status && !status.missing_table && status.has_follow_up_date) {
        return true;
      }

      const schemaSql = loadSchemaSql();
      if (!schemaSql) {
        console.warn('[db] Missing tables detected, but supabase/schema.sql could not be located.');
        return false;
      }

      await client.query('SAVEPOINT schema_init');
      try {
        await client.query(schemaSql);
        await client.query('RELEASE SAVEPOINT schema_init');
      } catch (extErr) {
        await client.query('ROLLBACK TO SAVEPOINT schema_init');
        await client.query('RELEASE SAVEPOINT schema_init');
        // PostgreSQL 13+ (including Supabase) has gen_random_uuid() built in.
        // If the DB role lacks permission to run CREATE EXTENSION, retry without that line.
        const msg = (extErr as Error).message || '';
        if (/pgcrypto|permission denied to create extension/i.test(msg)) {
          const fallbackSql = schemaSql.replace(/create extension if not exists\s+"?pgcrypto"?\s*;/gi, '');
          await client.query(fallbackSql);
        } else {
          throw extErr;
        }
      }

      console.info('[db] Verified and initialized database schema from supabase/schema.sql.');
      return true;
    });

    return schemaReady;
  } catch (error) {
    console.error('[db] Could not auto-initialize database schema:', (error as Error).message);
    return false;
  }
}

/**
 * Synchronizes the primary admin account when ADMIN_EMAIL and ADMIN_PASSWORD
 * are explicitly supplied via server environment variables.
 * Never creates accounts with hardcoded or unreachable random passwords.
 */
export async function syncEnvAdminAccount(): Promise<void> {
  const db = getDb();
  if (!db.isConfigured()) return;
  if (!config.adminEmail || !config.adminPassword) return;

  try {
    const passwordHash = await bcrypt.hash(config.adminPassword, config.bcryptCost);
    await db.query(
      `INSERT INTO public.users (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'admin', true)
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'admin',
           is_active = true,
           updated_at = now()`,
      [config.adminFullName, config.adminEmail, passwordHash]
    );
    console.info(`[auth] Synced configured admin account (${config.adminEmail}).`);
  } catch (error) {
    console.error('[auth] Could not sync configured admin account:', (error as Error).message);
  }
}
