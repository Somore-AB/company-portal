-- Phase 1: companies, roles, helper functions and audit log.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Supabase grants anon full access to new public tables by default; anon never needs table access here.
alter default privileges for role postgres in schema public revoke all on tables from anon;

create type public.company_module as enum (
  'vehicles', 'it_equipment', 'phones', 'software', 'keys', 'access_cards', 'tools', 'qualifications'
);

-- Tables

create table public.companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  org_number  text not null unique,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.company_modules (
  company_id uuid not null references public.companies on delete cascade,
  module     public.company_module not null,
  created_at timestamptz not null default now(),
  primary key (company_id, module)
);

create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  full_name  text not null default '',
  email      text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.head_admins (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.company_admins (
  user_id    uuid not null references auth.users on delete cascade,
  company_id uuid not null references public.companies on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);
create index company_admins_company_id_idx on public.company_admins (company_id);

-- No foreign keys: audit rows must outlive the companies and users they mention.
create table public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid,
  actor_id   uuid,
  action     text not null check (action in ('insert', 'update', 'delete')),
  table_name text not null,
  record_id  text,
  old_data   jsonb,
  new_data   jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_company_id_created_at_idx on public.audit_log (company_id, created_at desc);
create index audit_log_table_record_idx on public.audit_log (table_name, record_id);

-- Helper functions (spec §4)

create function private.is_mfa_session() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $$;

create function private.is_head_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_mfa_session()
     and exists (select 1 from public.head_admins where user_id = auth.uid())
$$;

create function private.can_access_company(cid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_mfa_session() and (
    exists (select 1 from public.head_admins where user_id = auth.uid())
    or exists (select 1 from public.company_admins
               where user_id = auth.uid() and company_id = cid)
  )
$$;

-- Trigger functions

create function private.set_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Arguments: name of the company id column ('' if none), name of the record id column.
create function private.audit_row() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  row_data jsonb := coalesce(new_row, old_row);
begin
  insert into public.audit_log (company_id, actor_id, action, table_name, record_id, old_data, new_data)
  values (
    case when tg_argv[0] <> '' then (row_data ->> tg_argv[0])::uuid end,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    row_data ->> tg_argv[1],
    old_row,
    new_row
  );
  return null;
end;
$$;

create function private.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

-- Lock-out protection. The advisory lock serializes concurrent deletes so two
-- Head Admins removing each other at the same time can't leave none.
create function private.ensure_head_admin_remains() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.head_admins'));
  if not exists (select 1 from public.head_admins) then
    raise exception 'Cannot remove the last Head Admin' using errcode = 'P0001';
  end if;
  return null;
end;
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.is_mfa_session(), private.is_head_admin(), private.can_access_company(uuid)
  to authenticated;

-- Triggers

create trigger set_updated_at before update on public.companies
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger audit after insert or update or delete on public.companies
  for each row execute function private.audit_row('id', 'id');
create trigger audit after insert or update or delete on public.company_modules
  for each row execute function private.audit_row('company_id', 'module');
create trigger audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row('', 'id');
create trigger audit after insert or update or delete on public.head_admins
  for each row execute function private.audit_row('', 'user_id');
create trigger audit after insert or update or delete on public.company_admins
  for each row execute function private.audit_row('company_id', 'user_id');

create trigger ensure_head_admin_remains after delete on public.head_admins
  for each statement execute function private.ensure_head_admin_remains();

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Privileges. RLS decides which rows; grants decide which operations exist at all.

revoke all on public.companies, public.company_modules, public.profiles,
  public.head_admins, public.company_admins, public.audit_log from anon, authenticated;

grant select, insert, update, delete on public.companies, public.company_modules to authenticated;
grant select on public.profiles to authenticated;
-- Role rows are only added or removed, never updated.
grant select, insert, delete on public.head_admins, public.company_admins to authenticated;
grant select on public.audit_log to authenticated;

-- Insert-only for everyone, including the secret key (service_role). The trigger
-- function inserts as its owner.
revoke insert, update, delete, truncate on public.audit_log from service_role;

-- Row level security

alter table public.companies       enable row level security;
alter table public.company_modules enable row level security;
alter table public.profiles        enable row level security;
alter table public.head_admins     enable row level security;
alter table public.company_admins  enable row level security;
alter table public.audit_log       enable row level security;

create policy companies_read on public.companies
  for select to authenticated using (private.can_access_company(id));
create policy companies_write on public.companies
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());

create policy company_modules_read on public.company_modules
  for select to authenticated using (private.can_access_company(company_id));
create policy company_modules_write on public.company_modules
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());

create policy profiles_read on public.profiles
  for select to authenticated
  using ((id = (select auth.uid()) and private.is_mfa_session()) or private.is_head_admin());

-- Head Admins manage roles but can never change their own (spec §3).
create policy head_admins_read on public.head_admins
  for select to authenticated
  using ((user_id = (select auth.uid()) and private.is_mfa_session()) or private.is_head_admin());
create policy head_admins_insert on public.head_admins
  for insert to authenticated
  with check (private.is_head_admin() and user_id <> (select auth.uid()));
create policy head_admins_delete on public.head_admins
  for delete to authenticated
  using (private.is_head_admin() and user_id <> (select auth.uid()));

create policy company_admins_read on public.company_admins
  for select to authenticated
  using ((user_id = (select auth.uid()) and private.is_mfa_session()) or private.is_head_admin());
create policy company_admins_insert on public.company_admins
  for insert to authenticated
  with check (private.is_head_admin() and user_id <> (select auth.uid()));
create policy company_admins_delete on public.company_admins
  for delete to authenticated
  using (private.is_head_admin() and user_id <> (select auth.uid()));

create policy audit_log_read on public.audit_log
  for select to authenticated using (private.is_head_admin());
