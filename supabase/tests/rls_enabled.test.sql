begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'every table in public has row level security enabled'
);

select is_empty(
  $$ select t.tablename from pg_tables t
     where t.schemaname = 'public'
       and not exists (select 1 from pg_policies p
                       where p.schemaname = 'public' and p.tablename = t.tablename) $$,
  'every table in public has at least one policy'
);

select is_empty(
  $$ select t.tablename from pg_tables t
     where t.schemaname = 'public' and t.tablename <> 'audit_log'
       and not exists (
         select 1 from pg_trigger tr
         join pg_proc p on p.oid = tr.tgfoid
         join pg_namespace n on n.oid = p.pronamespace
         where tr.tgrelid = format('public.%I', t.tablename)::regclass
           and n.nspname = 'private' and p.proname = 'audit_row') $$,
  'every table in public (except audit_log) has the audit trigger'
);

select * from finish();
rollback;
