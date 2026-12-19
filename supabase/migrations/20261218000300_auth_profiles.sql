-- Link verified Supabase Auth identities to pre-existing HRMS accounts.
-- Never accept client-supplied role or company metadata as authorization.
create or replace function public.link_hrms_account_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, account_id, company_id, employee_id, display_name, phone)
  select
    new.id,
    account.id,
    account.company_id,
    account.employee_id,
    account.full_name,
    account.phone
  from public.user_accounts account
  where lower(account.email) = lower(new.email)
    and account.is_active
  on conflict (id) do update set
    account_id = excluded.account_id,
    company_id = excluded.company_id,
    employee_id = excluded.employee_id,
    display_name = excluded.display_name,
    phone = excluded.phone,
    is_active = true,
    updated_at = now();

  return new;
end;
$$;

create trigger on_auth_user_created_link_hrms
  after insert on auth.users
  for each row execute function public.link_hrms_account_for_auth_user();

create trigger on_auth_user_email_updated_link_hrms
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.link_hrms_account_for_auth_user();

-- Also link verified identities that already existed before this migration.
insert into public.profiles (id, account_id, company_id, employee_id, display_name, phone)
select auth_user.id, account.id, account.company_id, account.employee_id, account.full_name, account.phone
from auth.users auth_user
join public.user_accounts account on lower(account.email) = lower(auth_user.email)
where auth_user.email_confirmed_at is not null and account.is_active
on conflict (id) do update set
  account_id = excluded.account_id,
  company_id = excluded.company_id,
  employee_id = excluded.employee_id,
  display_name = excluded.display_name,
  phone = excluded.phone,
  is_active = true,
  updated_at = now();

-- Keep app_data private. The application uses its server-only DATABASE_URL.
-- No anon/authenticated PostgREST access is granted to this snapshot table.
