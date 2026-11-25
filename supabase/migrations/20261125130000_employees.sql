-- Phase 2: departments and employees.

create type public.employment_status as enum ('active', 'on_leave', 'terminated');

create table public.departments (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies on delete restrict,
  name       text collate "sv-SE-x-icu" not null check (length(trim(name)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name),
  -- Target for composite foreign keys, so links can't cross companies.
  unique (company_id, id)
);

create table public.employees (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies on delete restrict,
  employee_number   text not null check (length(trim(employee_number)) between 1 and 50),
  first_name        text collate "sv-SE-x-icu" not null check (length(trim(first_name)) between 1 and 100),
  last_name         text collate "sv-SE-x-icu" not null check (length(trim(last_name)) between 1 and 100),
  work_email        text check (work_email is null or (length(work_email) <= 254 and work_email ~ '^[^@\s]+@[^@\s]+$')),
  work_phone        text check (work_phone is null or length(work_phone) <= 50),
  job_title         text check (job_title is null or length(job_title) <= 200),
  department_id     uuid,
  manager_id        uuid,
  employment_status public.employment_status not null default 'active',
  start_date        date,
  end_date          date,
  notes             text check (notes is null or length(notes) <= 5000),
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- One lower-cased column so search is a single parameterized ilike filter.
  search_text       text generated always as (
    lower((first_name || ' ' || last_name || ' ' || employee_number || ' ' || coalesce(work_email, ''))
          collate "sv-SE-x-icu")
  ) stored,
  unique (company_id, employee_number),
  unique (company_id, id),
  constraint employees_department_fkey foreign key (company_id, department_id)
    references public.departments (company_id, id) on delete set null (department_id),
  constraint employees_manager_fkey foreign key (company_id, manager_id)
    references public.employees (company_id, id) on delete set null (manager_id),
  constraint employees_not_own_manager check (manager_id <> id),
  constraint employees_dates_ordered check (end_date is null or start_date is null or end_date >= start_date)
);

create index employees_company_name_idx on public.employees (company_id, last_name, first_name);
create index employees_department_idx on public.employees (company_id, department_id);
create index employees_manager_idx on public.employees (company_id, manager_id);

-- Moving records between companies is a separate Head Admin feature (after v1).
create function private.prevent_company_change() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.company_id is distinct from old.company_id then
    raise exception 'company_id cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.prevent_company_change() from public;

create trigger prevent_company_change before update on public.departments
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.employees
  for each row execute function private.prevent_company_change();

create trigger set_updated_at before update on public.departments
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.employees
  for each row execute function private.set_updated_at();

create trigger audit after insert or update or delete on public.departments
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.employees
  for each row execute function private.audit_row('company_id', 'id');

-- Employees are archived, never deleted (GDPR hard deletion comes in a later phase).
revoke all on public.departments, public.employees from anon, authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update on public.employees to authenticated;

alter table public.departments enable row level security;
alter table public.employees   enable row level security;

create policy departments_company_access on public.departments
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));

create policy employees_company_access on public.employees
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));
