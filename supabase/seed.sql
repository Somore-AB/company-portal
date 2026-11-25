-- Local development data only. Org numbers are placeholders (spec §11).

insert into public.companies (id, name, org_number, logo_path) values
  ('00000000-0000-4000-8000-000000000001', 'De2',    '000000-0001', '/logos/de2.png'),
  ('00000000-0000-4000-8000-000000000002', 'Tribau', '000000-0002', '/logos/tribau.png'),
  ('00000000-0000-4000-8000-000000000003', 'Somore', '000000-0003', '/logos/somore.png');

-- Modules per spec §1.
insert into public.company_modules (company_id, module)
select '00000000-0000-4000-8000-000000000001', m from unnest(enum_range(null::public.company_module)) as m;

insert into public.company_modules (company_id, module)
select '00000000-0000-4000-8000-000000000002', m from unnest(enum_range(null::public.company_module)) as m
where m <> 'qualifications';

insert into public.company_modules (company_id, module) values
  ('00000000-0000-4000-8000-000000000003', 'vehicles'),
  ('00000000-0000-4000-8000-000000000003', 'it_equipment'),
  ('00000000-0000-4000-8000-000000000003', 'phones'),
  ('00000000-0000-4000-8000-000000000003', 'software');
