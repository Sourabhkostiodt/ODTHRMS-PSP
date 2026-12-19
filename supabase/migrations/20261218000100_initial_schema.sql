-- Persistent HRMS schema for Supabase Postgres.
-- Apply with Supabase CLI or the SQL Editor. Never put service keys in this file.

create extension if not exists pgcrypto;

create type public.hrms_data_scope as enum (
  'own', 'reporting', 'team', 'department', 'location', 'entity', 'organization'
);

create table public.companies (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  legal_name text not null,
  short_name text not null,
  portal_title text not null default '',
  email_domain text,
  hq_location text,
  gst_number text,
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly','quarterly','yearly')),
  status text not null default 'trial' check (status in ('trial','active','suspended','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_code text not null,
  email text not null,
  phone text,
  first_name text not null,
  last_name text not null,
  department text,
  designation text,
  manager_id text references public.employees(id) on delete set null,
  location text,
  employment_status text not null default 'active',
  date_of_joining date,
  date_of_birth date,
  compensation jsonb not null default '{}'::jsonb,
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, employee_code),
  unique (company_id, email)
);

-- Supabase Auth is the identity source; profile rows are never public.
create table public.user_accounts (
  id text primary key,
  company_id text references public.companies(id) on delete set null,
  employee_id text references public.employees(id) on delete set null,
  email text not null,
  full_name text not null,
  phone text,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, email)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  account_id text unique references public.user_accounts(id) on delete set null,
  company_id text references public.companies(id) on delete set null,
  employee_id text references public.employees(id) on delete set null,
  display_name text not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id text primary key,
  company_id text references public.companies(id) on delete cascade,
  name text not null,
  description text not null default '',
  category text not null default 'system' check (category in ('system','custom')),
  rank integer not null default 0,
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index roles_scope_name_idx on public.roles(coalesce(company_id, '*'), name);

create table public.modules (
  id text primary key,
  label text not null,
  description text not null default '',
  route text not null default '',
  module_group text not null default ''
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  module_id text not null references public.modules(id) on delete cascade,
  action text not null check (action in ('view','create','edit','delete','approve','reject','export','import','configure')),
  data_scope public.hrms_data_scope not null default 'own',
  unique (module_id, action, data_scope)
);

create table public.role_permissions (
  role_id text not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  allowed boolean not null default false,
  primary key (role_id, permission_id)
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  account_id text not null references public.user_accounts(id) on delete cascade,
  company_id text references public.companies(id) on delete cascade,
  role_id text not null references public.roles(id) on delete cascade,
  assigned_by text references public.user_accounts(id) on delete set null,
  assigned_at timestamptz not null default now()
);

create unique index user_roles_assignment_idx on public.user_roles(account_id, role_id, coalesce(company_id, '*'));

create table public.leave_types (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  name text not null,
  annual_allowance numeric(6,2) not null default 0,
  requires_approval boolean not null default true,
  is_paid boolean not null default true,
  active boolean not null default true,
  unique (company_id, name)
);

create table public.leave_balances (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  leave_type_id text not null references public.leave_types(id) on delete cascade,
  year integer not null,
  entitled numeric(6,2) not null default 0,
  used numeric(6,2) not null default 0,
  pending numeric(6,2) not null default 0,
  unique(employee_id, leave_type_id, year)
);

create table public.leave_requests (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  leave_type_id text not null references public.leave_types(id),
  from_date date not null,
  to_date date not null,
  days numeric(6,2) not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reason text not null default '',
  reviewer_id uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  check (to_date >= from_date)
);

create table public.holidays (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  holiday_date date not null,
  name text not null,
  holiday_type text not null default 'public',
  location text,
  created_at timestamptz not null default now(),
  unique(company_id, holiday_date, name)
);

create table public.attendance_records (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  work_date date not null,
  check_in timestamptz,
  check_out timestamptz,
  status text not null default 'present',
  source text not null default 'manual',
  note text not null default '',
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(employee_id, work_date)
);

create table public.attendance_requests (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  work_date date not null,
  request_type text not null,
  requested_check_in timestamptz,
  requested_check_out timestamptz,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.attendance_clock_sessions (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  clocked_in_at timestamptz not null,
  clocked_out_at timestamptz,
  payload jsonb not null default '{}'::jsonb
);

create table public.payroll_runs (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  status text not null default 'draft' check (status in ('draft','processing','approved','paid','cancelled')),
  currency text not null default 'INR',
  created_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(company_id, period_start, period_end)
);

create table public.payslips (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  payroll_run_id text references public.payroll_runs(id) on delete set null,
  employee_id text not null references public.employees(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  currency text not null default 'INR',
  gross_pay numeric(14,2) not null default 0,
  deductions numeric(14,2) not null default 0,
  net_pay numeric(14,2) not null default 0,
  line_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.documents (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text references public.employees(id) on delete cascade,
  document_type text not null,
  title text not null,
  storage_path text,
  mime_type text,
  review_status text not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  employee_id text references public.employees(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null default '',
  href text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.notification_reads (
  notification_id text not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(notification_id, user_id)
);

create table public.board_notes (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  title text not null,
  body text not null default '',
  note_type text not null default 'general',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.praise_posts (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  recipient_employee_id text references public.employees(id) on delete set null,
  message text not null,
  category text not null default 'recognition',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.praise_comments (
  id text primary key default gen_random_uuid()::text,
  post_id text not null references public.praise_posts(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.praise_likes (
  post_id text not null references public.praise_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id, user_id)
);

create table public.performance_cycles (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  name text not null,
  starts_on date,
  ends_on date,
  status text not null default 'draft',
  payload jsonb not null default '{}'::jsonb
);

create table public.performance_goals (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  cycle_id text references public.performance_cycles(id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'active',
  progress numeric(5,2) not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.performance_meetings (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  manager_id text references public.employees(id) on delete set null,
  meeting_at timestamptz,
  status text not null default 'scheduled',
  payload jsonb not null default '{}'::jsonb
);

create table public.performance_action_items (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text references public.employees(id) on delete cascade,
  meeting_id text references public.performance_meetings(id) on delete cascade,
  title text not null,
  status text not null default 'open',
  due_date date,
  payload jsonb not null default '{}'::jsonb
);

create table public.employee_skills (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  skill_name text not null,
  level text,
  payload jsonb not null default '{}'::jsonb,
  unique(employee_id, skill_name)
);

create table public.growth_plans (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  title text not null,
  status text not null default 'active',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.achievements (
  id text primary key default gen_random_uuid()::text,
  company_id text not null references public.companies(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete cascade,
  title text not null,
  achieved_on date,
  payload jsonb not null default '{}'::jsonb
);

create table public.platform_services (
  id uuid primary key default gen_random_uuid(),
  company_id text references public.companies(id) on delete cascade,
  service_id text not null,
  enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create unique index platform_services_scope_idx on public.platform_services(coalesce(company_id, '*'), service_id);

create table public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  company_id text references public.companies(id) on delete cascade,
  setting_key text not null,
  setting_value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create unique index platform_settings_scope_idx on public.platform_settings(coalesce(company_id, '*'), setting_key);

create table public.display_settings (
  company_id text not null references public.companies(id) on delete cascade,
  setting_key text not null,
  setting_value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key(company_id, setting_key)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  company_id text references public.companies(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.app_data (
  id text primary key,
  company_id text references public.companies(id) on delete cascade,
  data_type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employees_company_department_idx on public.employees(company_id, department);
create index leave_requests_company_status_idx on public.leave_requests(company_id, status, from_date);
create index attendance_company_date_idx on public.attendance_records(company_id, work_date);
create index payslips_company_period_idx on public.payslips(company_id, period_start, period_end);
create index audit_events_company_created_idx on public.audit_events(company_id, created_at desc);
create index app_data_company_type_idx on public.app_data(company_id, data_type);

-- Authorization helpers are SECURITY DEFINER to avoid recursive RLS lookups.
create or replace function public.has_company_role(target_company text, allowed_roles text[])
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles profile on profile.account_id = ur.account_id
    where profile.id = auth.uid()
      and (ur.company_id = target_company or ur.company_id is null)
      and ur.role_id = any(allowed_roles)
  );
$$;

create or replace function public.has_permission(target_company text, target_module text, target_action text)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles profile on profile.account_id = ur.account_id
    join public.role_permissions rp on rp.role_id = ur.role_id and rp.allowed
    join public.permissions p on p.id = rp.permission_id
    where profile.id = auth.uid()
      and (ur.company_id = target_company or ur.company_id is null)
      and p.module_id = target_module
      and p.action = target_action
      and p.data_scope in ('entity', 'organization')
  );
$$;

alter table public.companies enable row level security;
alter table public.employees enable row level security;
alter table public.profiles enable row level security;
alter table public.user_accounts enable row level security;
alter table public.roles enable row level security;
alter table public.modules enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.leave_types enable row level security;
alter table public.leave_balances enable row level security;
alter table public.leave_requests enable row level security;
alter table public.holidays enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_requests enable row level security;
alter table public.attendance_clock_sessions enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.payslips enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.board_notes enable row level security;
alter table public.praise_posts enable row level security;
alter table public.praise_comments enable row level security;
alter table public.praise_likes enable row level security;
alter table public.performance_cycles enable row level security;
alter table public.performance_goals enable row level security;
alter table public.performance_meetings enable row level security;
alter table public.performance_action_items enable row level security;
alter table public.employee_skills enable row level security;
alter table public.growth_plans enable row level security;
alter table public.achievements enable row level security;
alter table public.platform_services enable row level security;
alter table public.platform_settings enable row level security;
alter table public.display_settings enable row level security;
alter table public.audit_events enable row level security;
alter table public.app_data enable row level security;

-- Default-deny policies. Add explicit table policies in the application migration
-- once each API endpoint has been moved to authenticated, permission-scoped queries.
-- The server service key bypasses RLS; never expose it to browsers or client bundles.
