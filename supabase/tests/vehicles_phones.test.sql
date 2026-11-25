-- Phase 5 acceptance: isolation and loan rules for vehicles and phone numbers,
-- the same guarantees as Phase 3 assets.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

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
  ('40000000-0000-4000-8000-0000000000a9', '20000000-0000-4000-8000-00000000000a', 'E-9', 'Arkiv', 'A', now()),
  ('40000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', 'E-1', 'B1', 'B', null);

insert into public.vehicles (id, company_id, registration_number, make) values
  ('80000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-00000000000a', 'abc 123', 'Volvo'),
  ('80000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'XYZ-789', 'Volkswagen'),
  ('80000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', 'ABC123', 'Toyota');

insert into public.phone_subscriptions (id, company_id, phone_number, operator, status) values
  ('90000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-00000000000a', '+46701234567', 'Telia', 'active'),
  ('90000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', '+46701234568', 'Telia', 'active'),
  ('90000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-00000000000a', '+46701234569', 'Telia', 'cancelled'),
  ('90000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-00000000000b', '+46701234567', 'Tele2', 'active');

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
select throws_ok('select * from public.vehicles', '42501', null, 'anon cannot read vehicles');
select throws_ok('select * from public.phone_subscriptions', '42501', null, 'anon cannot read phone subscriptions');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.vehicles', 'aal1: no vehicles');
select is_empty('select * from public.phone_subscriptions', 'aal1: no phone subscriptions');

-- Company Admin of A: vehicles

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select set_eq('select distinct company_id from public.vehicles',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own vehicles');
select results_eq(
  $$ select registration_number from public.vehicles where id = '80000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('ABC123'::text) $$, 'registration numbers are normalized to uppercase without spaces');
select throws_ok(
  $$ insert into public.vehicles (company_id, registration_number, make)
     values ('20000000-0000-4000-8000-00000000000a', 'abc-123', 'Dup') $$,
  '23505', null, 'registration number is unique within a company');
select throws_ok(
  $$ insert into public.vehicles (company_id, registration_number, make)
     values ('20000000-0000-4000-8000-00000000000b', 'NEW111', 'X') $$,
  '42501', null, 'cannot create vehicles in another company');
select throws_ok('delete from public.vehicles', '42501', null, 'vehicles cannot be deleted (archive only)');

select lives_ok(
  $$ insert into public.vehicle_assignments (company_id, vehicle_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a1') $$,
  'lend a vehicle to an employee');
select results_eq(
  $$ select status::text from public.vehicles where id = '80000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('assigned') $$, 'lending sets the vehicle status');
select throws_ok(
  $$ insert into public.vehicle_assignments (company_id, vehicle_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a2') $$,
  'P0001', null, 'a vehicle has one holder at a time');
select throws_ok(
  $$ update public.vehicles set status = 'in_stock' where id = '80000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'status of a lent-out vehicle cannot be changed directly');
select throws_ok(
  $$ update public.vehicles set archived_at = now() where id = '80000000-0000-4000-8000-0000000000a1' $$,
  '23514', null, 'a lent-out vehicle cannot be archived');
select throws_ok(
  $$ insert into public.vehicle_assignments (company_id, vehicle_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000a9') $$,
  'P0001', null, 'cannot lend to an archived employee');
select throws_ok(
  $$ insert into public.vehicle_assignments (company_id, vehicle_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000b1') $$,
  '23503', null, 'cannot lend to another company''s employee');
select throws_ok(
  $$ update public.vehicle_assignments set employee_id = '40000000-0000-4000-8000-0000000000a2' $$,
  '42501', null, 'the loan''s employee cannot be changed');
select lives_ok(
  $$ update public.vehicle_assignments set return_status = 'in_repair'
     where vehicle_id = '80000000-0000-4000-8000-0000000000a1' and returned_at is null $$,
  'return the vehicle');
select results_eq(
  $$ select status::text from public.vehicles where id = '80000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('in_repair') $$, 'returning sets the vehicle status to the return condition');
select throws_ok(
  $$ update public.vehicle_assignments set notes = 'changed' where vehicle_id = '80000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'a returned vehicle loan cannot be changed');
select throws_ok('delete from public.vehicle_assignments', '42501', null, 'vehicle loans cannot be deleted');

-- Company Admin of A: phone numbers

select set_eq('select distinct company_id from public.phone_subscriptions',
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own phone subscriptions');
select throws_ok(
  $$ insert into public.phone_subscriptions (company_id, phone_number, operator)
     values ('20000000-0000-4000-8000-00000000000a', '070-123 45 67', 'Telia') $$,
  '23514', null, 'phone numbers must be stored in E.164 format');
select throws_ok(
  $$ insert into public.phone_subscriptions (company_id, phone_number, operator)
     values ('20000000-0000-4000-8000-00000000000b', '+46709999999', 'Telia') $$,
  '42501', null, 'cannot create phone subscriptions in another company');
select lives_ok(
  $$ insert into public.phone_subscription_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '90000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a1') $$,
  'give a number to an employee');
select throws_ok(
  $$ insert into public.phone_subscription_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '90000000-0000-4000-8000-0000000000a1', '40000000-0000-4000-8000-0000000000a2') $$,
  '23505', null, 'a number has one holder at a time');
select throws_ok(
  $$ insert into public.phone_subscription_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '90000000-0000-4000-8000-0000000000a3', '40000000-0000-4000-8000-0000000000a2') $$,
  'P0001', null, 'a cancelled number cannot be given out');
select throws_ok(
  $$ insert into public.phone_subscription_assignments (company_id, subscription_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000a', '90000000-0000-4000-8000-0000000000a2', '40000000-0000-4000-8000-0000000000a9') $$,
  'P0001', null, 'cannot give a number to an archived employee');
select throws_ok(
  $$ update public.phone_subscriptions set status = 'cancelled' where id = '90000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'a number with a holder cannot be cancelled');
select throws_ok(
  $$ update public.phone_subscriptions set archived_at = now() where id = '90000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'a number with a holder cannot be archived');
select throws_ok(
  $$ update public.phone_subscription_assignments set assigned_at = now() - interval '1 year' $$,
  '42501', null, 'assigned_at cannot be changed');
select lives_ok(
  $$ update public.phone_subscription_assignments set returned_at = now() - interval '5 years'
     where subscription_id = '90000000-0000-4000-8000-0000000000a1' $$,
  'end the holder');
select results_eq(
  $$ select returned_by, returned_at > now() - interval '1 minute' from public.phone_subscription_assignments
     where subscription_id = '90000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid, true) $$,
  'returned_by and the real time are set by the database, not the client');
select lives_ok(
  $$ update public.phone_subscriptions set status = 'cancelled' where id = '90000000-0000-4000-8000-0000000000a1' $$,
  'the number can be cancelled once nobody holds it');
select throws_ok(
  $$ update public.phone_subscription_assignments set returned_at = now()
     where subscription_id = '90000000-0000-4000-8000-0000000000a1' $$,
  'P0001', null, 'an ended holder cannot be changed');
select throws_ok('delete from public.phone_subscription_assignments', '42501', null, 'number history cannot be deleted');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');

select set_eq(
  $$ select company_id from public.vehicles where registration_number = 'ABC123' $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid), ('20000000-0000-4000-8000-00000000000b'::uuid) $$,
  'the same registration number may exist in two companies');
select throws_ok(
  $$ insert into public.vehicle_assignments (company_id, vehicle_id, employee_id)
     values ('20000000-0000-4000-8000-00000000000b', '80000000-0000-4000-8000-0000000000b1', '40000000-0000-4000-8000-0000000000a1') $$,
  '23503', null, 'even a head admin cannot lend across companies');

-- Audit

reset role;
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'vehicle_assignments' and action = 'insert'
       and company_id = '20000000-0000-4000-8000-00000000000a'
       and actor_id = '10000000-0000-4000-8000-000000000003' $$,
  'vehicle loans are audited');
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'phone_subscription_assignments' and action = 'update'
       and actor_id = '10000000-0000-4000-8000-000000000003' $$,
  'ending a number holder is audited');

select * from finish();
rollback;
