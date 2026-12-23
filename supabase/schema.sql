-- Shree Datta Constructions — Supabase PostgreSQL Schema
-- Run this once in the Supabase Dashboard -> SQL Editor.
-- Designed for use with Supavisor Transaction Pooler (port 6543) from Node.js/Express.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Helper trigger function for automatic updated_at timestamps
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Staff & Admin Users
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  role text not null check (role in ('admin', 'staff')) default 'staff',
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_role_active on public.users (role, is_active);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Customers Directory
-- ---------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  location text not null default 'Kolhapur',
  notes text not null default '',
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on public.customers (phone);
create index if not exists idx_customers_email on public.customers (lower(email));
create index if not exists idx_customers_created_at on public.customers (created_at desc);

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete set null,
  name text not null,
  phone text not null,
  email text,
  project_type text not null,
  message text not null,
  status text not null default 'New' check (status in ('New', 'Contacted', 'In Progress', 'Completed')),
  assigned_to uuid references public.users (id) on delete set null,
  wa_status text not null default 'pending' check (wa_status in ('pending', 'sent', 'failed')),
  source text not null default 'website' check (source in ('website', 'ai_assistant', 'manual')),
  staff_notes text not null default '',
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration for existing databases created before follow_up_date was added:
alter table public.enquiries add column if not exists follow_up_date date;

create index if not exists idx_enquiries_status on public.enquiries (status);
create index if not exists idx_enquiries_created_at on public.enquiries (created_at desc);
create index if not exists idx_enquiries_phone on public.enquiries (phone);
create index if not exists idx_enquiries_assigned_to on public.enquiries (assigned_to);
create index if not exists idx_enquiries_follow_up_date on public.enquiries (follow_up_date);

drop trigger if exists trg_enquiries_updated_at on public.enquiries;
create trigger trg_enquiries_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Projects (Active & Portfolio)
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete set null,
  title text not null,
  category text not null check (category in (
    'Residential',
    'Interior',
    'Exterior',
    '2D Planning',
    'Working Drawings',
    'AutoCAD Planning',
    'Commercial',
    'Other'
  )),
  location text not null default 'Kolhapur',
  scope text not null default 'Planning & Design',
  description text not null default '',
  image_url text,
  status text not null default 'Planning' check (status in (
    'Planning',
    'Design',
    'Working Drawings',
    'Execution',
    'Completed'
  )),
  assigned_engineer_id uuid references public.users (id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_category on public.projects (category);
create index if not exists idx_projects_status on public.projects (status);
create index if not exists idx_projects_published on public.projects (is_published);
create index if not exists idx_projects_created_at on public.projects (created_at desc);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. RUTUILOVEX AI Assistant Conversations & Messages (Groq)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  session_token text not null unique,
  preferred_language text not null default 'auto' check (preferred_language in ('auto', 'en', 'hi', 'mr')),
  visitor_name text,
  visitor_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_conversations_updated on public.ai_conversations (updated_at desc);

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  model text,
  prompt_tokens integer,
  completion_tokens integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_messages_conv_created on public.ai_messages (conversation_id, created_at asc);

-- ---------------------------------------------------------------------------
-- 6. Audit Logs
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs (actor_user_id);

-- ---------------------------------------------------------------------------
-- 7. Row-Level Security (RLS)
-- Enable RLS on all tables with no public anon policies so browser clients
-- cannot read or mutate records directly via Supabase's public anon key.
-- The Express backend connects server-side with DATABASE_URL.
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.customers enable row level security;
alter table public.enquiries enable row level security;
alter table public.projects enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.audit_logs enable row level security;
