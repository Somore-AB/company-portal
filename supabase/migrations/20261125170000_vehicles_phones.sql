-- Phase 5: vehicles, vehicle loans, phone subscriptions and their holders.

create type public.fuel_type as enum ('petrol', 'diesel', 'electric', 'hybrid', 'plugin_hybrid', 'gas', 'other');
create type public.sim_type as enum ('sim', 'esim');

-- Vehicles reuse asset_status and asset_ownership; the app labels them for vehicles.
create table public.vehicles (
  id                     uuid primary key default gen_random_uuid(),
  company_id             uuid not null references public.companies on delete restrict,
  -- Normalized by trigger: uppercase letters and digits only.
  registration_number    text not null check (registration_number ~ '^[A-Z0-9]{2,10}$'),
  make                   text collate "sv-SE-x-icu" not null check (length(trim(make)) between 1 and 100),
  model                  text check (model is null or length(model) <= 100),
  model_year             integer check (model_year is null or model_year between 1950 and 2100),
  fuel_type              public.fuel_type,
  ownership              public.asset_ownership not null default 'owned',
  lease_end_date         date,
  insurer                text check (insurer is null or length(insurer) <= 200),
  insurance_renewal_date date,
  next_inspection_date   date,
  mileage                integer check (mileage is null or mileage between 0 and 5000000),
  status                 public.asset_status not null default 'in_stock',
  -- A reference to the fuel card, never its PIN.
  fuel_card_ref          text check (fuel_card_ref is null or length(fuel_card_ref) <= 50),
  notes                  text check (notes is null or length(notes) <= 5000),
  archived_at            timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  -- Unique per company, so adding a vehicle never reveals another company's fleet.
  unique (company_id, registration_number),
  unique (company_id, id),
  constraint vehicles_archived_not_assigned check (archived_at is null or status <> 'assigned')
);

create index vehicles_company_status_idx on public.vehicles (company_id, status);

