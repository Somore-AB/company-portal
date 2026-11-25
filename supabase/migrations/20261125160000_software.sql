-- Phase 4: software catalog, subscriptions and seat assignments.

-- Any signed-in admin (aal2 with at least one role); used for the global catalog.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_mfa_session() and (
    exists (select 1 from public.head_admins where user_id = auth.uid())
    or exists (select 1 from public.company_admins where user_id = auth.uid())
  )
$$;
revoke execute on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

create type public.licensing_model as enum ('per_seat', 'company_wide');
create type public.billing_period as enum ('monthly', 'yearly');
create type public.subscription_status as enum ('active', 'cancelled');

-- Global: products are shared by all companies, so there is no company_id.
create table public.software_catalog (
  id         uuid primary key default gen_random_uuid(),
  name       text collate "sv-SE-x-icu" not null unique check (length(trim(name)) between 1 and 200),
  vendor     text check (vendor is null or length(vendor) <= 200),
  -- https only, so the link can never be a javascript: or data: URL.
  website    text check (website is null or (length(website) <= 500 and website ~ '^https://[^\s]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.software_subscriptions (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies on delete restrict,
  software_id       uuid not null references public.software_catalog on delete restrict,
  plan_name         text check (plan_name is null or length(plan_name) <= 200),
  licensing_model   public.licensing_model not null,
  total_seats       integer check (total_seats is null or total_seats between 1 and 100000),
  cost              numeric(12, 2) check (cost is null or cost >= 0),
  currency          text not null default 'SEK' check (currency ~ '^[A-Z]{3}$'),
  billing_period    public.billing_period not null default 'monthly',
  renewal_date      date,
  owner_employee_id uuid,
  status            public.subscription_status not null default 'active',
  notes             text check (notes is null or length(notes) <= 5000),
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (company_id, id),
  constraint software_subscriptions_owner_fkey foreign key (company_id, owner_employee_id)
    references public.employees (company_id, id) on delete set null (owner_employee_id),
  -- Seats exist only for per-seat licensing.
  constraint software_subscriptions_seats_match_model
    check ((licensing_model = 'per_seat') = (total_seats is not null))
);

create index software_subscriptions_company_idx on public.software_subscriptions (company_id, renewal_date);
create index software_subscriptions_software_idx on public.software_subscriptions (software_id);

-- A seat held by an employee. Unassigning sets unassigned_at; history is never deleted.
create table public.software_assignments (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies on delete restrict,
  subscription_id uuid not null,
  employee_id     uuid not null,
  assigned_at     timestamptz not null default now(),
  assigned_by     uuid,
  unassigned_at   timestamptz,
  unassigned_by   uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint software_assignments_subscription_fkey foreign key (company_id, subscription_id)
    references public.software_subscriptions (company_id, id) on delete restrict,
  constraint software_assignments_employee_fkey foreign key (company_id, employee_id)
    references public.employees (company_id, id) on delete restrict,
  constraint software_assignments_unassigned_after check (unassigned_at is null or unassigned_at >= assigned_at)
);

create unique index software_assignments_one_active_idx
  on public.software_assignments (subscription_id, employee_id) where unassigned_at is null;
create index software_assignments_employee_idx on public.software_assignments (company_id, employee_id);

-- Seat rules. The subscription row is locked (FOR UPDATE, or by the UPDATE itself),
-- so concurrent assignments can't both take the last seat. Errors carry a hint the
-- app maps to Swedish messages.
create function private.prepare_software_assignment() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  sub record;
  used integer;
begin
  new.assigned_at := now();
  new.assigned_by := auth.uid();
  new.unassigned_at := null;
  new.unassigned_by := null;

  select licensing_model, total_seats, status, archived_at into sub
  from public.software_subscriptions
  where id = new.subscription_id and company_id = new.company_id
  for update;
  if not found then
    return new; -- the composite foreign key rejects it
  end if;

  if sub.licensing_model = 'company_wide' then
    raise exception 'company-wide subscriptions have no seats' using errcode = 'P0001', hint = 'company_wide_no_seats';
  end if;
  if sub.status <> 'active' or sub.archived_at is not null then
    raise exception 'subscription is not active' using errcode = 'P0001', hint = 'subscription_inactive';
  end if;
  if exists (
    select 1 from public.employees
    where id = new.employee_id and company_id = new.company_id and archived_at is not null
  ) then
    raise exception 'employee is archived' using errcode = 'P0001', hint = 'employee_archived';
  end if;

  select count(*) into used
  from public.software_assignments
  where subscription_id = new.subscription_id and unassigned_at is null;
  if used >= sub.total_seats then
    raise exception 'no seats left' using errcode = 'P0001', hint = 'no_seats_left';
  end if;
  return new;
end;
$$;

create function private.prepare_software_unassignment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.unassigned_at is not null then
    raise exception 'assignment is already ended' using errcode = 'P0001', hint = 'already_unassigned';
  end if;
  if new.unassigned_at is not null then
    new.unassigned_at := now();
    new.unassigned_by := auth.uid();
  end if;
  return new;
end;
$$;

create function private.check_subscription_seats() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  used integer;
begin
  select count(*) into used
  from public.software_assignments
  where subscription_id = new.id and unassigned_at is null;
  if used = 0 then
    return new;
  end if;
  if new.licensing_model = 'company_wide'
     or new.total_seats < used
     or new.status <> 'active'
     or new.archived_at is not null then
    raise exception 'seats are in use' using errcode = 'P0001', hint = 'seats_in_use';
  end if;
  return new;
end;
$$;

revoke execute on function private.prepare_software_assignment(), private.prepare_software_unassignment(),
  private.check_subscription_seats() from public;

create trigger prepare_software_assignment before insert on public.software_assignments
  for each row execute function private.prepare_software_assignment();
create trigger prepare_software_unassignment before update on public.software_assignments
  for each row execute function private.prepare_software_unassignment();
create trigger check_subscription_seats
  before update of licensing_model, total_seats, status, archived_at on public.software_subscriptions
  for each row execute function private.check_subscription_seats();

create trigger prevent_company_change before update on public.software_subscriptions
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.software_assignments
  for each row execute function private.prevent_company_change();

create trigger set_updated_at before update on public.software_catalog
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.software_subscriptions
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.software_assignments
  for each row execute function private.set_updated_at();

create trigger audit after insert or update or delete on public.software_catalog
  for each row execute function private.audit_row('', 'id');
create trigger audit after insert or update or delete on public.software_subscriptions
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.software_assignments
  for each row execute function private.audit_row('company_id', 'id');

-- Available seats are computed, never stored. security_invoker makes the view
-- apply the caller's RLS on the underlying tables.
create view public.software_subscription_seats with (security_invoker = true) as
select
  s.id as subscription_id,
  s.company_id,
  s.total_seats,
  (count(a.id) filter (where a.unassigned_at is null))::integer as used_seats,
  case when s.licensing_model = 'per_seat'
       then s.total_seats - (count(a.id) filter (where a.unassigned_at is null))::integer
  end as available_seats
from public.software_subscriptions s
left join public.software_assignments a on a.subscription_id = s.id
group by s.id;

revoke all on public.software_catalog, public.software_subscriptions, public.software_assignments,
  public.software_subscription_seats from anon, authenticated;
grant select, insert, update, delete on public.software_catalog to authenticated;
-- Subscriptions are archived, never deleted.
grant select, insert, update on public.software_subscriptions to authenticated;
grant select on public.software_assignments to authenticated;
grant insert (company_id, subscription_id, employee_id) on public.software_assignments to authenticated;
grant update (unassigned_at) on public.software_assignments to authenticated;
grant select on public.software_subscription_seats to authenticated;

alter table public.software_catalog       enable row level security;
alter table public.software_subscriptions enable row level security;
alter table public.software_assignments   enable row level security;

create policy software_catalog_read on public.software_catalog
  for select to authenticated using (private.is_admin());
create policy software_catalog_write on public.software_catalog
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());

create policy software_subscriptions_company_access on public.software_subscriptions
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));

create policy software_assignments_company_access on public.software_assignments
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));
