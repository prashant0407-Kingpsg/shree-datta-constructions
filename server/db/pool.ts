import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { config } from '../config';

export class DatabaseNotConfiguredError extends Error {
  public readonly statusCode = 503;

  constructor(
    message = 'Supabase PostgreSQL database is not configured. Set DATABASE_URL in server environment variables.'
  ) {
    super(message);
    this.name = 'DatabaseNotConfiguredError';
  }
}

export interface DbAdapter {
  isConfigured(): boolean;
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<QueryResult<T>>;
  withTransaction<T>(fn: (client: QueryableClient) => Promise<T>): Promise<T>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export interface QueryableClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<QueryResult<T>>;
}

let poolInstance: Pool | null = null;
let overrideAdapter: DbAdapter | null = null;

function shouldUseSsl(connectionString: string): boolean {
  if (connectionString.includes('localhost') || connectionString.includes('127.0.0.1')) {
    return false;
  }
  return (
    connectionString.includes('supabase.com') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('sslmode=require') ||
    config.isProduction
  );
}

function getPool(): Pool {
  if (!config.databaseUrl) {
    throw new DatabaseNotConfiguredError();
  }
  if (!poolInstance) {
    // Keep pool small for Render free tier + Supavisor transaction pooler (port 6543).
    // All queries use unnamed parameterized statements (no `name` field) for
    // Supavisor transaction-mode compatibility.
    poolInstance = new Pool({
      connectionString: config.databaseUrl,
      ssl: shouldUseSsl(config.databaseUrl) ? { rejectUnauthorized: false } : undefined,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

    poolInstance.on('error', (err) => {
      console.error('[db] Unexpected idle client error:', err.message);
    });
  }
  return poolInstance;
}

const pgAdapter: DbAdapter = {
  isConfigured(): boolean {
    return Boolean(config.databaseUrl);
  },
  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = []
  ): Promise<QueryResult<T>> {
    return getPool().query<T>(text, values);
  },
  async withTransaction<T>(fn: (client: QueryableClient) => Promise<T>): Promise<T> {
    const client: PoolClient = await getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('[db] Rollback error:', rollbackError);
      }
      throw error;
    } finally {
      client.release();
    }
  },
  async ping(): Promise<boolean> {
    if (!config.databaseUrl) return false;
    try {
      await getPool().query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  },
  async close(): Promise<void> {
    if (poolInstance) {
      await poolInstance.end();
      poolInstance = null;
    }
  },
};

export function getDb(): DbAdapter {
  return overrideAdapter || pgAdapter;
}

/**
 * Allows automated tests to inject an isolated in-memory test double
 * without modifying production database logic.
 */
export function setDbAdapterForTesting(adapter: DbAdapter | null): void {
  overrideAdapter = adapter;
}
