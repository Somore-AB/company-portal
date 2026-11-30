-- Responsibilities: cross-company isolation, Head Admin-only writes, one admin per
-- area, and the responsible admin must have access to the company.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- Fixtures (as postgres)

insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test', '{"full_name": "Hanna Head"}'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test', '{"full_name": "Anna Admin"}'),
  ('10000000-0000-4000-8000-000000000004', 'admin-b@example.test', '{"full_name": "Bo Admin"}');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a'),
  ('20000000-0000-4000-8000-00000000000b', 'Company B', 'test-b');

insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000b');

insert into public.responsibilities (id, company_id, area, user_id) values
  ('50000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'vehicles',
   '10000000-0000-4000-8000-000000000003'),
  ('50000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'vehicles',
   '10000000-0000-4000-8000-000000000004');

create function pg_temp.act_as(uid uuid, aal text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Anonymous and aal1

set local role anon;
select throws_ok('select * from public.responsibilities', '42501', null, 'anon cannot read responsibilities');
select throws_ok(
  $$ select * from public.company_responsibilities('20000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'anon cannot call company_responsibilities');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.responsibilities', 'aal1: no responsibilities');
select is_empty(
  $$ select * from public.company_responsibilities('20000000-0000-4000-8000-00000000000a') $$,
  'aal1: company_responsibilities returns nothing');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select results_eq('select id from public.responsibilities',
  $$ values ('50000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own company''s rows');
select results_eq(
  $$ select full_name, email, has_access
     from public.company_responsibilities('20000000-0000-4000-8000-00000000000a') $$,
  $$ values ('Anna Admin'::text, 'admin-a@example.test'::text, true) $$,
  'company admin sees name and email of the responsible admin in own company');
select is_empty(
  $$ select * from public.company_responsibilities('20000000-0000-4000-8000-00000000000b') $$,
  'company admin gets nothing for another company');
select is_empty(
  $$ select * from public.profiles where id = '10000000-0000-4000-8000-000000000004' $$,
  'company admin still cannot read other admins'' profiles directly');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'tools', '10000000-0000-4000-8000-000000000003') $$,
  '42501', null, 'company admin cannot add a responsibility, even in own company');
select is_empty(
  $$ update public.responsibilities set notes = 'x' where id = '50000000-0000-4000-8000-00000000000a' returning id $$,
  'company admin cannot update a responsibility');
select is_empty(
  $$ delete from public.responsibilities where id = '50000000-0000-4000-8000-00000000000a' returning id $$,
  'company admin cannot delete a responsibility');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select set_eq('select id from public.responsibilities',
  $$ values ('50000000-0000-4000-8000-00000000000a'::uuid), ('50000000-0000-4000-8000-00000000000b'::uuid) $$,
  'head admin sees all companies');
select lives_ok(
  $$ insert into public.responsibilities (company_id, area, custom_name, user_id, notes)
     values ('20000000-0000-4000-8000-00000000000a', 'other', 'Hemsida', '10000000-0000-4000-8000-000000000003',
             'Domän och webbhotell') $$,
  'head admin adds a custom area');
select lives_ok(
  $$ insert into public.responsibilities (company_id, area, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'tools', '10000000-0000-4000-8000-000000000001') $$,
  'a head admin may be responsible in any company');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'vehicles', '10000000-0000-4000-8000-000000000001') $$,
  '23505', null, 'one admin per area');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, custom_name, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'other', 'HEMSIDA', '10000000-0000-4000-8000-000000000001') $$,
  '23505', null, 'custom area names are unique per company, ignoring case');
select lives_ok(
  $$ insert into public.responsibilities (company_id, area, custom_name, user_id)
     values ('20000000-0000-4000-8000-00000000000b', 'other', 'Hemsida', '10000000-0000-4000-8000-000000000004') $$,
  'the same custom area may exist in another company');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'phones', '10000000-0000-4000-8000-000000000004') $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot make an admin of another company responsible');
select throws_ok(
  $$ update public.responsibilities set user_id = '10000000-0000-4000-8000-000000000004'
     where id = '50000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot switch to an admin without access');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'other', '10000000-0000-4000-8000-000000000003') $$,
  '23514', null, 'a custom area needs a name');
select throws_ok(
  $$ insert into public.responsibilities (company_id, area, custom_name, user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'phones', 'Mobiler', '10000000-0000-4000-8000-000000000003') $$,
  '23514', null, 'a fixed area has no custom name');
select throws_ok(
  $$ update public.responsibilities set company_id = '20000000-0000-4000-8000-00000000000b'
     where id = '50000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'company_id cannot be changed', 'a responsibility cannot be moved to another company');
select lives_ok(
  $$ update public.responsibilities set notes = 'Leasingavtal och service'
     where id = '50000000-0000-4000-8000-00000000000a' $$,
  'head admin updates a note');

reset role;
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'responsibilities' and record_id = '50000000-0000-4000-8000-00000000000a'
     and action = 'update' and actor_id = '10000000-0000-4000-8000-000000000001'),
  1, 'changes are written to the audit log with the actor');

-- Losing access later keeps the row but flags it.
delete from public.company_admins where user_id = '10000000-0000-4000-8000-000000000003';
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select results_eq(
  $$ select has_access from public.company_responsibilities('20000000-0000-4000-8000-00000000000a')
     where id = '50000000-0000-4000-8000-00000000000a' $$,
  $$ values (false) $$,
  'an admin who lost access is flagged');

reset role;
update public.profiles set deactivated_at = now() where id = '10000000-0000-4000-8000-000000000004';
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select results_eq(
  $$ select has_access from public.company_responsibilities('20000000-0000-4000-8000-00000000000b')
     where id = '50000000-0000-4000-8000-00000000000b' $$,
  $$ values (false) $$,
  'a deactivated admin is flagged');
select results_eq(
  $$ select count(*)::int from public.company_responsibilities('20000000-0000-4000-8000-00000000000a') $$,
  $$ values (3) $$,
  'head admin gets every area of a company');

select * from finish();
rollback;
