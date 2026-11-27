-- Accounts are created by Head Admins with a temporary password (no email). Until
-- the person has chosen their own password, their session gets no data at all.
-- The flag lives in app_metadata, which only the server (secret key) can change,
-- so the user can't clear it themselves. Every policy goes through this function.
create or replace function private.is_mfa_session() returns boolean
language sql stable set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
     and coalesce((auth.jwt() -> 'app_metadata' ->> 'must_change_password') <> 'true', true)
$$;
