-- Admin pages: deactivating users and renaming them.

alter table public.profiles add column deactivated_at timestamptz;

-- Head Admins may rename and (de)activate other admins, so the change is audited
-- with the right actor. Nobody edits their own profile here, and email stays
-- owned by Supabase Auth.
grant update (full_name, deactivated_at) on public.profiles to authenticated;

create policy profiles_update on public.profiles
  for update to authenticated
  using (private.is_head_admin() and id <> (select auth.uid()))
  with check (private.is_head_admin() and id <> (select auth.uid()));
