-- The order of areas, set by a Head Admin with ▲/▼ in Ansvariga. Used for the
-- Ansvariga list, the Översikt list and the company tabs. Global, like area_labels.
-- area_key is a fixed area ('vehicles', 'employees', …) or 'custom:<lower-cased name>'
-- for a custom area. Areas without a row follow, in their built-in order.

create table public.area_positions (
  area_key   text primary key check (length(area_key) between 1 and 120),
  position   integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.area_positions
  for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.area_positions
  for each row execute function private.audit_row('', 'area_key');

revoke all on public.area_positions from anon, authenticated;
grant select, insert, update, delete on public.area_positions to authenticated;

alter table public.area_positions enable row level security;

create policy area_positions_read on public.area_positions
  for select to authenticated using (private.is_admin());
create policy area_positions_write on public.area_positions
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());
