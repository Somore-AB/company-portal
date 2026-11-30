-- Responsibilities: which admin handles each area of a company (Fordon, Verktyg,
-- custom areas such as a website). Exactly one admin per area.

create type public.responsibility_area as enum (
  'employees', 'vehicles', 'it_equipment', 'phones', 'software', 'keys', 'access_cards', 'tools',
  'qualifications', 'other'
);

create table public.responsibilities (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies on delete restrict,
  area        public.responsibility_area not null,
  custom_name text collate "sv-SE-x-icu"
    check (custom_name is null or length(trim(custom_name)) between 1 and 100),
  user_id     uuid not null references public.profiles on delete cascade,
  notes       text check (notes is null or length(notes) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint responsibilities_custom_name_for_other check ((area = 'other') = (custom_name is not null))
);

-- One admin per area; custom areas are told apart by name, case-insensitively.
create unique index responsibilities_area_key
  on public.responsibilities (company_id, area, lower(coalesce(custom_name, '')));
create index responsibilities_user_idx on public.responsibilities (user_id);

-- The responsible admin must be able to open the company's pages. Checked when the
-- row is written; losing access later is shown in the UI instead of deleting the row.
create function private.check_responsible_has_access() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.head_admins where user_id = new.user_id)
     and not exists (select 1 from public.company_admins
                     where user_id = new.user_id and company_id = new.company_id) then
    raise exception 'responsible admin has no access to the company'
      using errcode = 'P0001', hint = 'responsible_no_access';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_responsible_has_access() from public;

-- company_id never changes (prevent_company_change), so only user_id needs checking on update.
create trigger check_responsible_has_access before insert or update of user_id
  on public.responsibilities
  for each row execute function private.check_responsible_has_access();
create trigger prevent_company_change before update on public.responsibilities
  for each row execute function private.prevent_company_change();
create trigger set_updated_at before update on public.responsibilities
  for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.responsibilities
  for each row execute function private.audit_row('company_id', 'id');

revoke all on public.responsibilities from anon, authenticated;
grant select, insert, update, delete on public.responsibilities to authenticated;

alter table public.responsibilities enable row level security;

create policy responsibilities_read on public.responsibilities
  for select to authenticated using (private.can_access_company(company_id));
create policy responsibilities_write on public.responsibilities
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());

-- Company Admins can't read other admins' profiles, but they may see who is
-- responsible in their own companies: name and email of those admins only.
create function public.company_responsibilities(p_company_id uuid)
returns table (
  id          uuid,
  area        public.responsibility_area,
  custom_name text,
  notes       text,
  user_id     uuid,
  full_name   text,
  email       text,
  has_access  boolean
)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.area, r.custom_name::text, r.notes, r.user_id, p.full_name, p.email,
         p.deactivated_at is null and (
           exists (select 1 from public.head_admins h where h.user_id = r.user_id)
           or exists (select 1 from public.company_admins c
                      where c.user_id = r.user_id and c.company_id = r.company_id)
         )
  from public.responsibilities r
  join public.profiles p on p.id = r.user_id
  where r.company_id = p_company_id
    and private.can_access_company(p_company_id)
$$;
revoke execute on function public.company_responsibilities(uuid) from public, anon;
grant execute on function public.company_responsibilities(uuid) to authenticated;
