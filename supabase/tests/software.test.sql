-- Phase 4 acceptance: seat limits enforced by the database, no seats on
-- company-wide subscriptions, catalog read-only for Company Admins, isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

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
  ('40000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-00000000000a', 'E-1', 'A1', 'A', null),
  ('40000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'E-2', 'A2', 'A', null),
  ('40000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-00000000000a', 'E-3', 'A3', 'A', null),
  ('40000000-0000-4000-8000-0000000000a9', '20000000-0000-4000-8000-00000000000a', 'E-9', 'Arkiv', 'A', now()),
  ('40000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', 'E-1', 'B1', 'B', null);

insert into public.software_catalog (id, name, vendor) values
  ('60000000-0000-4000-8000-000000000001', 'Office Suite', 'Vendor');

insert into public.software_subscriptions (id, company_id, software_id, licensing_model, total_seats, status) values
  ('70000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'per_seat', 2, 'active'),
  ('70000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'per_seat', 5, 'active'),
  ('70000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'company_wide', null, 'active'),
  ('70000000-0000-4000-8000-0000000000a4', '20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'per_seat', 5, 'cancelled'),
  ('70000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-000000000001', 'per_seat', 5, 'active');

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
select throws_ok('select * from public.software_catalog', '42501', null, 'anon cannot read the catalog');
select throws_ok('select * from public.software_subscriptions', '42501', null, 'anon cannot read subscriptions');
select throws_ok('select * from public.software_subscription_seats', '42501', null, 'anon cannot read seat counts');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.software_catalog', 'aal1: no catalog');
select is_empty('select * from public.software_subscriptions', 'aal1: no subscriptions');
select is_empty('select * from public.software_assignments', 'aal1: no assignments');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select isnt_empty('select * from public.software_catalog', 'company admin can read the catalog');
select throws_ok(
  $$ insert into public.software_catalog (name) values ('Rogue') $$,
  '42501', null, 'company admin cannot add to the catalog');
select is_empty(
  $$ update public.software_catalog set name = 'Hacked' returning id $$,
  'company admin cannot change the catalog');
select throws_ok(
  $$ insert into public.software_catalog (name, website) values ('Bad', 'javascript:alert(1)') $$,
  '42501', null, 'catalog writes are refused before content checks for company admins');
select set_eq('select distinct company_id from public.software_subscriptions',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own subscriptions');
select throws_ok(
  $$ insert into public.software_subscriptions (company_id, software_id, licensing_model, total_seats)
     values ('20000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-000000000001', 'per_seat', 1) $$,
  '42501', null, 'cannot create subscriptions in another company');
select throws_ok(
  $$ insert into public.software_subscriptions (company_id, software_id, licensing_model)
     values ('20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'per_seat') $$,
  '23514', null, 'per-seat subscriptions need a seat count');
select throws_ok(
  $$ insert into public.software_subscriptions (company_id, software_id, licensing_model, total_seats)
     values ('20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000001', 'company_wide', 3) $$,
  '23514', null, 'company-wide subscriptions have no seat count');

-- Seats
select lives_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a1') $$,
  'assign seat 1 of 2');
select lives_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a2') $$,
  'assign seat 2 of 2');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a3') $$,
  'P0001', null, 'cannot exceed total_seats');
select results_eq(
  $$ select used_seats, available_seats from public.software_subscription_seats
     where subscription_id = '70000000-0000-4000-8000-0000000000a1' $$,
  $$ values (2, 0) $$, 'seat view shows 2 used, 0 available');
select lives_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000a1') $$,
  'assign on another subscription');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000a1') $$,
  '23505', null, 'an employee cannot hold the same licence twice');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a3', '40000000-0000-4000-8000-0000000000a1') $$,
  'P0001', null, 'company-wide subscriptions have no seat assignments');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a4', '40000000-0000-4000-8000-0000000000a1') $$,
  'P0001', null, 'cancelled subscriptions cannot get new seats');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000a9') $$,
  'P0001', null, 'archived employees cannot get seats');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000b1') $$,
  '23503', null, 'cannot assign to another company''s employee');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000b', '70000000-0000-4000-8000-0000000000b1', '40000000-0000-4000-8000-0000000000b1') $$,
  '42501', null, 'cannot assign in another company');

-- Subscription changes that would break the seat rules
select throws_ok(
  $$ update public.software_subscriptions set total_seats = 1 where id = '70000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'total_seats cannot go below seats in use');
select throws_ok(
  $$ update public.software_subscriptions set licensing_model = 'company_wide', total_seats = null
     where id = '70000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'cannot switch to company-wide while seats are assigned');
select throws_ok(
  $$ update public.software_subscriptions set status = 'cancelled' where id = '70000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'cannot cancel while seats are assigned');

-- Unassign frees a seat
select lives_ok(
  $$ update public.software_assignments set unassigned_at = now()
     where subscription_id = '70000000-0000-4000-8000-0000000000a1'
       and employee_id = '40000000-0000-4000-8000-0000000000a2' $$,
  'unassign a seat');
select results_eq(
  $$ select unassigned_by, unassigned_at is not null from public.software_assignments
     where subscription_id = '70000000-0000-4000-8000-0000000000a1'
       and employee_id = '40000000-0000-4000-8000-0000000000a2' $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid, true) $$, 'unassigned_by and time set by the database');
select results_eq(
  $$ select available_seats from public.software_subscription_seats
     where subscription_id = '70000000-0000-4000-8000-0000000000a1' $$,
  $$ values (1) $$, 'one seat is available again');
select lives_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a3') $$,
  'the freed seat can be assigned');
select throws_ok(
  $$ update public.software_assignments set unassigned_at = now()
     where employee_id = '40000000-0000-4000-8000-0000000000a2' $$,
  'P0001', null, 'an ended assignment cannot be changed');
select throws_ok(
  $$ update public.software_assignments set assigned_at = now() - interval '1 year' $$,
  '42501', null, 'assigned_at cannot be changed');
select throws_ok('delete from public.software_assignments', '42501', null, 'assignments cannot be deleted');
select throws_ok('delete from public.software_subscriptions', '42501', null, 'subscriptions cannot be deleted');
select is_empty(
  $$ select 1 from public.software_subscription_seats where company_id = '20000000-0000-4000-8000-00000000000b' $$,
  'the seat view applies RLS (no other company rows)');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select lives_ok(
  $$ insert into public.software_catalog (name, vendor, website) values ('Design Tool', 'V', 'https://example.test') $$,
  'head admin can add to the catalog');
select throws_ok(
  $$ insert into public.software_catalog (name, website) values ('Bad link', 'javascript:alert(1)') $$,
  '23514', null, 'catalog websites must be https links');
select set_eq(
  $$ select distinct company_id from public.software_subscriptions $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid), ('20000000-0000-4000-8000-00000000000b'::uuid) $$,
  'head admin sees subscriptions of all companies');
select throws_ok(
  $$ insert into public.software_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000b', '70000000-0000-4000-8000-0000000000b1', '40000000-0000-4000-8000-0000000000a1') $$,
  '23503', null, 'even a head admin cannot assign across companies');

-- Audit

reset role;
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'software_assignments' and action = 'insert'
       and company_id = '20000000-0000-4000-8000-00000000000a'
       and actor_id = '10000000-0000-4000-8000-000000000003' $$,
  'seat assignment is audited with actor and company');
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'software_catalog' and action = 'insert'
       and company_id is null and actor_id = '10000000-0000-4000-8000-000000000001' $$,
  'catalog changes are audited without a company');

select * from finish();
rollback;
