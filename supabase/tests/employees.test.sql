-- Phase 2 acceptance: cross-company isolation for departments and employees,
-- and links (department, manager) can never point to another company.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- Fixtures (as postgres)

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a'),
  ('20000000-0000-4000-8000-00000000000b', 'Company B', 'test-b');

insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');

insert into public.departments (id, company_id, name) values
  ('30000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Service'),
  ('30000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Service');

insert into public.employees (id, company_id, employee_number, first_name, last_name, department_id) values
  ('40000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'E-1', 'Anna', 'Andersson',
   '30000000-0000-4000-8000-00000000000a'),
  ('40000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'E-1', 'Bertil', 'Berg',
   '30000000-0000-4000-8000-00000000000b');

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
select throws_ok('select * from public.departments', '42501', null, 'anon cannot read departments');
select throws_ok('select * from public.employees', '42501', null, 'anon cannot read employees');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.departments', 'aal1: no departments');
select is_empty('select * from public.employees', 'aal1: no employees');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select results_eq('select id from public.departments',
  $$ values ('30000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own departments');
select results_eq('select id from public.employees',
  $$ values ('40000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own employees');
select throws_ok(
  $$ insert into public.departments (company_id, name) values ('20000000-0000-4000-8000-00000000000b', 'X') $$,
  '42501', null, 'company admin cannot create a department in another company');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name)
     values ('20000000-0000-4000-8000-00000000000b', 'E-9', 'X', 'Y') $$,
  '42501', null, 'company admin cannot create an employee in another company');
select is_empty(
  $$ update public.employees set first_name = 'Hacked' where id = '40000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot update another company''s employee');
select is_empty(
  $$ update public.departments set name = 'Hacked' where id = '30000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot update another company''s department');
select is_empty(
  $$ delete from public.departments where id = '30000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot delete another company''s department');

select lives_ok(
  $$ insert into public.employees (id, company_id, employee_number, first_name, last_name, department_id, manager_id)
     values ('40000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'E-2', 'Åsa', 'Öberg',
             '30000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-00000000000a') $$,
  'company admin creates an employee with same-company department and manager');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, department_id)
     values ('20000000-0000-4000-8000-00000000000a', 'E-3', 'X', 'Y', '30000000-0000-4000-8000-00000000000b') $$,
  '23503', null, 'employee cannot reference another company''s department');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, manager_id)
     values ('20000000-0000-4000-8000-00000000000a', 'E-3', 'X', 'Y', '40000000-0000-4000-8000-00000000000b') $$,
  '23503', null, 'employee cannot have a manager in another company');
select throws_ok(
  $$ update public.employees set department_id = '30000000-0000-4000-8000-00000000000b'
     where id = '40000000-0000-4000-8000-00000000000a' $$,
  '23503', null, 'existing employee cannot be moved to another company''s department');
select throws_ok(
  $$ update public.employees set company_id = '20000000-0000-4000-8000-00000000000b'
     where id = '40000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'company_id cannot be changed', 'company admin cannot move an employee to another company');
select throws_ok(
  $$ update public.employees set manager_id = id where id = '40000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'employee cannot be their own manager');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name)
     values ('20000000-0000-4000-8000-00000000000a', 'E-1', 'X', 'Y') $$,
  '23505', null, 'employee number is unique within a company');
select lives_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name)
     values ('20000000-0000-4000-8000-00000000000a', 'E-9', 'Zack', 'Zetterberg') $$,
  'employee numbers may repeat across companies (E-9 is free in A)');
select throws_ok(
  $$ insert into public.employees (company_id, employee_number, first_name, last_name, start_date, end_date)
     values ('20000000-0000-4000-8000-00000000000a', 'E-4', 'X', 'Y', '2026-02-01', '2026-01-01') $$,
  '23514', null, 'end date cannot be before start date');
select throws_ok('delete from public.employees', '42501', null, 'employees cannot be deleted (archive only)');

select results_eq(
  $$ select e.last_name collate "default" as name from public.employees e order by e.last_name $$,
  $$ values ('Andersson'), ('Zetterberg'), ('Öberg') $$,
  'names sort in Swedish order (å, ä, ö after z)');
select results_eq(
  $$ select search_text from public.employees where employee_number = 'E-2' $$,
  $$ values ('åsa öberg e-2 '::text) $$,
  'search_text is lower-cased with Swedish letters');

select lives_ok(
  $$ delete from public.departments where id = '30000000-0000-4000-8000-00000000000a' $$,
  'company admin deletes own department');
select is_empty(
  $$ select 1 from public.employees where department_id is not null $$,
  'deleting a department clears it on employees, keeping company_id');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select set_eq(
  $$ select id from public.employees where employee_number = 'E-1' $$,
  $$ values ('40000000-0000-4000-8000-00000000000a'::uuid), ('40000000-0000-4000-8000-00000000000b'::uuid) $$,
  'head admin sees employees of all companies');
select throws_ok(
  $$ update public.employees set department_id = '30000000-0000-4000-8000-00000000000b'
     where id = '40000000-0000-4000-8000-00000000000a' $$,
  '23503', null, 'even a head admin cannot link across companies');
select throws_ok(
  $$ update public.employees set company_id = '20000000-0000-4000-8000-00000000000a'
     where id = '40000000-0000-4000-8000-00000000000b' $$,
  'P0001', 'company_id cannot be changed', 'even a head admin cannot change company_id');
select throws_ok('delete from public.employees', '42501', null, 'head admin cannot delete employees either');

-- Audit

reset role;
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'employees' and action = 'insert'
       and record_id = '40000000-0000-4000-8000-0000000000a2'
       and company_id = '20000000-0000-4000-8000-00000000000a'
       and actor_id = '10000000-0000-4000-8000-000000000003' $$,
  'employee insert is audited with actor and company');
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'employees' and action = 'update'
       and old_data ->> 'department_id' = '30000000-0000-4000-8000-00000000000a'
       and new_data ->> 'department_id' is null $$,
  'department removal on employees is audited');
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'departments' and action = 'delete'
       and record_id = '30000000-0000-4000-8000-00000000000a' $$,
  'department delete is audited');

select * from finish();
rollback;
