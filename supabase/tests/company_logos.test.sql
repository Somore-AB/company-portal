-- Logo paths must point at a file under /logos/, never elsewhere.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');

select lives_ok(
  $$ update public.companies set logo_path = '/logos/company-a.png' where id = '20000000-0000-4000-8000-00000000000a' $$,
  'a file under /logos/ is accepted');
select throws_ok(
  $$ update public.companies set logo_path = 'https://evil.example/logo.png' where id = '20000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'external URLs are rejected');
select throws_ok(
  $$ update public.companies set logo_path = '/logos/../.env' where id = '20000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'path traversal is rejected');
select throws_ok(
  $$ update public.companies set logo_path = 'javascript:alert(1)' where id = '20000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'script URLs are rejected');

select * from finish();
rollback;
