import { getDb } from './pool';

export interface AuditInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  const db = getDb();
  if (!db.isConfigured()) return;
  try {
    await db.query(
      `INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        input.actorUserId,
        input.action,
        input.entityType,
        input.entityId ?? null,
        JSON.stringify(input.metadata ?? {}),
        input.ipAddress ?? null,
      ]
    );
  } catch (error) {
    console.error('[audit] Failed to persist audit entry:', (error as Error).message);
  }
}
