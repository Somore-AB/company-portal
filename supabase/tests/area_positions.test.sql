-- Area order: readable by any signed-in admin, writable only by Head Admins, audited.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test'),
  ('10000000-0000-4000-8000-000000000009', 'no-role@example.test');
insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');
insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');
insert into public.area_positions (area_key, position) values ('vehicles', 0);

create function pg_temp.act_as(uid uuid, aal text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

set local role anon;
select throws_ok('select * from public.area_positions', '42501', null, 'anon cannot read the order');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.area_positions', 'aal1: nothing');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000009', 'aal2');
select is_empty('select * from public.area_positions', 'a user without a role reads nothing');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');
select results_eq('select area_key, position from public.area_positions', $$ values ('vehicles'::text, 0) $$,
  'company admin reads the order');
select throws_ok(
  $$ insert into public.area_positions (area_key, position) values ('tools', 1) $$,
  '42501', null, 'company admin cannot add a position');
select is_empty(
  $$ update public.area_positions set position = 5 where area_key = 'vehicles' returning area_key $$,
  'company admin cannot reorder');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select lives_ok(
  $$ insert into public.area_positions (area_key, position) values ('custom:hemsida', 1)
     on conflict (area_key) do update set position = excluded.position $$,
  'head admin sets a position');
select lives_ok(
  $$ update public.area_positions set position = 2 where area_key = 'vehicles' $$,
  'head admin reorders');
select throws_ok(
  $$ insert into public.area_positions (area_key, position) values ('tools', -1) $$,
  '23514', null, 'positions cannot be negative');

reset role;
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'area_positions' and actor_id = '10000000-0000-4000-8000-000000000001'),
  2, 'order changes are written to the audit log with the actor');

select * from finish();
rollback;
