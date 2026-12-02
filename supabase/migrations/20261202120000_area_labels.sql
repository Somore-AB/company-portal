-- Custom display names for the fixed areas (Anställda and the modules), e.g.
-- "IT-utrustning" → "Datorer". Global like the software catalog: one name per area
-- for all companies. No row = the built-in Swedish name.

create table public.area_labels (
  area       public.responsibility_area primary key check (area <> 'other'),
  label      text collate "sv-SE-x-icu" not null check (length(trim(label)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.area_labels
  for each row execute function private.set_updated_at();
create trigger audit after insert or update or delete on public.area_labels
  for each row execute function private.audit_row('', 'area');

revoke all on public.area_labels from anon, authenticated;
grant select, insert, update, delete on public.area_labels to authenticated;

alter table public.area_labels enable row level security;

create policy area_labels_read on public.area_labels
  for select to authenticated using (private.is_admin());
create policy area_labels_write on public.area_labels
  for all to authenticated
  using (private.is_head_admin()) with check (private.is_head_admin());
