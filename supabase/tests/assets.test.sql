-- Phase 3 acceptance: isolation for assets and assignments, one active assignment
-- per asset, status kept in sync by the database, and immutable loan history.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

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

insert into public.employees (id, company_id, employee_number, first_name, last_name, archived_at) values
  ('40000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'E-1', 'Anna', 'A', null),
  ('40000000-0000-4000-8000-0000000000a9', '20000000-0000-4000-8000-00000000000a', 'E-9', 'Arkiv', 'A', now()),
  ('40000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'E-1', 'Bertil', 'B', null);

insert into public.assets (id, company_id, asset_tag, asset_type, name, status) values
  ('50000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-00000000000a', 'A-1', 'computer', 'Laptop A1', 'in_stock'),
  ('50000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'A-2', 'tool', 'Borrmaskin A2', 'in_stock'),
  ('50000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-00000000000a', 'A-3', 'key', 'Nyckel A3', 'retired'),
  ('50000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', 'A-1', 'computer', 'Laptop B1', 'in_stock');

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
select throws_ok('select * from public.assets', '42501', null, 'anon cannot read assets');
select throws_ok('select * from public.asset_assignments', '42501', null, 'anon cannot read assignments');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.assets', 'aal1: no assets');
select is_empty('select * from public.asset_assignments', 'aal1: no assignments');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select set_eq('select company_id from public.assets',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own assets');
select throws_ok(
  $$ insert into public.assets (company_id, asset_tag, asset_type, name)
     values ('20000000-0000-4000-8000-00000000000b', 'X-1', 'tool', 'X') $$,
  '42501', null, 'company admin cannot create assets in another company');
select is_empty(
  $$ update public.assets set name = 'Hacked' where id = '50000000-0000-4000-8000-0000000000b1' returning id $$,
  'company admin cannot update another company''s asset');
select throws_ok('delete from public.assets', '42501', null, 'assets cannot be deleted (archive only)');
select throws_ok(
  $$ insert into public.assets (company_id, asset_tag, asset_type, name, status)
     values ('20000000-0000-4000-8000-00000000000a', 'A-9', 'tool', 'X', 'assigned') $$,
  'P0001', null, 'status assigned cannot be set without an assignment');
select throws_ok(
  $$ insert into public.assets (company_id, asset_tag, asset_type, name)
     values ('20000000-0000-4000-8000-00000000000a', 'A-1', 'tool', 'Dup') $$,
  '23505', null, 'asset tag is unique within a company');

-- Assign
select lives_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id, notes)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a1',
             '40000000-0000-4000-8000-00000000000a', 'Ny dator') $$,
  'company admin assigns an asset to an employee');
select results_eq(
  $$ select status::text from public.assets where id = '50000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('assigned') $$, 'assigning sets the asset status to assigned');
select results_eq(
  $$ select assigned_by from public.asset_assignments where asset_id = '50000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid) $$, 'assigned_by is set to the caller by the database');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a1',
             '40000000-0000-4000-8000-00000000000a') $$,
  'P0001', null, 'an assigned asset cannot be assigned again');
select ok(
  (select indexdef like 'CREATE UNIQUE INDEX%(asset_id) WHERE (returned_at IS NULL)'
   from pg_indexes where indexname = 'asset_assignments_one_active_idx'),
  'a partial unique index guarantees one active assignment per asset');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000b1',
             '40000000-0000-4000-8000-00000000000a') $$,
  'P0001', null, 'cannot assign another company''s asset');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000b', '50000000-0000-4000-8000-0000000000b1',
             '40000000-0000-4000-8000-00000000000b') $$,
  '42501', null, 'cannot create assignments in another company');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a2',
             '40000000-0000-4000-8000-00000000000b') $$,
  '23503', null, 'cannot assign to another company''s employee');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a2',
             '40000000-0000-4000-8000-0000000000a9') $$,
  'P0001', null, 'cannot assign to an archived employee');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a3',
             '40000000-0000-4000-8000-00000000000a') $$,
  'P0001', null, 'cannot assign a retired asset');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id, assigned_by)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a2',
             '40000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'assigned_by cannot be supplied by the client');

-- Status and history protection while assigned
select throws_ok(
  $$ update public.assets set status = 'in_stock' where id = '50000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'status of an assigned asset cannot be changed directly');
select throws_ok(
  $$ update public.assets set archived_at = now() where id = '50000000-0000-4000-8000-0000000000a1' $$,
  '23514', null, 'an assigned asset cannot be archived');
select throws_ok(
  $$ update public.asset_assignments set employee_id = '40000000-0000-4000-8000-00000000000a' $$,
  '42501', null, 'assignment employee cannot be changed');
select throws_ok(
  $$ update public.asset_assignments set returned_at = now() - interval '1 year' $$,
  '42501', null, 'returned_at cannot be set by the client');
select throws_ok('delete from public.asset_assignments', '42501', null, 'assignments cannot be deleted');

-- Return
select lives_ok(
  $$ update public.asset_assignments set return_status = 'in_repair'
     where asset_id = '50000000-0000-4000-8000-0000000000a1' and returned_at is null $$,
  'company admin returns the asset');
select results_eq(
  $$ select status::text from public.assets where id = '50000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('in_repair') $$, 'returning sets the asset status to the return condition');
select results_eq(
  $$ select returned_by, returned_at is not null from public.asset_assignments
     where asset_id = '50000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid, true) $$, 'returned_by and returned_at are set by the database');
select throws_ok(
  $$ update public.asset_assignments set notes = 'changed'
     where asset_id = '50000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'a returned assignment cannot be changed');
select lives_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-0000000000a2',
             '40000000-0000-4000-8000-00000000000a') $$,
  'assign another asset');
select throws_ok(
  $$ update public.asset_assignments set return_status = 'retired'
     where asset_id = '50000000-0000-4000-8000-0000000000a2' $$,
  '23514', null, 'return condition must be in stock, in repair or lost');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select set_eq(
  $$ select id from public.assets where asset_tag = 'A-1' $$,
  $$ values ('50000000-0000-4000-8000-0000000000a1'::uuid), ('50000000-0000-4000-8000-0000000000b1'::uuid) $$,
  'head admin sees assets of all companies');
select throws_ok(
  $$ insert into public.asset_assignments (company_id, asset_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000b', '50000000-0000-4000-8000-0000000000b1',
             '40000000-0000-4000-8000-00000000000a') $$,
  '23503', null, 'even a head admin cannot assign across companies');
select throws_ok(
  $$ update public.asset_assignments set company_id = '20000000-0000-4000-8000-00000000000b' $$,
  '42501', null, 'assignment company cannot be changed');

-- Audit

reset role;
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'asset_assignments' and action = 'insert'
       and company_id = '20000000-0000-4000-8000-00000000000a'
       and actor_id = '10000000-0000-4000-8000-000000000003' $$,
  'assignment is audited with actor and company');
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'assets' and action = 'update'
       and record_id = '50000000-0000-4000-8000-0000000000a1'
       and old_data ->> 'status' = 'in_stock' and new_data ->> 'status' = 'assigned' $$,
  'status sync on the asset is audited');

select * from finish();
rollback;
