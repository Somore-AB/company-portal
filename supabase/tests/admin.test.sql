-- Admin pages: only Head Admins may rename or deactivate other users, never themselves.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');
insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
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

-- Company Admin
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');
select is_empty(
  $$ update public.profiles set deactivated_at = now() where id = '10000000-0000-4000-8000-000000000001' returning id $$,
  'company admin cannot deactivate anyone');
select is_empty(
  $$ update public.profiles set full_name = 'Me' where id = '10000000-0000-4000-8000-000000000003' returning id $$,
  'company admin cannot rename themselves');

-- aal1 Head Admin
reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal1');
select is_empty(
  $$ update public.profiles set deactivated_at = now() where id = '10000000-0000-4000-8000-000000000003' returning id $$,
  'aal1 head admin cannot deactivate');

-- aal2 Head Admin
reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select isnt_empty(
  $$ update public.profiles set deactivated_at = now(), full_name = 'Anna A'
     where id = '10000000-0000-4000-8000-000000000003' returning id $$,
  'head admin can rename and deactivate another user');
select is_empty(
  $$ update public.profiles set deactivated_at = now() where id = '10000000-0000-4000-8000-000000000001' returning id $$,
  'head admin cannot deactivate themselves');
select throws_ok(
  $$ update public.profiles set email = 'x@example.test' where id = '10000000-0000-4000-8000-000000000003' $$,
  '42501', null, 'email cannot be changed through the API');
select throws_ok(
  $$ update public.profiles set id = gen_random_uuid() where id = '10000000-0000-4000-8000-000000000003' $$,
  '42501', null, 'profile id cannot be changed');
select throws_ok(
  $$ delete from public.profiles where id = '10000000-0000-4000-8000-000000000003' $$,
  '42501', null, 'profiles cannot be deleted through the API');

reset role;
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'profiles' and action = 'update'
       and record_id = '10000000-0000-4000-8000-000000000003'
       and actor_id = '10000000-0000-4000-8000-000000000001'
       and new_data ->> 'deactivated_at' is not null $$,
  'deactivation is audited with the head admin as actor');

select * from finish();
rollback;
