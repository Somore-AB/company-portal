-- Phase 1 acceptance: anonymous and aal1 sessions see nothing, company isolation,
-- role-table protection, Head Admin access, and an immutable audit log.
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

-- Fixtures (as postgres)

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'head2@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test'),
  ('10000000-0000-4000-8000-000000000004', 'outsider@example.test');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a'),
  ('20000000-0000-4000-8000-00000000000b', 'Company B', 'test-b');

insert into public.company_modules (company_id, module) values
  ('20000000-0000-4000-8000-00000000000a', 'tools'),
  ('20000000-0000-4000-8000-00000000000b', 'tools');

insert into public.head_admins (user_id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');

insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');

create function pg_temp.act_as(uid uuid, aal text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Anonymous: no access at all

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok('select * from public.companies', '42501', null, 'anon cannot read companies');
select throws_ok('select * from public.company_modules', '42501', null, 'anon cannot read company_modules');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.head_admins', '42501', null, 'anon cannot read head_admins');
select throws_ok('select * from public.company_admins', '42501', null, 'anon cannot read company_admins');
select throws_ok('select * from public.audit_log', '42501', null, 'anon cannot read audit_log');

-- aal1 (password only) Head Admin: no rows

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal1');

select is_empty('select * from public.companies', 'aal1: no companies');
select is_empty('select * from public.company_modules', 'aal1: no company_modules');
select is_empty('select * from public.profiles', 'aal1: no profiles, not even own');
select is_empty('select * from public.head_admins', 'aal1: no head_admins, not even own');
select is_empty('select * from public.company_admins', 'aal1: no company_admins');
select is_empty('select * from public.audit_log', 'aal1: no audit_log');
select throws_ok(
  $$ insert into public.companies (name, org_number) values ('X', 'test-x') $$,
  '42501', null, 'aal1: cannot insert companies'
);

-- Company Admin of A (aal2)

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select results_eq(
  'select id from public.companies',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$,
  'company admin sees only own company'
);
select is_empty(
  $$ select * from public.company_modules where company_id <> '20000000-0000-4000-8000-00000000000a' $$,
  'company admin sees no other company''s modules'
);
select isnt_empty(
  $$ select * from public.company_modules where company_id = '20000000-0000-4000-8000-00000000000a' $$,
  'company admin sees own company''s modules'
);
select throws_ok(
  $$ insert into public.company_modules (company_id, module) values ('20000000-0000-4000-8000-00000000000b', 'keys') $$,
  '42501', null, 'company admin cannot add modules to another company'
);
select throws_ok(
  $$ insert into public.company_modules (company_id, module) values ('20000000-0000-4000-8000-00000000000a', 'keys') $$,
  '42501', null, 'company admin cannot change own company''s modules'
);
select is_empty(
  $$ update public.companies set name = 'Hacked' where id = '20000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot update another company'
);
select is_empty(
  $$ update public.companies set name = 'Hacked' where id = '20000000-0000-4000-8000-00000000000a' returning id $$,
  'company admin cannot update own company record'
);
select is_empty(
  'delete from public.company_modules returning company_id',
  'company admin cannot delete modules'
);
select results_eq(
  'select id from public.profiles',
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid) $$,
  'company admin sees only own profile'
);
select is_empty('select * from public.head_admins', 'company admin sees no head_admins');
select results_eq(
  'select company_id from public.company_admins',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$,
  'company admin sees only own assignment'
);
select throws_ok(
  $$ insert into public.company_admins (user_id, company_id)
     values ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000b') $$,
  '42501', null, 'company admin cannot assign self to another company'
);
select throws_ok(
  $$ insert into public.company_admins (user_id, company_id)
     values ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'company admin cannot grant company admin'
);
select throws_ok(
  $$ insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000003') $$,
  '42501', null, 'company admin cannot make self head admin'
);
select is_empty(
  'delete from public.company_admins returning user_id',
  'company admin cannot delete role rows'
);
select throws_ok(
  $$ update public.company_admins set company_id = '20000000-0000-4000-8000-00000000000b' $$,
  '42501', null, 'role rows cannot be updated'
);
select is_empty('select * from public.audit_log', 'company admin cannot read audit_log');

-- Head Admin (aal2)

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select set_eq(
  $$ select id from public.companies
     where id in ('20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b') $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid), ('20000000-0000-4000-8000-00000000000b'::uuid) $$,
  'head admin sees all companies'
);
select set_eq(
  $$ select id from public.profiles where id::text like '10000000-%' $$,
  $$ values ('10000000-0000-4000-8000-000000000001'::uuid), ('10000000-0000-4000-8000-000000000002'::uuid),
            ('10000000-0000-4000-8000-000000000003'::uuid), ('10000000-0000-4000-8000-000000000004'::uuid) $$,
  'head admin sees all profiles (created by the auth.users trigger)'
);
select lives_ok(
  $$ insert into public.company_modules (company_id, module) values ('20000000-0000-4000-8000-00000000000b', 'keys') $$,
  'head admin can enable a module for any company'
);
select isnt_empty(
  $$ update public.companies set name = 'Company B2' where id = '20000000-0000-4000-8000-00000000000b' returning id $$,
  'head admin can update any company'
);
select lives_ok(
  $$ insert into public.company_admins (user_id, company_id)
     values ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000b') $$,
  'head admin can grant company admin'
);
select isnt_empty(
  $$ delete from public.company_admins where user_id = '10000000-0000-4000-8000-000000000004' returning user_id $$,
  'head admin can revoke company admin'
);
select lives_ok(
  $$ insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000004') $$,
  'head admin can grant head admin'
);
select throws_ok(
  $$ insert into public.company_admins (user_id, company_id)
     values ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'head admin cannot change own company assignment'
);
select is_empty(
  $$ delete from public.head_admins where user_id = '10000000-0000-4000-8000-000000000001' returning user_id $$,
  'head admin cannot remove own head admin role'
);
select set_eq(
  $$ select user_id from public.head_admins where user_id::text like '10000000-%' $$,
  $$ values ('10000000-0000-4000-8000-000000000001'::uuid), ('10000000-0000-4000-8000-000000000002'::uuid),
            ('10000000-0000-4000-8000-000000000004'::uuid) $$,
  'head admin sees all head admins'
);
select isnt_empty('select * from public.audit_log', 'head admin can read audit_log');

