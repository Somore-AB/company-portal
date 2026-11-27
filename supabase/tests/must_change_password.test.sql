-- A session whose account still has a temporary password gets no data, even with
-- two-step login; once the flag is cleared, normal access applies.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test');
insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');
insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');

create function pg_temp.act_as(uid uuid, must_change jsonb) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
                      'app_metadata', coalesce(must_change, '{}'::jsonb))::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

select pg_temp.act_as('10000000-0000-4000-8000-000000000003', '{"must_change_password": true}');
select is_empty('select * from public.companies', 'temporary password: no companies, even with aal2');
select is_empty('select * from public.company_admins', 'temporary password: not even own role rows');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', '{"must_change_password": true}');
select is_empty('select * from public.audit_log', 'temporary password: a head admin gets nothing either');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', '{"must_change_password": false}');
select isnt_empty('select * from public.companies', 'after the password change: normal access');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', null);
select isnt_empty('select * from public.companies', 'accounts without the flag are unaffected');

select * from finish();
rollback;
