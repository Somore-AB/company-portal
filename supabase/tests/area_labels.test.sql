-- Area names: readable by any signed-in admin, writable only by Head Admins,
-- only for fixed areas, and audited.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test'),
  ('10000000-0000-4000-8000-000000000009', 'no-role@example.test');
insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');
insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');
insert into public.area_labels (area, label) values ('it_equipment', 'Datorer');

create function pg_temp.act_as(uid uuid, aal text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

set local role anon;
select throws_ok('select * from public.area_labels', '42501', null, 'anon cannot read area names');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.area_labels', 'aal1: no area names');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000009', 'aal2');
select is_empty('select * from public.area_labels', 'a user without a role reads nothing');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');
select results_eq('select label collate "default" from public.area_labels', $$ values ('Datorer'::text) $$, 'company admin reads area names');
select throws_ok(
  $$ insert into public.area_labels (area, label) values ('vehicles', 'Bilar') $$,
  '42501', null, 'company admin cannot add a name');
select is_empty(
  $$ update public.area_labels set label = 'X' where area = 'it_equipment' returning area $$,
  'company admin cannot rename');
select is_empty(
  $$ delete from public.area_labels where area = 'it_equipment' returning area $$,
  'company admin cannot remove a name');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select lives_ok(
  $$ insert into public.area_labels (area, label) values ('vehicles', 'Bilar') $$,
  'head admin names an area');
select lives_ok(
  $$ update public.area_labels set label = 'Datorer och skärmar' where area = 'it_equipment' $$,
  'head admin renames an area');
select throws_ok(
  $$ insert into public.area_labels (area, label) values ('other', 'Hemsida') $$,
  '23514', null, 'custom areas are named on their own rows, not here');
select throws_ok(
  $$ insert into public.area_labels (area, label) values ('tools', '   ') $$,
  '23514', null, 'a name cannot be blank');

reset role;
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'area_labels' and actor_id = '10000000-0000-4000-8000-000000000001'),
  2, 'renames are written to the audit log with the actor');

select * from finish();
rollback;