create table public.vehicle_assignments (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies on delete restrict,
  vehicle_id    uuid not null,
  employee_id   uuid not null,
  assigned_at   timestamptz not null default now(),
  assigned_by   uuid,
  returned_at   timestamptz,
  returned_by   uuid,
  return_status public.asset_status
                check (return_status is null or return_status in ('in_stock', 'in_repair', 'lost')),
  notes         text check (notes is null or length(notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint vehicle_assignments_vehicle_fkey foreign key (company_id, vehicle_id)
    references public.vehicles (company_id, id) on delete restrict,
  constraint vehicle_assignments_employee_fkey foreign key (company_id, employee_id)
    references public.employees (company_id, id) on delete restrict,
  constraint vehicle_assignments_returned_consistent check ((returned_at is null) = (return_status is null)),
  constraint vehicle_assignments_returned_after check (returned_at is null or returned_at >= assigned_at)
);

create unique index vehicle_assignments_one_active_idx on public.vehicle_assignments (vehicle_id)
  where returned_at is null;
create index vehicle_assignments_employee_idx on public.vehicle_assignments (company_id, employee_id);

create table public.phone_subscriptions (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid not null references public.companies on delete restrict,
  -- E.164, e.g. +46701234567; the app converts Swedish input.
  phone_number   text not null check (phone_number ~ '^\+[1-9][0-9]{6,14}$'),
  operator       text not null check (length(trim(operator)) between 1 and 100),
  plan_name      text check (plan_name is null or length(plan_name) <= 200),
  data_allowance text check (data_allowance is null or length(data_allowance) <= 50),
  sim_type       public.sim_type not null default 'sim',
  monthly_cost   numeric(12, 2) check (monthly_cost is null or monthly_cost >= 0),
  currency       text not null default 'SEK' check (currency ~ '^[A-Z]{3}$'),
  contract_start date,
  contract_end   date,
  status         public.subscription_status not null default 'active',
  notes          text check (notes is null or length(notes) <= 5000),
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (company_id, phone_number),
  unique (company_id, id),
  constraint phone_subscriptions_contract_dates check (contract_end is null or contract_start is null or contract_end >= contract_start)
);

create table public.phone_subscription_assignments (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies on delete restrict,
  subscription_id uuid not null,
  employee_id     uuid not null,
  assigned_at     timestamptz not null default now(),
  assigned_by     uuid,
  returned_at     timestamptz,
  returned_by     uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint phone_subscription_assignments_subscription_fkey foreign key (company_id, subscription_id)
    references public.phone_subscriptions (company_id, id) on delete restrict,
  constraint phone_subscription_assignments_employee_fkey foreign key (company_id, employee_id)
    references public.employees (company_id, id) on delete restrict,
  constraint phone_subscription_assignments_returned_after check (returned_at is null or returned_at >= assigned_at)
);

-- One holder per number at a time.
create unique index phone_subscription_assignments_one_active_idx
  on public.phone_subscription_assignments (subscription_id) where returned_at is null;
create index phone_subscription_assignments_employee_idx
  on public.phone_subscription_assignments (company_id, employee_id);

-- Vehicle rules mirror the asset rules (see the assets migration). Errors carry a
-- hint the app maps to Swedish messages.

create function private.normalize_registration_number() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.registration_number := upper(regexp_replace(new.registration_number, '[^A-Za-z0-9]', '', 'g'));
  return new;
end;
$$;

create function private.check_vehicle_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  has_active boolean := exists (
    select 1 from public.vehicle_assignments where vehicle_id = new.id and returned_at is null
  );
begin
  if new.status = 'assigned' and not has_active then
    raise exception 'status assigned requires an active assignment'
      using errcode = 'P0001', hint = 'status_requires_assignment';
  end if;
  if new.status <> 'assigned' and has_active then
    raise exception 'vehicle has an active assignment; return it first'
      using errcode = 'P0001', hint = 'asset_is_assigned';
  end if;
  return new;
end;
$$;

create function private.prepare_vehicle_assignment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.assigned_at := now();
  new.assigned_by := auth.uid();
  new.returned_at := null;
  new.returned_by := null;
  new.return_status := null;

  if not exists (
    select 1 from public.vehicles
    where id = new.vehicle_id and company_id = new.company_id and status = 'in_stock' and archived_at is null
  ) then
    raise exception 'vehicle is not available' using errcode = 'P0001', hint = 'asset_not_available';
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

create function private.sync_vehicle_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.vehicles set status = 'assigned' where id = new.vehicle_id;
  elsif old.returned_at is null and new.returned_at is not null then
    update public.vehicles set status = new.return_status where id = new.vehicle_id;
  end if;
  return null;
end;
$$;

-- Phone numbers: one holder at a time, only active numbers, no archived employees.
create function private.prepare_phone_assignment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.assigned_at := now();
  new.assigned_by := auth.uid();
  new.returned_at := null;
  new.returned_by := null;

  if not exists (
    select 1 from public.phone_subscriptions
    where id = new.subscription_id and company_id = new.company_id and status = 'active' and archived_at is null
  ) then
    raise exception 'subscription is not active' using errcode = 'P0001', hint = 'subscription_inactive';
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

-- Ending a holder: the client marks returned_at; the database sets the real time and actor.
create function private.prepare_phone_return() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.returned_at is not null then
    raise exception 'assignment is already ended' using errcode = 'P0001', hint = 'already_returned';
  end if;
  if new.returned_at is not null then
    new.returned_at := now();
    new.returned_by := auth.uid();
  end if;
  return new;
end;
$$;

create function private.check_phone_subscription_holder() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.status <> 'active' or new.archived_at is not null)
     and exists (
       select 1 from public.phone_subscription_assignments
       where subscription_id = new.id and returned_at is null
     ) then
    raise exception 'number has a holder' using errcode = 'P0001', hint = 'subscription_assigned';
  end if;
  return new;
end;
$$;

revoke execute on function private.normalize_registration_number(), private.check_vehicle_status(),
  private.prepare_vehicle_assignment(), private.sync_vehicle_status(), private.prepare_phone_assignment(),
  private.prepare_phone_return(), private.check_phone_subscription_holder() from public;

create trigger normalize_registration_number before insert or update of registration_number on public.vehicles
  for each row execute function private.normalize_registration_number();
create trigger check_vehicle_status before insert or update of status on public.vehicles
  for each row execute function private.check_vehicle_status();
create trigger prepare_vehicle_assignment before insert on public.vehicle_assignments
  for each row execute function private.prepare_vehicle_assignment();
-- Same column semantics as asset_assignments, so the asset return function applies.
create trigger prepare_vehicle_return before update on public.vehicle_assignments
  for each row execute function private.prepare_asset_return();
create trigger sync_vehicle_status after insert or update on public.vehicle_assignments
  for each row execute function private.sync_vehicle_status();

create trigger prepare_phone_assignment before insert on public.phone_subscription_assignments
  for each row execute function private.prepare_phone_assignment();
create trigger prepare_phone_return before update on public.phone_subscription_assignments
  for each row execute function private.prepare_phone_return();
create trigger check_phone_subscription_holder before update of status, archived_at on public.phone_subscriptions
  for each row execute function private.check_phone_subscription_holder();

create trigger prevent_company_change before update on public.vehicles
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.vehicle_assignments
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.phone_subscriptions
  for each row execute function private.prevent_company_change();
create trigger prevent_company_change before update on public.phone_subscription_assignments
  for each row execute function private.prevent_company_change();

create trigger set_updated_at before update on public.vehicles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.vehicle_assignments
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.phone_subscriptions
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.phone_subscription_assignments
  for each row execute function private.set_updated_at();

create trigger audit after insert or update or delete on public.vehicles
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.vehicle_assignments
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.phone_subscriptions
  for each row execute function private.audit_row('company_id', 'id');
create trigger audit after insert or update or delete on public.phone_subscription_assignments
  for each row execute function private.audit_row('company_id', 'id');

-- Archived, never deleted. Loans: clients choose who and the return condition, nothing else.
revoke all on public.vehicles, public.vehicle_assignments, public.phone_subscriptions,
  public.phone_subscription_assignments from anon, authenticated;
grant select, insert, update on public.vehicles, public.phone_subscriptions to authenticated;
grant select on public.vehicle_assignments, public.phone_subscription_assignments to authenticated;
grant insert (company_id, vehicle_id, employee_id, notes) on public.vehicle_assignments to authenticated;
grant update (return_status, notes) on public.vehicle_assignments to authenticated;
grant insert (company_id, subscription_id, employee_id) on public.phone_subscription_assignments to authenticated;
grant update (returned_at) on public.phone_subscription_assignments to authenticated;

alter table public.vehicles                       enable row level security;
alter table public.vehicle_assignments            enable row level security;
alter table public.phone_subscriptions            enable row level security;
alter table public.phone_subscription_assignments enable row level security;

create policy vehicles_company_access on public.vehicles
  for all to authenticated
  using (private.can_access_company(company_id)) with check (private.can_access_company(company_id));
create policy vehicle_assignments_company_access on public.vehicle_assignments
  for all to authenticated
  using (private.can_access_company(company_id)) with check (private.can_access_company(company_id));
create policy phone_subscriptions_company_access on public.phone_subscriptions
  for all to authenticated
  using (private.can_access_company(company_id)) with check (private.can_access_company(company_id));
create policy phone_subscription_assignments_company_access on public.phone_subscription_assignments
  for all to authenticated
  using (private.can_access_company(company_id)) with check (private.can_access_company(company_id));
