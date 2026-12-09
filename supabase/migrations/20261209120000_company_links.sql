-- Links to the web tools a company uses (order systems, suppliers, admin centres),
-- grouped under a heading and shown on the company overview.

create table public.company_links (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies on delete restrict,
  group_name text collate "sv-SE-x-icu" not null check (length(trim(group_name)) between 1 and 50),
  name       text collate "sv-SE-x-icu" not null check (length(trim(name)) between 1 and 100),
  -- https only (no javascript: or data: links), and no user:password@ in the address.
  url        text not null check (length(url) <= 2000 and url ~ '^https://[^/?#@\s]+([/?#]\S*)?$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index company_links_name_key
  on public.company_links (company_id, lower(group_name), lower(name));

create trigger prevent_company_change before update on public.company_links
  for each row execute function private.prevent_company_change();
create trigger set_updated_at before update on public.company_links
  for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.company_links
  for each row execute function private.audit_row('company_id', 'id');

revoke all on public.company_links from anon, authenticated;
grant select, insert, update, delete on public.company_links to authenticated;

alter table public.company_links enable row level security;

create policy company_links_company_access on public.company_links
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));
