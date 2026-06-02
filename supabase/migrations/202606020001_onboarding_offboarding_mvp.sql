create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  private_email text,
  work_email text,
  phone text,
  department text,
  job_title text,
  manager_id uuid references public.employees(id),
  location text,
  employment_type text,
  employee_type text,
  start_date date,
  end_date date,
  status text not null default 'draft',
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint employees_status_check check (status in ('draft', 'onboarding', 'active', 'offboarding', 'inactive'))
);

create table if not exists public.workflow_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  description text,
  country text default 'DK',
  employee_type text,
  department text,
  is_active boolean default true,
  created_at timestamptz default now(),
  constraint workflow_templates_type_check check (type in ('onboarding', 'offboarding')),
  constraint workflow_templates_name_type_unique unique (name, type)
);

create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workflow_templates(id) on delete cascade,
  title text not null,
  description text,
  owner_role text not null,
  due_offset_days integer not null default 0,
  due_anchor text not null,
  priority text not null default 'normal',
  is_required boolean default true,
  category text not null,
  blocking boolean default false,
  sort_order integer default 0,
  created_at timestamptz default now(),
  constraint task_templates_due_anchor_check check (due_anchor in ('start_date', 'end_date', 'workflow_start')),
  constraint task_templates_owner_role_check check (owner_role in ('HR', 'IT', 'MANAGER', 'FINANCE', 'EMPLOYEE', 'SYSTEM_OWNER')),
  constraint task_templates_priority_check check (priority in ('low', 'normal', 'high', 'critical')),
  constraint task_templates_category_check check (category in ('HR', 'IT', 'MANAGER', 'FINANCE', 'EMPLOYEE', 'SYSTEM_OWNER')),
  constraint task_templates_template_title_unique unique (template_id, title)
);

create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  type text not null,
  template_id uuid references public.workflow_templates(id),
  status text not null default 'active',
  started_at timestamptz default now(),
  completed_at timestamptz,
  created_by uuid nullable,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint workflows_type_check check (type in ('onboarding', 'offboarding')),
  constraint workflows_status_check check (status in ('draft', 'active', 'blocked', 'completed', 'cancelled'))
);

create table if not exists public.workflow_tasks (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  task_template_id uuid references public.task_templates(id),
  title text not null,
  description text,
  assigned_to uuid nullable,
  assigned_role text not null,
  status text not null default 'todo',
  due_date date,
  completed_at timestamptz,
  completed_by uuid nullable,
  category text not null,
  priority text not null default 'normal',
  blocking boolean default false,
  is_required boolean default true,
  sort_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint workflow_tasks_status_check check (status in ('todo', 'in_progress', 'waiting', 'blocked', 'done', 'skipped')),
  constraint workflow_tasks_priority_check check (priority in ('low', 'normal', 'high', 'critical')),
  constraint workflow_tasks_assigned_role_check check (assigned_role in ('HR', 'IT', 'MANAGER', 'FINANCE', 'EMPLOYEE', 'SYSTEM_OWNER')),
  constraint workflow_tasks_category_check check (category in ('HR', 'IT', 'MANAGER', 'FINANCE', 'EMPLOYEE', 'SYSTEM_OWNER')),
  constraint workflow_tasks_template_unique unique (workflow_id, task_template_id)
);

create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  workflow_id uuid references public.workflows(id) on delete cascade,
  system_name text not null,
  access_level text,
  requested_by uuid nullable,
  approved_by uuid nullable,
  status text not null default 'requested',
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint access_requests_status_check check (status in ('requested', 'approved', 'provisioned', 'rejected', 'removed'))
);

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid references public.employees(id) on delete set null,
  type text not null,
  brand text,
  model text,
  serial_number text,
  asset_tag text,
  status text not null default 'available',
  assigned_at timestamptz,
  returned_at timestamptz,
  condition_notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint equipment_status_check check (status in ('available', 'assigned', 'returned', 'lost', 'retired'))
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid references public.workflows(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete cascade,
  actor_id uuid nullable,
  action_type text not null,
  message text,
  payload jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

create table if not exists public.automation_log (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid references public.workflows(id) on delete cascade,
  action_type text not null,
  recipient text,
  status text not null default 'pending',
  payload jsonb default '{}'::jsonb,
  error_message text,
  created_at timestamptz default now(),
  constraint automation_log_status_check check (status in ('pending', 'queued', 'sent', 'failed', 'cancelled', 'skipped'))
);

create index if not exists employees_status_idx on public.employees(status);
create index if not exists employees_start_date_idx on public.employees(start_date);
create index if not exists employees_end_date_idx on public.employees(end_date);
create index if not exists workflows_employee_id_idx on public.workflows(employee_id);
create index if not exists workflows_status_idx on public.workflows(status);
create index if not exists workflow_tasks_workflow_id_idx on public.workflow_tasks(workflow_id);
create index if not exists workflow_tasks_due_date_idx on public.workflow_tasks(due_date);
create index if not exists workflow_tasks_status_idx on public.workflow_tasks(status);
create index if not exists audit_log_workflow_id_idx on public.audit_log(workflow_id);

drop trigger if exists set_employees_updated_at on public.employees;
drop trigger if exists set_workflows_updated_at on public.workflows;
drop trigger if exists set_workflow_tasks_updated_at on public.workflow_tasks;
drop trigger if exists set_access_requests_updated_at on public.access_requests;
drop trigger if exists set_equipment_updated_at on public.equipment;
create trigger set_employees_updated_at before update on public.employees for each row execute function public.set_updated_at();
create trigger set_workflows_updated_at before update on public.workflows for each row execute function public.set_updated_at();
create trigger set_workflow_tasks_updated_at before update on public.workflow_tasks for each row execute function public.set_updated_at();
create trigger set_access_requests_updated_at before update on public.access_requests for each row execute function public.set_updated_at();
create trigger set_equipment_updated_at before update on public.equipment for each row execute function public.set_updated_at();

alter table public.employees enable row level security;
alter table public.workflow_templates enable row level security;
alter table public.task_templates enable row level security;
alter table public.workflows enable row level security;
alter table public.workflow_tasks enable row level security;
alter table public.access_requests enable row level security;
alter table public.equipment enable row level security;
alter table public.audit_log enable row level security;
alter table public.automation_log enable row level security;

do $$
declare
  table_name text;
begin
  foreach table_name in array array['employees','workflow_templates','task_templates','workflows','workflow_tasks','access_requests','equipment','audit_log','automation_log'] loop
    execute format('drop policy if exists "authenticated_read_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "authenticated_insert_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "authenticated_update_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "authenticated_delete_%1$s" on public.%1$I', table_name);
    execute format('create policy "authenticated_read_%1$s" on public.%1$I for select to authenticated using (true)', table_name);
    execute format('create policy "authenticated_insert_%1$s" on public.%1$I for insert to authenticated with check (true)', table_name);
    execute format('create policy "authenticated_update_%1$s" on public.%1$I for update to authenticated using (true) with check (true)', table_name);
    execute format('create policy "authenticated_delete_%1$s" on public.%1$I for delete to authenticated using (true)', table_name);
  end loop;
end $$;
