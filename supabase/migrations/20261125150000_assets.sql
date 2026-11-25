-- Phase 3: assets and asset assignments (loans).

create type public.asset_type as enum (
  'computer', 'monitor', 'phone', 'tablet', 'accessory', 'tool', 'measuring_instrument',
  'safety_equipment', 'key', 'access_card', 'workwear', 'other'
);
create type public.asset_status as enum ('in_stock', 'assigned', 'in_repair', 'lost', 'retired');
create type public.asset_ownership as enum ('owned', 'leased', 'private');

create table public.assets (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies on delete restrict,
  asset_tag            text not null check (length(trim(asset_tag)) between 1 and 50),
  asset_type           public.asset_type not null,
  name                 text collate "sv-SE-x-icu" not null check (length(trim(name)) between 1 and 200),
  brand                text check (brand is null or length(brand) <= 100),
  model                text check (model is null or length(model) <= 100),
  serial_number        text check (serial_number is null or length(serial_number) <= 100),
  status               public.asset_status not null default 'in_stock',
  ownership            public.asset_ownership not null default 'owned',
  purchase_date        date,
  purchase_cost        numeric(12, 2) check (purchase_cost is null or purchase_cost >= 0),
  currency             text not null default 'SEK' check (currency ~ '^[A-Z]{3}$'),
  supplier             text check (supplier is null or length(supplier) <= 200),
  warranty_until       date,
  next_inspection_date date,
  -- Type-specific fields, validated per asset_type by the app's Zod schemas.
  details              jsonb not null default '{}'
                       check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192),
  notes                text check (notes is null or length(notes) <= 5000),
  archived_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  search_text          text generated always as (
    lower((asset_tag || ' ' || name || ' ' || coalesce(brand, '') || ' ' || coalesce(model, '') || ' '
           || coalesce(serial_number, '')) collate "sv-SE-x-icu")
  ) stored,
  unique (company_id, asset_tag),
  unique (company_id, id),
  constraint assets_archived_not_assigned check (archived_at is null or status <> 'assigned')
);

create index assets_company_status_idx on public.assets (company_id, status);
create index assets_company_type_idx on public.assets (company_id, asset_type);
create index assets_company_name_idx on public.assets (company_id, name);

-- A loan of one asset to one employee. History is never overwritten: returning
-- sets returned_at on the row, and a new loan is a new row.
create table public.asset_assignments (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies on delete restrict,
  asset_id      uuid not null,
  employee_id   uuid not null,
  assigned_at   timestamptz not null default now(),
  assigned_by   uuid,
  returned_at   timestamptz,
  returned_by   uuid,
  -- Condition on return; becomes the asset's status.
  return_status public.asset_status
                check (return_status is null or return_status in ('in_stock', 'in_repair', 'lost')),
  notes         text check (notes is null or length(notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint asset_assignments_asset_fkey foreign key (company_id, asset_id)
    references public.assets (company_id, id) on delete restrict,
  constraint asset_assignments_employee_fkey foreign key (company_id, employee_id)
    references public.employees (company_id, id) on delete restrict,
  constraint asset_assignments_returned_consistent check ((returned_at is null) = (return_status is null)),
  constraint asset_assignments_returned_after check (returned_at is null or returned_at >= assigned_at)
);

-- One holder at a time.
create unique index asset_assignments_one_active_idx on public.asset_assignments (asset_id)
  where returned_at is null;
create index asset_assignments_employee_idx on public.asset_assignments (company_id, employee_id);

-- Status sync. Invariant: an asset has status 'assigned' exactly when it has an
-- active assignment. Assignment triggers keep it that way in the same transaction;
-- this trigger rejects any other write that would break it.
-- Errors carry a hint the app maps to Swedish messages.
create function private.check_asset_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  has_active boolean := exists (
    select 1 from public.asset_assignments where asset_id = new.id and returned_at is null
  );
begin
  if new.status = 'assigned' and not has_active then
    raise exception 'status assigned requires an active assignment'
      using errcode = 'P0001', hint = 'status_requires_assignment';
  end if;
  if new.status <> 'assigned' and has_active then
    raise exception 'asset has an active assignment; return it first'
      using errcode = 'P0001', hint = 'asset_is_assigned';
  end if;
  return new;
end;
$$;

create function private.prepare_asset_assignment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Set by the database, never by the client.
  new.assigned_at := now();
  new.assigned_by := auth.uid();
  new.returned_at := null;
  new.returned_by := null;
  new.return_status := null;

  if not exists (
    select 1 from public.assets
    where id = new.asset_id and company_id = new.company_id and status = 'in_stock' and archived_at is null
  ) then
    raise exception 'asset is not available for assignment'
      using errcode = 'P0001', hint = 'asset_not_available';
  end if;
  if exists (
    select 1 from public.employees
    where id = new.employee_id and company_id = new.company_id and archived_at is not null
  ) then
    raise exception 'employee is archived' using errcode = 'P0001', hint = 'employee_archived';
  end if;
  return new;
end;
$$;

create function private.prepare_asset_return() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.returned_at is not null then
    raise exception 'assignment is already returned' using errcode = 'P0001', hint = 'already_returned';
  end if;
  if new.return_status is not null then
    new.returned_at := now();
    new.returned_by := auth.uid();
  end if;
  return new;
end;
$$;

create function private.sync_asset_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.assets set status = 'assigned' where id = new.asset_id;
  elsif old.returned_at is null and new.returned_at is not null then
    update public.assets set status = new.return_status where id = new.asset_id;
  end if;
  return null;
end;
$$;

revoke execute on function private.check_asset_status(), private.prepare_asset_assignment(),
  private.prepare_asset_return(), private.sync_asset_status() from public;

create trigger check_asset_status before insert or update of status on public.assets
  for each row execute function private.check_asset_status();
create trigger prepare_asset_assignment before insert on public.asset_assignments
  for each row execute function private.prepare_asset_assignment();
create trigger prepare_asset_return before update on public.asset_assignments
  for each row execute function private.prepare_asset_return();
create trigger sync_asset_status after insert or update on public.asset_assignments
  for each row execute function private.sync_asset_status();

create trigger prevent_company_change before update on public.assets
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.asset_assignments
  for each row execute function private.prevent_company_change();

create trigger set_updated_at before update on public.assets
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.asset_assignments
  for each row execute function private.set_updated_at();

create trigger audit after insert or update or delete on public.assets
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.asset_assignments
  for each row execute function private.audit_row('company_id', 'id');

-- Assets are archived, never deleted. Assignments are only created and returned:
-- the client can set which asset goes to whom and the return condition, nothing else.
revoke all on public.assets, public.asset_assignments from anon, authenticated;
grant select, insert, update on public.assets to authenticated;
grant select on public.asset_assignments to authenticated;
grant insert (company_id, asset_id, employee_id, notes) on public.asset_assignments to authenticated;
grant update (return_status, notes) on public.asset_assignments to authenticated;

alter table public.assets            enable row level security;
alter table public.asset_assignments enable row level security;

create policy assets_company_access on public.assets
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));

create policy asset_assignments_company_access on public.asset_assignments
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));
