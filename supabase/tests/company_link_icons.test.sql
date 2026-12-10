-- Company link icons: only small raster images as data URLs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.companies (id, name, org_number) values
  ('20000000-0000-4000-8000-00000000000a', 'Company A', 'test-a');
insert into public.company_links (id, company_id, group_name, name, url) values
  ('60000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Hemsidor', 'Order', 'https://a.example.test/');

select lives_ok(
  $$ update public.company_links set icon = 'data:image/png;base64,iVBORw0KGgo='
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  'a png data URL is accepted');
select throws_ok(
  $$ update public.company_links set icon = 'data:image/svg+xml;base64,PHN2Zz4='
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'svg is rejected');
select throws_ok(
  $$ update public.company_links set icon = 'https://a.example.test/favicon.ico'
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'an external address is rejected');
select throws_ok(
  $$ update public.company_links set icon = 'data:image/png;base64,iVBO"><script>'
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'anything but base64 is rejected');
select throws_ok(
  $$ update public.company_links set icon = 'data:image/png;base64,' || repeat('A', 120000)
     where id = '60000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'oversized icons are rejected');

select col_type_is('public', 'company_links', 'icon_checked_at', 'timestamp with time zone',
  'icon_checked_at is a timestamptz');
select col_is_null('public', 'company_links', 'icon_checked_at', 'icon_checked_at is optional');

select * from finish();
rollback;
