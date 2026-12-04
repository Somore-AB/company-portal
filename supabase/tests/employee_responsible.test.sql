-- Responsible admin of an employee: only admins with access to the company can be
-- chosen, and company_admin_contacts() is scoped to companies the caller can access.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Fixtures (as postgres)

insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test', '{"full_name": "Hanna Head"}'),
  ('10000000-0000-4000-8000-000000000002', 'old-head@example.test', '{"full_name": "Olle Head"}'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test', '{"full_name": "Anna Admin"}'),
  ('10000000-0000-4000-8000-000000000004', 'admin-b@example.test', '{"full_name": "Bo Admin"}');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a'),
  ('20000000-0000-4000-8000-00000000000b', 'Company B', 'test-b');

insert into public.head_admins (user_id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');
update public.profiles set deactivated_at = now() where id = '10000000-0000-4000-8000-000000000002';
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000b');

insert into public.employees (id, company_id, employee_number, first_name, last_name) values
  ('30000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'A-1', 'Eva', 'Ek');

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
select throws_ok(
  $$ select * from public.company_admin_contacts('20000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'anon cannot call company_admin_contacts');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty(
  $$ select * from public.company_admin_contacts('20000000-0000-4000-8000-00000000000a') $$,
  'aal1: company_admin_contacts returns nothing');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select set_eq(
  $$ select full_name, email, has_access
     from public.company_admin_contacts('20000000-0000-4000-8000-00000000000a') $$,
  $$ values ('Hanna Head'::text, 'head@example.test'::text, true),
            ('Anna Admin'::text, 'admin-a@example.test'::text, true) $$,
  'company admin sees active head admins and own company''s admins, not deactivated or other companies'' admins');
select is_empty(
  $$ select * from public.company_admin_contacts('20000000-0000-4000-8000-00000000000b') $$,
  'company admin gets nothing for another company');
select is_empty(
  $$ select * from public.profiles where id = '10000000-0000-4000-8000-000000000001' $$,
  'company admin still cannot read other admins'' profiles directly');
select lives_ok(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-000000000003'
     where id = '30000000-0000-4000-8000-00000000000a' $$,
  'company admin makes an own company admin responsible');
select lives_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, responsible_user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'A-2', 'Per', 'Al', '10000000-0000-4000-8000-000000000001') $$,
  'a head admin may be responsible in any company');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, responsible_user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'A-3', 'Ida', 'Lind', '10000000-0000-4000-8000-000000000004') $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot make an admin of another company responsible');
select throws_ok(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-000000000004'
     where id = '30000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot switch to an admin without access');
select throws_ok(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-000000000002'
     where id = '30000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot choose a deactivated head admin');
select throws_ok(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-0000000000ff'
     where id = '30000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'responsible admin has no access to the company',
  'cannot choose a user that does not exist');

-- Company Admin of B

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000004', 'aal2');
select is_empty(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-000000000004'
     where id = '30000000-0000-4000-8000-00000000000a' returning id $$,
  'company admin of B cannot change an employee in A');

reset role;
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'employees' and record_id = '30000000-0000-4000-8000-00000000000a'
     and action = 'update' and actor_id = '10000000-0000-4000-8000-000000000003'),
  1, 'the change is written to the audit log with the actor');

-- Losing access later keeps the link but flags it; other edits still work.
delete from public.company_admins where user_id = '10000000-0000-4000-8000-000000000003';
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select results_eq(
  $$ select has_access from public.company_admin_contacts('20000000-0000-4000-8000-00000000000a')
     where user_id = '10000000-0000-4000-8000-000000000003' $$,
  $$ values (false) $$,
  'a responsible admin who lost access is still listed, flagged');
select lives_ok(
  $$ update public.employees set responsible_user_id = '10000000-0000-4000-8000-000000000003', notes = 'x'
     where id = '30000000-0000-4000-8000-00000000000a' $$,
  'other edits work while the responsible admin has lost access');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, responsible_user_id)
     values ('20000000-0000-4000-8000-00000000000a', 'A-4', 'Ola', 'Berg', '10000000-0000-4000-8000-000000000003') $$,
  'P0001', 'responsible admin has no access to the company',
  'an admin who lost access cannot be chosen again');

-- Deleting the admin clears the link.
reset role;
delete from auth.users where id = '10000000-0000-4000-8000-000000000003';
select is(
  (select responsible_user_id from public.employees where id = '30000000-0000-4000-8000-00000000000a'),
  null, 'deleting the admin clears the responsible admin');

select * from finish();
rollback;
