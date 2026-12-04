-- The responsible admin of an employee ("Ansvarig"): a Head Admin or one of the
-- company's Company Admins. Replaces manager_id in the UI; manager_id stays until a
-- later release (spec §9).

alter table public.employees
  add column responsible_user_id uuid references public.profiles on delete set null;

create index employees_responsible_idx on public.employees (responsible_user_id);

-- Checked only when the responsible admin is set or changed: an admin who later loses
-- access stays on the employee (flagged in the UI) and other edits still work.
create function private.check_employee_responsible() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.responsible_user_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.responsible_user_id is not distinct from old.responsible_user_id then
      return new;
    end if;
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = new.responsible_user_id
      and p.deactivated_at is null
      and (exists (select 1 from public.head_admins h where h.user_id = p.id)
           or exists (select 1 from public.company_admins c
                      where c.user_id = p.id and c.company_id = new.company_id))
  ) then
    raise exception 'responsible admin has no access to the company'
      using errcode = 'P0001', hint = 'responsible_no_access';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_employee_responsible() from public;

create trigger check_employee_responsible before insert or update of responsible_user_id
  on public.employees
  for each row execute function private.check_employee_responsible();

-- Company Admins can't read other admins' profiles, but they choose and see the
-- responsible admin. Returns name and email of the admins who may be chosen in the
-- company, plus anyone already responsible for one of its employees (has_access
-- false when they can no longer be chosen). Nothing for a company the caller can't access.
create function public.company_admin_contacts(p_company_id uuid)
returns table (
  user_id    uuid,
  full_name  text,
  email      text,
  has_access boolean
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name, p.email, a.has_access
  from public.profiles p
  cross join lateral (
    select p.deactivated_at is null and (
      exists (select 1 from public.head_admins h where h.user_id = p.id)
      or exists (select 1 from public.company_admins c
                 where c.user_id = p.id and c.company_id = p_company_id)
    ) as has_access
  ) a
  where private.can_access_company(p_company_id)
    and (a.has_access
         or exists (select 1 from public.employees e
                    where e.company_id = p_company_id and e.responsible_user_id = p.id))
$$;
revoke execute on function public.company_admin_contacts(uuid) from public, anon;
grant execute on function public.company_admin_contacts(uuid) to authenticated;
