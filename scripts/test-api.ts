import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { QueryResult, QueryResultRow } from 'pg';
import { createApp } from '../server';
import { config, normalizeCookieDomain } from '../server/config';
import { ensureDatabaseSchema } from '../server/db/bootstrap';
import { setDbAdapterForTesting, type DbAdapter, type QueryableClient } from '../server/db/pool';
import { setGroqFetchForTesting } from '../server/services/groqService';

interface MemUser {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: 'admin' | 'staff';
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MemCustomer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  location: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface MemEnquiry {
  id: string;
  customer_id: string | null;
  name: string;
  phone: string;
  email: string | null;
  project_type: string;
  message: string;
  status: 'New' | 'Contacted' | 'In Progress' | 'Completed';
  assigned_to: string | null;
  wa_status: 'pending' | 'sent' | 'failed';
  source: 'website' | 'ai_assistant' | 'manual';
  staff_notes: string;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

interface MemProject {
  id: string;
  customer_id: string | null;
  title: string;
  category: string;
  location: string;
  scope: string;
  description: string;
  image_url: string | null;
  status: string;
  assigned_engineer_id: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

interface MemConversation {
  id: string;
  session_token: string;
  preferred_language: string;
  visitor_name: string | null;
  visitor_phone: string | null;
  created_at: string;
  updated_at: string;
}

interface MemMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  model: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  created_at: string;
}

function makeResult<T extends QueryResultRow>(rows: T[], rowCount?: number): QueryResult<T> {
  return {
    rows,
    rowCount: rowCount ?? rows.length,
    command: 'SELECT',
    oid: 0,
    fields: [],
  };
}

function createInMemoryDb(): DbAdapter {
  const users: MemUser[] = [];
  const customers: MemCustomer[] = [];
  const enquiries: MemEnquiry[] = [];
  const projects: MemProject[] = [];
  const conversations: MemConversation[] = [];
  const messages: MemMessage[] = [];
  const auditLogs: Array<Record<string, unknown>> = [];

  const now = () => new Date().toISOString();

  const toSafeUser = (u: MemUser) => ({
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    role: u.role,
    is_active: u.is_active,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
    updated_at: u.updated_at,
  });

  async function runQuery<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = []
  ): Promise<QueryResult<T>> {
    const sql = text.replace(/\s+/g, ' ').trim();

    if (sql === 'SELECT 1') return makeResult([{ '?column?': 1 }] as unknown as T[]);
    if (sql.includes('pg_advisory_xact_lock')) return makeResult([] as T[]);

    // Combined Admin stats query must be matched before individual table subqueries
    if (sql.includes('total_enquiries') && sql.includes('total_ai_messages')) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const dueToday = enquiries.filter((e) => e.follow_up_date === todayIso && e.status !== 'Completed').length;
      const overdue = enquiries.filter(
        (e) => e.follow_up_date !== null && e.follow_up_date < todayIso && e.status !== 'Completed'
      ).length;
      return makeResult([
        {
          total_enquiries: String(enquiries.length),
          follow_ups_due_today: String(dueToday),
          overdue_follow_ups: String(overdue),
          total_customers: String(customers.length),
          total_projects: String(projects.length),
          published_projects: String(projects.filter((p) => p.is_published).length),
          total_staff: String(users.length),
          active_staff: String(users.filter((u) => u.is_active).length),
          total_ai_conversations: String(conversations.length),
          total_ai_messages: String(messages.length),
        },
      ] as unknown as T[]);
    }

    // Audit insert
    if (sql.startsWith('INSERT INTO public.audit_logs')) {
      auditLogs.push({
        id: crypto.randomUUID(),
        actor_user_id: values[0],
        action: values[1],
        entity_type: values[2],
        entity_id: values[3],
        metadata: JSON.parse(String(values[4] || '{}')),
        ip_address: values[5],
        created_at: now(),
      });
      return makeResult([] as T[], 1);
    }

    if (sql.includes('FROM public.audit_logs a')) {
      return makeResult(
        auditLogs.map((log) => ({
          ...log,
          actor_email: users.find((u) => u.id === log.actor_user_id)?.email ?? null,
        })) as unknown as T[]
      );
    }
    if (sql.startsWith('SELECT COUNT(*)::text AS count FROM public.audit_logs')) {
      return makeResult([{ count: String(auditLogs.length) }] as unknown as T[]);
    }

    // Users
    if (sql.startsWith("SELECT COUNT(*)::text AS count FROM public.users WHERE role = 'admin'")) {
      const count = users.filter((u) => u.role === 'admin').length;
      return makeResult([{ count: String(count) }] as unknown as T[]);
    }
    if (sql.startsWith('INSERT INTO public.users')) {
      const email = String(values[1]).toLowerCase();
      if (users.some((u) => u.email === email)) {
        const err = Object.assign(new Error('duplicate key'), { code: '23505' });
        throw err;
      }
      const hasRoleParam = values.length === 5;
      const role = (hasRoleParam ? values[3] : 'admin') as 'admin' | 'staff';
      const isActive = hasRoleParam ? Boolean(values[4]) : true;
      const user: MemUser = {
        id: crypto.randomUUID(),
        full_name: String(values[0]),
        email,
        password_hash: String(values[2]),
        role,
        is_active: isActive,
        last_login_at: sql.includes('last_login_at') ? now() : null,
        created_at: now(),
        updated_at: now(),
      };
      users.push(user);
      const returnObj = sql.includes('RETURNING id, full_name, email, password_hash') ? user : toSafeUser(user);
      return makeResult([returnObj] as unknown as T[], 1);
    }
    if (sql.includes('FROM public.users WHERE email = $1')) {
      const user = users.find((u) => u.email === String(values[0]).toLowerCase());
      return makeResult((user ? [user] : []) as unknown as T[]);
    }
    if (sql.includes('FROM public.users WHERE id = $1')) {
      const user = users.find((u) => u.id === String(values[0]));
      return makeResult((user ? [toSafeUser(user)] : []) as unknown as T[]);
    }
    if (sql.startsWith('UPDATE public.users SET last_login_at = now()')) {
      const user = users.find((u) => u.id === String(values[0]));
      if (!user) return makeResult([] as T[], 0);
      user.last_login_at = now();
      user.updated_at = now();
      return makeResult([toSafeUser(user)] as unknown as T[], 1);
    }
    if (sql.startsWith('UPDATE public.users SET ')) {
      const id = String(values[values.length - 1]);
      const user = users.find((u) => u.id === id);
      if (!user) return makeResult([] as T[], 0);
      const setMatch = sql.match(/SET (.+) WHERE id =/);
      if (setMatch) {
        for (const assign of setMatch[1].split(',').map((s) => s.trim())) {
          const [col, param] = assign.split('=').map((s) => s.trim());
          const idx = Number.parseInt(param.slice(1), 10) - 1;
          if (col === 'full_name') user.full_name = String(values[idx]);
          if (col === 'role') user.role = values[idx] as 'admin' | 'staff';
          if (col === 'is_active') user.is_active = Boolean(values[idx]);
          if (col === 'password_hash') user.password_hash = String(values[idx]);
        }
      }
      user.updated_at = now();
      return makeResult([toSafeUser(user)] as unknown as T[], 1);
    }
    if (sql.startsWith('DELETE FROM public.users WHERE id = $1')) {
      const idx = users.findIndex((u) => u.id === String(values[0]));
      if (idx === -1) return makeResult([] as T[], 0);
      const [removed] = users.splice(idx, 1);
      return makeResult([{ id: removed.id, email: removed.email }] as unknown as T[], 1);
    }
    if (sql.includes('SELECT id, full_name, role FROM public.users WHERE is_active = true')) {
      return makeResult(
        users
          .filter((u) => u.is_active)
          .map(({ id, full_name, role }) => ({ id, full_name, role })) as unknown as T[]
      );
    }
    if (sql.includes('FROM public.users ORDER BY role ASC')) {
      return makeResult(users.map(toSafeUser) as unknown as T[]);
    }

    // Customers
    if (sql.includes("FROM public.customers WHERE regexp_replace(phone")) {
      const digits = String(values[0]);
      const found = customers.find((c) => c.phone.replace(/\D/g, '') === digits);
      return makeResult((found ? [{ id: found.id }] : []) as unknown as T[]);
    }
    if (sql.startsWith('INSERT INTO public.customers')) {
      const isAuto = values.length === 4;
      const customer: MemCustomer = {
        id: crypto.randomUUID(),
        full_name: String(values[0]),
        phone: String(values[1]),
        email: values[2] ? String(values[2]) : null,
        location: isAuto ? 'Kolhapur' : String(values[3]),
        notes: isAuto ? String(values[3]) : String(values[4]),
        created_by: isAuto ? null : String(values[5]),
        created_at: now(),
        updated_at: now(),
      };
      customers.push(customer);
      return makeResult([customer] as unknown as T[], 1);
    }
    if (sql.startsWith('SELECT COUNT(*)::text AS count FROM public.customers')) {
      return makeResult([{ count: String(customers.length) }] as unknown as T[]);
    }
    if (sql.includes('FROM public.customers c')) {
      return makeResult(
        customers.map((c) => ({
          ...c,
          enquiry_count: String(enquiries.filter((e) => e.customer_id === c.id).length),
          project_count: String(projects.filter((p) => p.customer_id === c.id).length),
        })) as unknown as T[]
      );
    }
    if (sql.includes('FROM public.customers WHERE id = $1')) {
      const customer = customers.find((c) => c.id === String(values[0]));
      return makeResult((customer ? [customer] : []) as unknown as T[]);
    }

    // Enquiries
    if (sql.startsWith('INSERT INTO public.enquiries')) {
      const enquiry: MemEnquiry = {
        id: crypto.randomUUID(),
        customer_id: values[0] ? String(values[0]) : null,
        name: String(values[1]),
        phone: String(values[2]),
        email: values[3] ? String(values[3]) : null,
        project_type: String(values[4]),
        message: String(values[5]),
        status: 'New',
        assigned_to: null,
        wa_status: 'pending',
        source: (values[6] as MemEnquiry['source']) || 'website',
        staff_notes: '',
        follow_up_date: values[7] ? String(values[7]).slice(0, 10) : null,
        created_at: now(),
        updated_at: now(),
      };
      enquiries.unshift(enquiry);
      return makeResult([enquiry] as unknown as T[], 1);
    }
    if (sql.includes('AS due_today') && sql.includes('AS overdue') && sql.includes('FROM public.enquiries')) {
      const todayIso = new Date().toISOString().slice(0, 10);
      return makeResult([
        {
          total: String(enquiries.length),
          new_count: String(enquiries.filter((e) => e.status === 'New').length),
          due_today: String(enquiries.filter((e) => e.follow_up_date === todayIso && e.status !== 'Completed').length),
          overdue: String(
            enquiries.filter((e) => e.follow_up_date !== null && e.follow_up_date < todayIso && e.status !== 'Completed')
              .length
          ),
          unassigned: String(enquiries.filter((e) => e.assigned_to === null && e.status !== 'Completed').length),
        },
      ] as unknown as T[]);
    }
    if (sql.includes('FROM public.enquiries WHERE customer_id = $1')) {
      return makeResult(
        enquiries.filter((e) => e.customer_id === String(values[0])) as unknown as T[]
      );
    }
    if (sql.startsWith('SELECT COUNT(*)::text AS count FROM public.enquiries e')) {
      return makeResult([{ count: String(enquiries.length) }] as unknown as T[]);
    }
    if (sql.includes('FROM public.enquiries e') && sql.includes('WHERE e.id = $1')) {
      const e = enquiries.find((item) => item.id === String(values[0]));
      return makeResult(
        (e ? [{ ...e, assigned_to_name: users.find((u) => u.id === e.assigned_to)?.full_name ?? null }] : []) as unknown as T[]
      );
    }
    if (sql.includes('FROM public.enquiries e')) {
      const todayIso = new Date().toISOString().slice(0, 10);
      let filtered = enquiries.slice();
      if (sql.includes('e.follow_up_date IS NOT NULL AND e.follow_up_date < CURRENT_DATE')) {
        filtered = filtered.filter(
          (e) => e.follow_up_date !== null && e.follow_up_date < todayIso && e.status !== 'Completed'
        );
      } else if (sql.includes('e.follow_up_date = CURRENT_DATE')) {
        filtered = filtered.filter((e) => e.follow_up_date === todayIso && e.status !== 'Completed');
      } else if (sql.includes('e.follow_up_date > CURRENT_DATE')) {
        filtered = filtered.filter(
          (e) => e.follow_up_date !== null && e.follow_up_date > todayIso && e.status !== 'Completed'
        );
      } else if (sql.includes('e.follow_up_date IS NOT NULL')) {
        filtered = filtered.filter((e) => e.follow_up_date !== null);
      }
      if (sql.includes('e.assigned_to IS NULL')) {
        filtered = filtered.filter((e) => e.assigned_to === null);
      }
      return makeResult(
        filtered.map((e) => ({
          ...e,
          assigned_to_name: users.find((u) => u.id === e.assigned_to)?.full_name ?? null,
        })) as unknown as T[]
      );
    }
    if (sql.startsWith('UPDATE public.enquiries SET wa_status = $1 WHERE id = $2')) {
      const e = enquiries.find((item) => item.id === String(values[1]));
      if (!e) return makeResult([] as T[], 0);
      e.wa_status = values[0] as MemEnquiry['wa_status'];
      e.updated_at = now();
      return makeResult([e] as unknown as T[], 1);
    }
    if (sql.startsWith('UPDATE public.enquiries SET ')) {
      const id = String(values[values.length - 1]);
      const e = enquiries.find((item) => item.id === id);
      if (!e) return makeResult([] as T[], 0);
      const setMatch = sql.match(/SET (.+) WHERE id =/);
      if (setMatch) {
        for (const assign of setMatch[1].split(',').map((s) => s.trim())) {
          const [col, param] = assign.split('=').map((s) => s.trim());
          const idx = Number.parseInt(param.slice(1), 10) - 1;
          if (col === 'status') e.status = values[idx] as MemEnquiry['status'];
          if (col === 'assigned_to') e.assigned_to = values[idx] ? String(values[idx]) : null;
          if (col === 'staff_notes') e.staff_notes = String(values[idx]);
          if (col === 'wa_status') e.wa_status = values[idx] as MemEnquiry['wa_status'];
          if (col === 'follow_up_date') e.follow_up_date = values[idx] ? String(values[idx]).slice(0, 10) : null;
        }
      }
      e.updated_at = now();
      return makeResult([e] as unknown as T[], 1);
    }
    if (sql.startsWith('DELETE FROM public.enquiries WHERE id = $1')) {
      const idx = enquiries.findIndex((item) => item.id === String(values[0]));
      if (idx === -1) return makeResult([] as T[], 0);
      const [removed] = enquiries.splice(idx, 1);
      return makeResult([{ id: removed.id, name: removed.name }] as unknown as T[], 1);
    }

    // Projects
    if (sql.startsWith('INSERT INTO public.projects')) {
      const project: MemProject = {
        id: crypto.randomUUID(),
        customer_id: values[0] ? String(values[0]) : null,
        title: String(values[1]),
        category: String(values[2]),
        location: String(values[3]),
        scope: String(values[4]),
        description: String(values[5]),
        image_url: values[6] ? String(values[6]) : null,
        status: String(values[7]),
        assigned_engineer_id: values[8] ? String(values[8]) : null,
        is_published: Boolean(values[9]),
        created_at: now(),
        updated_at: now(),
      };
      projects.unshift(project);
      return makeResult([project] as unknown as T[], 1);
    }
    if (sql.includes('FROM public.projects WHERE customer_id = $1')) {
      return makeResult(
        projects.filter((p) => p.customer_id === String(values[0])) as unknown as T[]
      );
    }
    if (sql.includes('FROM public.projects WHERE is_published = true')) {
      return makeResult(
        projects
          .filter((p) => p.is_published)
          .map(({ id, title, category, location, scope, description, image_url, status }) => ({
            id,
            title,
            category,
            location,
            scope,
            description,
            image_url,
            status,
          })) as unknown as T[]
      );
    }
    if (sql.startsWith('SELECT COUNT(*)::text AS count FROM public.projects')) {
      return makeResult([{ count: String(projects.length) }] as unknown as T[]);
    }
    if (sql.includes('FROM public.projects p')) {
      return makeResult(
        projects.map((p) => ({
          ...p,
          customer_name: customers.find((c) => c.id === p.customer_id)?.full_name ?? null,
          assigned_engineer_name:
            users.find((u) => u.id === p.assigned_engineer_id)?.full_name ?? null,
        })) as unknown as T[]
      );
    }

    // AI conversations & messages
    if (sql.startsWith('INSERT INTO public.ai_conversations')) {
      const token = String(values[0]);
      let conv = conversations.find((c) => c.session_token === token);
      if (!conv) {
        conv = {
          id: crypto.randomUUID(),
          session_token: token,
          preferred_language: String(values[1]),
          visitor_name: values[2] ? String(values[2]) : null,
          visitor_phone: values[3] ? String(values[3]) : null,
          created_at: now(),
          updated_at: now(),
        };
        conversations.push(conv);
      } else {
        conv.preferred_language = String(values[1]);
        conv.updated_at = now();
      }
      return makeResult([conv] as unknown as T[], 1);
    }
    if (sql.includes('FROM public.ai_conversations WHERE session_token = $1')) {
      const conv = conversations.find((c) => c.session_token === String(values[0]));
      return makeResult((conv ? [conv] : []) as unknown as T[]);
    }
    if (sql.startsWith('DELETE FROM public.ai_conversations WHERE session_token = $1')) {
      const idx = conversations.findIndex((c) => c.session_token === String(values[0]));
      if (idx === -1) return makeResult([] as T[], 0);
      const [removed] = conversations.splice(idx, 1);
      return makeResult([{ id: removed.id }] as unknown as T[], 1);
    }
    if (sql.startsWith('INSERT INTO public.ai_messages')) {
      const role = sql.includes("'assistant'") ? 'assistant' : 'user';
      const msg: MemMessage = {
        id: crypto.randomUUID(),
        conversation_id: String(values[0]),
        role,
        content: String(values[1]),
        model: values[2] ? String(values[2]) : null,
        prompt_tokens: typeof values[3] === 'number' ? values[3] : null,
        completion_tokens: typeof values[4] === 'number' ? values[4] : null,
        created_at: now(),
      };
      messages.push(msg);
      return makeResult([msg] as unknown as T[], 1);
    }
    if (sql.includes('FROM public.ai_messages WHERE conversation_id = $1')) {
      const convMessages = messages.filter((m) => m.conversation_id === String(values[0]));
      return makeResult(convMessages as unknown as T[]);
    }

    // Admin stats queries
    if (sql.includes('SELECT status, COUNT(*)::text AS count FROM public.enquiries GROUP BY status')) {
      const map = new Map<string, number>();
      for (const e of enquiries) map.set(e.status, (map.get(e.status) || 0) + 1);
      return makeResult(
        Array.from(map.entries()).map(([status, count]) => ({ status, count: String(count) })) as unknown as T[]
      );
    }
    if (sql.includes('SELECT status, COUNT(*)::text AS count FROM public.projects GROUP BY status')) {
      const map = new Map<string, number>();
      for (const p of projects) map.set(p.status, (map.get(p.status) || 0) + 1);
      return makeResult(
        Array.from(map.entries()).map(([status, count]) => ({ status, count: String(count) })) as unknown as T[]
      );
    }
    if (sql.includes('total_enquiries') && sql.includes('total_ai_messages')) {
      const todayIso = new Date().toISOString().slice(0, 10);
      return makeResult([
        {
          total_enquiries: String(enquiries.length),
          follow_ups_due_today: String(enquiries.filter((e) => e.follow_up_date === todayIso && e.status !== 'Completed').length),
          overdue_follow_ups: String(
            enquiries.filter((e) => e.follow_up_date !== null && e.follow_up_date < todayIso && e.status !== 'Completed')
              .length
          ),
          total_customers: String(customers.length),
          total_projects: String(projects.length),
          published_projects: String(projects.filter((p) => p.is_published).length),
          total_staff: String(users.length),
          active_staff: String(users.filter((u) => u.is_active).length),
          total_ai_conversations: String(conversations.length),
          total_ai_messages: String(messages.length),
        },
      ] as unknown as T[]);
    }
    if (sql.includes('FROM public.enquiries ORDER BY created_at DESC LIMIT 5')) {
      return makeResult(enquiries.slice(0, 5) as unknown as T[]);
    }

    throw new Error(`Unhandled mock SQL query: ${sql}`);
  }