-- Audit log: rows are written, with actor, and cannot be changed

reset role;

select results_eq(
  $$ select action, actor_id from public.audit_log
     where table_name = 'company_modules' and record_id = 'keys'
       and company_id = '20000000-0000-4000-8000-00000000000b' $$,
  $$ values ('insert'::text, '10000000-0000-4000-8000-000000000001'::uuid) $$,
  'insert is audited with actor and company'
);
select results_eq(
  $$ select old_data ->> 'name', new_data ->> 'name' from public.audit_log
     where table_name = 'companies' and action = 'update'
       and record_id = '20000000-0000-4000-8000-00000000000b' $$,
  $$ values ('Company B'::text, 'Company B2'::text) $$,
  'update is audited with old and new data'
);
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'company_admins' and action = 'delete'
       and record_id = '10000000-0000-4000-8000-000000000004'
       and actor_id = '10000000-0000-4000-8000-000000000001' $$,
  'delete is audited'
);

select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select throws_ok($$ update public.audit_log set action = 'delete' $$, '42501', null, 'head admin cannot update audit_log');
select throws_ok('delete from public.audit_log', '42501', null, 'head admin cannot delete audit_log');
select throws_ok(
  $$ insert into public.audit_log (action, table_name) values ('insert', 'fake') $$,
  '42501', null, 'head admin cannot insert into audit_log'
);

reset role;
set local role service_role;
select throws_ok($$ update public.audit_log set action = 'delete' $$, '42501', null, 'secret key cannot update audit_log');
select throws_ok('delete from public.audit_log', '42501', null, 'secret key cannot delete audit_log');
select throws_ok('truncate public.audit_log', '42501', null, 'secret key cannot truncate audit_log');

-- Lock-out protection

reset role;
select throws_ok('delete from public.head_admins', 'P0001', 'Cannot remove the last Head Admin',
  'the last head admin cannot be removed');

select * from finish();
rollback;
