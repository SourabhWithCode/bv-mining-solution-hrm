-- Apply after accounting-migration.sql and user-page-access-migration.sql.
-- Reading the Accounting pages follows the explicit page grant, regardless of job role.
-- Data entry remains restricted to Admin and Accountant by user_can_manage_accounting().
create or replace function public.user_has_accounting_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = (select auth.uid())
      and (p.role = 'admin' or p.page_access ->> 'accounting' = 'true')
  );
$$;
revoke all on function public.user_has_accounting_access() from public, anon;
grant execute on function public.user_has_accounting_access() to authenticated;