  const client: QueryableClient = { query: runQuery };

  return {
    isConfigured: () => true,
    query: runQuery,
    async withTransaction<T>(fn: (c: QueryableClient) => Promise<T>): Promise<T> {
      return fn(client);
    },
    ping: async () => true,
    close: async () => {},
  };
}

function extractCookie(setCookieHeader: string[] | undefined): string {
  assert.ok(setCookieHeader && setCookieHeader.length > 0, 'Expected Set-Cookie header');
  const cookieLine = setCookieHeader[0];
  assert.match(cookieLine, /HttpOnly/i, 'Cookie must be HttpOnly');
  assert.match(cookieLine, /Secure/i, 'Cookie must be Secure');
  assert.match(cookieLine, /SameSite=None/i, 'Cookie must be SameSite=None');
  assert.match(cookieLine, /Partitioned/i, 'Cookie must be Partitioned');
  return cookieLine.split(';')[0];
}

async function runTests() {
  const originalGroqKey = config.groqApiKey;
  const originalAdminEmail = config.adminEmail;
  const originalAdminPass = config.adminPassword;

  // Test fail-closed behavior before attaching test doubles.
  config.adminEmail = '';
  config.adminPassword = '';
  config.groqApiKey = '';

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const req = async (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {}
  ) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, headers: res.headers, json, text };
  };

  try {
    // 1. Health & API catalog
    const health1 = await req('GET', '/api/health');
    assert.equal(health1.status, 200);
    assert.equal((health1.json as { services: { aiAssistant: { provider: string } } }).services.aiAssistant.provider, 'groq');
    assert.equal((health1.json as { services: { database: { configured: boolean } } }).services.database.configured, false);

    // 1b. Same-origin custom-domain Origin headers must pass on /api and assets; untrusted cross-origin /api must stay 403
    const sameOriginHealth = await req('GET', '/api/health', undefined, {
      Origin: 'https://shree-datta0704.ai.studio',
      'X-Forwarded-Host': 'shree-datta0704.ai.studio',
    });
    assert.equal(sameOriginHealth.status, 200);

    const sameOriginAsset = await fetch(`${baseUrl}/assets/aistudio/hero-bg_87be00ca.jpeg`, {
      headers: { Origin: 'https://shree-datta0704.ai.studio' },
    });
    assert.equal(sameOriginAsset.status, 200);

    const crossOriginBlocked = await req('GET', '/api/health', undefined, {
      Origin: 'https://evil.example.com',
      'X-Forwarded-Host': 'shree-datta0704.ai.studio',
    });
    assert.equal(crossOriginBlocked.status, 403);

    // 2. React SPA root HTML + preserved legacy /site archive WITHOUT hardcoded password
    const fs = await import('node:fs');
    const pathMod = await import('node:path');
    const rootIndexPath = pathMod.resolve(process.cwd(), 'index.html');
    assert.ok(fs.existsSync(rootIndexPath), 'Expected root React SPA index.html');
    const rootIndexHtml = fs.readFileSync(rootIndexPath, 'utf8');
    assert.match(rootIndexHtml, /<div id="root"><\/div>/);
    assert.match(rootIndexHtml, /Shree Datta Constructions/);
    assert.match(rootIndexHtml, /og:title/);
    assert.doesNotMatch(rootIndexHtml, /Rhutika0704/);

    const legacySitePage = await req('GET', '/site/index.html');
    assert.equal(legacySitePage.status, 200);
    assert.match(legacySitePage.text, /Shree Datta Constructions/);
    assert.match(legacySitePage.text, /RUTUILOVEX AI/);
    assert.match(legacySitePage.text, /\/site\/app\.js/);
    assert.match(legacySitePage.text, /id="loginFullName"/);
    assert.match(legacySitePage.text, /placeholder="Enter your full name"/);
    assert.match(legacySitePage.text, /https:\/\/www\.instagram\.com\/shree_dattaconstructions\//);
    assert.match(legacySitePage.text, /rel="noopener noreferrer"/);
    assert.doesNotMatch(legacySitePage.text, /Rhutika0704/);

    const appJsRes = await req('GET', '/site/app.js');
    assert.equal(appJsRes.status, 200);
    assert.doesNotMatch(appJsRes.text, /Rhutika0704/);
    assert.doesNotMatch(appJsRes.text, /assets\/images\/.+\.jpg/);

    assert.match(legacySitePage.text, /\/assets\/aistudio\/hero-bg_87be00ca\.jpeg/);
    const photoPaths = [
      '/assets/aistudio/hero-bg_87be00ca.jpeg',
      '/assets/aistudio/residential-family-home_f1d9f9bd.jpg',
      '/assets/aistudio/interior-living-room_55a93aa5.jpg',
      '/assets/aistudio/exterior-villa-elevation_add176fc.jpg',
      '/assets/aistudio/floor-plan-drafting_0e1f238b.jpg',
      '/assets/aistudio/interior-lounge-design_5cc723a3.jpg',
      '/assets/aistudio/working-drawing-blueprint_b5b360da.jpg',
    ];
    for (const imgPath of photoPaths) {
      if (imgPath !== '/assets/aistudio/hero-bg_87be00ca.jpeg') {
        assert.ok(appJsRes.text.includes(imgPath), `Missing photo reference in app.js: ${imgPath}`);
      }
      const imgRes = await fetch(`${baseUrl}${imgPath}`);
      assert.equal(imgRes.status, 200, `Photo failed to load: ${imgPath}`);
      assert.match(imgRes.headers.get('content-type') || '', /^image\//i, `Expected image content-type for ${imgPath}`);
    }

    const enhancementsCssRes = await req('GET', '/site/enhancements.css');
    assert.equal(enhancementsCssRes.status, 200);

    // 3. AI Assistant fails closed when GROQ_API_KEY is unset
    const aiNoKey = await req('POST', '/api/ai/chat', { message: 'Namaskar', language: 'mr' });
    assert.equal(aiNoKey.status, 503);

    // 4. Attach in-memory DB double + mocked Groq fetch
    setDbAdapterForTesting(createInMemoryDb());
    config.groqApiKey = 'test_groq_key_placeholder';
    let capturedGroqModel = '';
    let capturedGroqSystem = '';
    setGroqFetchForTesting(async (_url, init) => {
      const payload = JSON.parse(String(init?.body || '{}')) as {
        model: string;
        messages: Array<{ role: string; content: string }>;
      };
      capturedGroqModel = payload.model;
      capturedGroqSystem = payload.messages[0]?.content || '';
      return new Response(
        JSON.stringify({
          model: 'openai/gpt-oss-120b',
          choices: [{ message: { content: 'नमस्कार! श्री दत्ता कन्स्ट्रक्शन्समध्ये आपले स्वागत आहे.' } }],
          usage: { prompt_tokens: 120, completion_tokens: 45 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    // 5. Groq RUTUILOVEX AI chat (Marathi) + history retrieval
    const aiRes = await req('POST', '/api/ai/chat', {
      message: 'मला 2BHK प्लॅनिंग करायचे आहे.',
      language: 'mr',
    });
    assert.equal(aiRes.status, 200);
    assert.equal(capturedGroqModel, 'openai/gpt-oss-120b');
    assert.match(capturedGroqSystem, /Marathi/i);
    assert.equal((aiRes.json as { provider: string }).provider, 'groq');
    assert.equal((aiRes.json as { persisted: boolean }).persisted, true);
    const sessionToken = (aiRes.json as { sessionToken: string }).sessionToken;

    // 5b. Upstream failures: safe client message, diagnostic log, no key in either
    const failureCases = [
      { upstream: 401, expected: 502 },
      { upstream: 404, expected: 502 },
      { upstream: 429, expected: 429 },
      { upstream: 500, expected: 502 },
    ];
    const logged: string[] = [];
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      logged.push(JSON.stringify(args));
    };
    try {
      for (const { upstream, expected } of failureCases) {
        setGroqFetchForTesting(async () =>
          new Response(
            JSON.stringify({ error: { code: `code_${upstream}`, message: 'bad key gsk_abc123 test_groq_key_placeholder' } }),
            { status: upstream }
          )
        );
        const failed = await req('POST', '/api/ai/chat', { message: 'Hello', language: 'en' });
        assert.equal(failed.status, expected);
        assert.doesNotMatch(failed.text, /gsk_|test_groq_key_placeholder/);
        assert.ok(logged.at(-1)?.includes(`code_${upstream}`), 'Upstream code must be logged');
        assert.ok(logged.at(-1)?.includes(`"status":${upstream}`), 'Upstream status must be logged');
      }
    } finally {
      console.error = originalConsoleError;
    }
    assert.doesNotMatch(logged.join(''), /gsk_abc123|test_groq_key_placeholder/);

    const historyRes = await req('GET', `/api/ai/conversations/${sessionToken}`);
    assert.equal(historyRes.status, 200);
    assert.equal((historyRes.json as { messages: unknown[] }).messages.length, 2);

    // 6. CSRF check rejects mutation without Origin or X-Requested-With
    const csrfBlocked = await req('POST', '/api/auth/bootstrap-admin', {
      fullName: 'Er. Rhutika',
      email: 'admin@shreedatta.test',
      password: 'StrongPassword123',
    });
    assert.equal(csrfBlocked.status, 403);

    // 7. First-run admin bootstrap succeeds once & sets hardened HttpOnly cookie
    const bootstrapRes = await req(
      'POST',
      '/api/auth/bootstrap-admin',
      {
        fullName: 'Er. Rhutika Rhatankar',
        email: 'admin@shreedatta.test',
        password: 'StrongPassword123',
      },
      { 'X-Requested-With': 'fetch' }
    );
    assert.equal(bootstrapRes.status, 201);
    const adminCookie = extractCookie(bootstrapRes.headers.getSetCookie());

    // 8. Second bootstrap attempt is permanently locked
    const bootstrapLocked = await req(
      'POST',
      '/api/auth/bootstrap-admin',
      {
        fullName: 'Attacker',
        email: 'attacker@example.com',
        password: 'StrongPassword123',
      },
      { 'X-Requested-With': 'fetch' }
    );
    assert.equal(bootstrapLocked.status, 403);

    // 9. Protected routes deny unauthenticated callers
    const unauthEnquiries = await req('GET', '/api/enquiries');
    assert.equal(unauthEnquiries.status, 401);

    // 10. Public enquiry submission creates enquiry + customer + WhatsApp summary
    const enqRes = await req('POST', '/api/enquiries', {
      name: 'Sachin Kulkarni',
      phone: '9876543210',
      email: 'sachin@example.com',
      projectType: '2D Planning',
      message: 'Need a 2BHK residential floor plan in Mangalwar Peth.',
    });
    assert.equal(enqRes.status, 201);
    const enquiryId = (enqRes.json as { enquiry: { id: string } }).enquiry.id;
    assert.match(
      (enqRes.json as { whatsapp: { message: string } }).whatsapp.message,
      /SHREE DATTA CONSTRUCTIONS/
    );

    // 11. Admin creates a Staff account & verifies RBAC boundaries
    const createStaffRes = await req(
      'POST',
      '/api/admin/staff',
      {
        fullName: 'Site Staff',
        email: 'staff@shreedatta.test',
        password: 'StaffPassword123',
        role: 'staff',
      },
      { Cookie: adminCookie, 'X-Requested-With': 'fetch' }
    );
    assert.equal(createStaffRes.status, 201);
    assert.equal((createStaffRes.json as { user: { password_hash?: string } }).user.password_hash, undefined);

    const staffLogin = await req(
      'POST',
      '/api/auth/login',
      { email: 'staff@shreedatta.test', password: 'StaffPassword123' },
      { 'X-Requested-With': 'fetch' }
    );
    assert.equal(staffLogin.status, 200);
    const staffCookie = extractCookie(staffLogin.headers.getSetCookie());

    // Staff CAN list & update enquiries and create projects
    const staffList = await req('GET', '/api/enquiries', undefined, { Cookie: staffCookie });
    assert.equal(staffList.status, 200);
    assert.equal((staffList.json as { data: unknown[] }).data.length, 1);

    const staffPatch = await req(
      'PATCH',
      `/api/enquiries/${enquiryId}`,
      { status: 'Contacted', staffNotes: 'Called client.' },
      { Cookie: staffCookie, 'X-Requested-With': 'fetch' }
    );
    assert.equal(staffPatch.status, 200);

    const staffProject = await req(
      'POST',
      '/api/projects',
      {
        title: 'Kulkarni Residence',
        category: 'Residential',
        location: 'Kolhapur',
        status: 'Planning',
        isPublished: true,
      },
      { Cookie: staffCookie, 'X-Requested-With': 'fetch' }
    );
    assert.equal(staffProject.status, 201);

    // Staff CANNOT access Admin routes or delete enquiries
    const staffStatsDenied = await req('GET', '/api/admin/stats', undefined, { Cookie: staffCookie });
    assert.equal(staffStatsDenied.status, 403);

    const staffDeleteDenied = await req('DELETE', `/api/enquiries/${enquiryId}`, undefined, {
      Cookie: staffCookie,
      'X-Requested-With': 'fetch',
    });
    assert.equal(staffDeleteDenied.status, 403);

    // 12. Admin stats & delete succeed
    const adminStats = await req('GET', '/api/admin/stats', undefined, { Cookie: adminCookie });
    assert.equal(adminStats.status, 200);
    assert.equal((adminStats.json as { totals: { enquiries: number } }).totals.enquiries, 1);
    assert.equal((adminStats.json as { totals: { projects: number } }).totals.projects, 1);
    assert.equal((adminStats.json as { totals: { users: number } }).totals.users, 2);

    const adminDelete = await req('DELETE', `/api/enquiries/${enquiryId}`, undefined, {
      Cookie: adminCookie,
      'X-Requested-With': 'fetch',
    });
    assert.equal(adminDelete.status, 200);

    // 13. Public portfolio endpoint only returns published projects (no customer PII)
    const publicProjects = await req('GET', '/api/projects/public');
    assert.equal(publicProjects.status, 200);
    assert.equal((publicProjects.json as { data: Array<{ customer_id?: string }> }).data.length, 1);
    assert.equal((publicProjects.json as { data: Array<{ customer_id?: string }> }).data[0].customer_id, undefined);

    // 14. AI automatic lead capture strips [LEAD_CAPTURE] marker and persists enquiry
    setGroqFetchForTesting(async () => {
      return new Response(
        JSON.stringify({
          model: 'openai/gpt-oss-120b',
          choices: [
            {
              message: {
                content:
                  'Thank you! I have noted your request.\n[LEAD_CAPTURE]{"name":"Rohan Patil","phone":"9822334455","projectType":"3D Elevation / Exterior Design","message":"Need 3D elevation for G+1 bungalow in Kolhapur."}[/LEAD_CAPTURE]',
              },
            },
          ],
          usage: { prompt_tokens: 90, completion_tokens: 55 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    const aiLeadRes = await req('POST', '/api/ai/chat', {
      message: 'My name is Rohan Patil, 9822334455, need 3D elevation for G+1 bungalow in Kolhapur.',
      language: 'en',
      sessionToken,
    });
    assert.equal(aiLeadRes.status, 200);
    assert.doesNotMatch((aiLeadRes.json as { reply: string }).reply, /LEAD_CAPTURE/);
    assert.equal(
      (aiLeadRes.json as { capturedEnquiry: { source: string; name: string } | null }).capturedEnquiry?.source,
      'ai_assistant'
    );
    assert.equal(
      (aiLeadRes.json as { capturedEnquiry: { source: string; name: string } | null }).capturedEnquiry?.name,
      'Rohan Patil'
    );

    // 15. Explicit 1-tap AI capture-lead endpoint + formula injection input test
    const manualAiLead = await req('POST', '/api/ai/capture-lead', {
      name: '=cmd|"/C calc"!A0',
      phone: '9811223344',
      projectType: '2D Planning',
      message: 'Testing CSV formula neutralization on export.',
      sessionToken,
    });
    assert.equal(manualAiLead.status, 201);
    const csvTestEnquiryId = (manualAiLead.json as { enquiry: { id: string; source: string } }).enquiry.id;
    assert.equal((manualAiLead.json as { enquiry: { source: string } }).enquiry.source, 'ai_assistant');

    // 16. Staff options expose no email or password_hash
    const staffOptionsRes = await req('GET', '/api/enquiries/staff-options', undefined, { Cookie: staffCookie });
    assert.equal(staffOptionsRes.status, 200);
    const staffOpts = (staffOptionsRes.json as { data: Array<{ id: string; email?: string; password_hash?: string }> }).data;
    assert.ok(staffOpts.length >= 2);
    assert.equal(staffOpts[0].email, undefined);
    assert.equal(staffOpts[0].password_hash, undefined);
    const assigneeId = staffOpts[0].id;

    // 17. Assign staff & set follow-up date (today) + verify summary counters
    const todayIso = new Date().toISOString().slice(0, 10);
    const assignPatch = await req(
      'PATCH',
      `/api/enquiries/${csvTestEnquiryId}`,
      { assignedTo: assigneeId, followUpDate: todayIso },
      { Cookie: staffCookie, 'X-Requested-With': 'fetch' }
    );
    assert.equal(assignPatch.status, 200);
    assert.equal((assignPatch.json as { enquiry: { assigned_to: string; follow_up_date: string } }).enquiry.assigned_to, assigneeId);
    assert.equal((assignPatch.json as { enquiry: { follow_up_date: string } }).enquiry.follow_up_date, todayIso);

    const summaryRes = await req('GET', '/api/enquiries/summary', undefined, { Cookie: staffCookie });
    assert.equal(summaryRes.status, 200);
    assert.equal((summaryRes.json as { followUpsDueToday: number }).followUpsDueToday, 1);

    const adminStatsAfter = await req('GET', '/api/admin/stats', undefined, { Cookie: adminCookie });
    assert.equal(adminStatsAfter.status, 200);
    assert.equal((adminStatsAfter.json as { totals: { followUpsDueToday: number } }).totals.followUpsDueToday, 1);

    // 18. CSV export returns formula-safe RFC-4180 CSV with UTF-8 BOM
    const csvRes = await req('GET', '/api/enquiries/export.csv', undefined, { Cookie: staffCookie });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type') || '', /text\/csv/i);
    assert.match(csvRes.text, /"'=cmd\|/);
    assert.match(csvRes.text, new RegExp(todayIso));
    assert.match(csvRes.text, /Rohan Patil/);

    // 19. Clear AI conversation works
    const clearAi = await req('DELETE', `/api/ai/conversations/${sessionToken}`);
    assert.equal(clearAi.status, 200);

    // 20. Cross-origin untrusted Origin header blocked by CORS
    const badCors = await req('GET', '/api/health', undefined, { Origin: 'https://evil.example' });
    assert.equal(badCors.status, 403);

    // 21. Missing PostgreSQL table (42P01) returns clean 503 instead of unhandled 500
    setDbAdapterForTesting({
      isConfigured: () => true,
      async query() {
        throw Object.assign(new Error('relation "public.projects" does not exist'), { code: '42P01' });
      },
      async withTransaction() {
        throw Object.assign(new Error('relation "public.projects" does not exist'), { code: '42P01' });
      },
      ping: async () => true,
      close: async () => {},
    });
    const missingTblRes = await req('GET', '/api/projects/public');
    assert.equal(missingTblRes.status, 503);
    assert.match((missingTblRes.json as { error: string }).error, /schema/i);

    // 22. ensureDatabaseSchema() executes supabase/schema.sql when tables are missing
    const executedSql: string[] = [];
    setDbAdapterForTesting({
      isConfigured: () => true,
      async query<T extends QueryResultRow = QueryResultRow>(text: string) {
        executedSql.push(text);
        return makeResult([] as T[]);
      },
      async withTransaction(fn) {
        return fn({
          async query<T extends QueryResultRow = QueryResultRow>(text: string) {
            executedSql.push(text);
            if (text.includes('AS missing_table')) {
              return makeResult([{ missing_table: true, has_follow_up_date: false }] as unknown as T[]);
            }
            return makeResult([] as T[]);
          },
        });
      },
      ping: async () => true,
      close: async () => {},
    });
    const initialized = await ensureDatabaseSchema();
    assert.equal(initialized, true);
    assert.ok(executedSql.some((s) => s.includes('create table if not exists public.projects')));
    assert.ok(executedSql.some((s) => s.includes('create table if not exists public.users')));

    // 23. COOKIE_DOMAIN normalization prevents "TypeError: option domain is invalid"
    assert.equal(normalizeCookieDomain('https://shreedatta.com/'), 'shreedatta.com');
    assert.equal(normalizeCookieDomain('".shreedatta.com"'), '.shreedatta.com');
    assert.equal(normalizeCookieDomain('https://bad domain/path'), undefined);
    assert.equal(normalizeCookieDomain('localhost:3000'), undefined);
    assert.equal(normalizeCookieDomain(''), undefined);

    const prevDomain = config.cookieDomain;
    try {
      config.cookieDomain = 'https://invalid domain/' as unknown as undefined;
      const logoutRes = await req('POST', '/api/auth/logout', {}, { 'X-Requested-With': 'fetch' });
      assert.equal(logoutRes.status, 200);
    } finally {
      config.cookieDomain = prevDomain;
    }

    console.log('ALL 23 BACKEND VERIFICATION CHECKS PASSED');
  } finally {
    setDbAdapterForTesting(null);
    setGroqFetchForTesting(null);
    config.groqApiKey = originalGroqKey;
    config.adminEmail = originalAdminEmail;
    config.adminPassword = originalAdminPass;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((error) => {
  console.error('TEST FAILED:', error);
  process.exit(1);
});
