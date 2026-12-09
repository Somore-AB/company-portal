-- Company links: cross-company isolation and safe addresses only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Fixtures (as postgres)

insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-4000-8000-000000000001', 'head@example.test', '{"full_name": "Hanna Head"}'),
  ('10000000-0000-4000-8000-000000000003', 'admin-a@example.test', '{"full_name": "Anna Admin"}');

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a'),
  ('20000000-0000-4000-8000-00000000000b', 'Company B', 'test-b');

insert into public.head_admins (user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.company_admins (user_id, company_id) values
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a');

insert into public.company_links (id, company_id, group_name, name, url) values
  ('60000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Leverans', 'Grossist', 'https://a.example.test/'),
  ('60000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Ärenden', 'Förvaltare', 'https://b.example.test/');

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
select throws_ok('select * from public.company_links', '42501', null, 'anon cannot read links');

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal1');
select is_empty('select * from public.company_links', 'aal1: no links');

-- Company Admin of A

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000003', 'aal2');

select results_eq('select id from public.company_links',
  $$ values ('60000000-0000-4000-8000-00000000000a'::uuid) $$, 'company admin sees only own company''s links');
select lives_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'Hemsidor', 'Order', 'https://app.example.test/v5/1/page?tab=2#/home') $$,
  'company admin adds a link to own company');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000b', 'Hemsidor', 'Order', 'https://app.example.test/') $$,
  '42501', null, 'company admin cannot add a link to another company');
select is_empty(
  $$ update public.company_links set name = 'x' where id = '60000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot change another company''s link');
select is_empty(
  $$ delete from public.company_links where id = '60000000-0000-4000-8000-00000000000b' returning id $$,
  'company admin cannot delete another company''s link');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'Hemsidor', 'Skript', 'javascript:alert(1)') $$,
  '23514', null, 'javascript: links are rejected');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'Hemsidor', 'Okrypterad', 'http://app.example.test/') $$,
  '23514', null, 'http links are rejected');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'Hemsidor', 'Med lösenord', 'https://user:secret@app.example.test/') $$,
  '23514', null, 'a username or password in the address is rejected');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', ' ', 'Utan grupp', 'https://app.example.test/') $$,
  '23514', null, 'a link needs a group');
select throws_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'LEVERANS', 'grossist', 'https://c.example.test/') $$,
  '23505', null, 'names are unique within a group, ignoring case');
select lives_ok(
  $$ insert into public.company_links (company_id, group_name, name, url)
     values ('20000000-0000-4000-8000-00000000000a', 'Ärenden', 'Grossist', 'https://c.example.test/') $$,
  'the same name may be used in another group');
select throws_ok(
  $$ update public.company_links set company_id = '20000000-0000-4000-8000-00000000000b'
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  'P0001', 'company_id cannot be changed', 'a link cannot be moved to another company');
select lives_ok(
  $$ update public.company_links set url = 'https://a.example.test/ny'
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  'company admin edits an own link');

-- Head Admin

reset role;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001', 'aal2');
select is((select count(*)::int from public.company_links), 4, 'head admin sees every company''s links');

reset role;
select is(
  (select count(*)::int from public.audit_log
   where table_name = 'company_links' and record_id = '60000000-0000-4000-8000-00000000000a'
     and action = 'update' and actor_id = '10000000-0000-4000-8000-000000000003'),
  1, 'changes are written to the audit log with the actor');

select * from finish();
rollback;
