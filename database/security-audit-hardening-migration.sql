-- Apply after user-page-access-migration.sql, director-approval-migration.sql,
-- accounting-migration.sql, audit-log-migration.sql, and device-session-hardening-migration.sql.
-- Shared workforce records are controlled by explicit page grants. Actor columns
-- must always identify the authenticated account that submitted each new row.

-- Remove older role-only SELECT policies that would otherwise OR together with
-- page grants and expose operational tables to users without the page permission.
drop policy if exists "shifts read authenticated roles" on public.shift_assignments;
drop policy if exists shifts_read_by_page_access on public.shift_assignments;
create policy shifts_read_by_page_access on public.shift_assignments
  for select to authenticated using (
    public.user_has_page_access('dashboard')
    or public.user_has_page_access('shift_board')
    or public.user_has_page_access('reports')
  );

drop policy if exists "attendance read authenticated roles" on public.attendance;
drop policy if exists attendance_read_by_page_access on public.attendance;
create policy attendance_read_by_page_access on public.attendance
  for select to authenticated using (
    public.user_has_page_access('attendance')
    or public.user_has_page_access('monthly_attendance')
    or public.user_has_page_access('shift_board')
    or public.user_has_page_access('reports')
  );

drop policy if exists "leave read HR or requester" on public.leave_requests;
drop policy if exists leave_read_by_page_access on public.leave_requests;
create policy leave_read_by_page_access on public.leave_requests
  for select to authenticated using (
    public.user_has_page_access('admin')
    or (public.has_any_role(array['director']) and public.user_has_page_access('leave'))
    or public.user_has_page_access('reports')
    or (public.user_has_page_access('leave') and submitted_by = (select auth.uid()))
  );

drop policy if exists "PPE items read authenticated roles" on public.ppe_items;
drop policy if exists ppe_items_read_by_page_access on public.ppe_items;
create policy ppe_items_read_by_page_access on public.ppe_items
  for select to authenticated using (
    public.user_has_page_access('stock_management')
    or public.user_has_page_access('ppe_issue_records')
    or public.user_has_page_access('stock_returns')
    or public.user_has_page_access('reports')
  );

drop policy if exists "PPE issues read authenticated roles" on public.ppe_issues;
drop policy if exists ppe_issues_read_by_page_access on public.ppe_issues;
create policy ppe_issues_read_by_page_access on public.ppe_issues
  for select to authenticated using (
    public.user_has_page_access('stock_management')
    or public.user_has_page_access('ppe_issue_records')
    or public.user_has_page_access('stock_returns')
    or public.user_has_page_access('reports')
  );

drop policy if exists "PPE movements read authenticated roles" on public.ppe_stock_movements;
drop policy if exists ppe_movements_read_by_page_access on public.ppe_stock_movements;
create policy ppe_movements_read_by_page_access on public.ppe_stock_movements
  for select to authenticated using (
    public.user_has_page_access('stock_management')
    or public.user_has_page_access('stock_returns')
    or public.user_has_page_access('reports')
  );

drop policy if exists "overtime read authenticated roles" on public.overtime_entries;
drop policy if exists overtime_read_by_page_access on public.overtime_entries;
create policy overtime_read_by_page_access on public.overtime_entries
  for select to authenticated using (
    public.user_has_page_access('dashboard')
    or public.user_has_page_access('shift_board')
    or public.user_has_page_access('reports')
  );

-- A submitter cannot forge another account as the author of new activity.
drop policy if exists shifts_insert_by_page_access on public.shift_assignments;
drop policy if exists shifts_insert on public.shift_assignments;
create policy shifts_insert_by_page_access on public.shift_assignments
  for insert to authenticated with check (
    public.user_has_page_access('shift_board')
    and updated_by = (select auth.uid())
  );

drop policy if exists attendance_insert_by_page_access on public.attendance;
drop policy if exists attendance_insert on public.attendance;
create policy attendance_insert_by_page_access on public.attendance
  for insert to authenticated with check (
    (public.user_has_page_access('attendance')
      or public.user_has_page_access('monthly_attendance')
      or public.user_has_page_access('shift_board'))
    and updated_by = (select auth.uid())
  );

drop policy if exists overtime_insert_by_page_access on public.overtime_entries;
drop policy if exists overtime_insert on public.overtime_entries;
create policy overtime_insert_by_page_access on public.overtime_entries
  for insert to authenticated with check (
    recorded_by = (select auth.uid())
    and (
      public.user_has_page_access('admin')
      or (public.user_has_page_access('shift_board')
        and approval_status = 'Pending'
        and approved_by is null
        and approved_at is null)
    )
  );

drop policy if exists leave_insert_by_page_access on public.leave_requests;
drop policy if exists leave_insert on public.leave_requests;
drop policy if exists "leave submit authenticated" on public.leave_requests;
create policy leave_insert_by_page_access on public.leave_requests
  for insert to authenticated with check (
    public.user_has_page_access('leave')
    and submitted_by = (select auth.uid())
  );

drop policy if exists ppe_items_insert_by_page_access on public.ppe_items;
drop policy if exists ppe_items_insert on public.ppe_items;
create policy ppe_items_insert_by_page_access on public.ppe_items
  for insert to authenticated with check (
    public.user_has_page_access('stock_management')
    or public.user_has_page_access('ppe_issue_records')
    or public.user_has_page_access('stock_returns')
  );

drop policy if exists ppe_issues_insert_by_page_access on public.ppe_issues;
drop policy if exists ppe_issues_insert on public.ppe_issues;
create policy ppe_issues_insert_by_page_access on public.ppe_issues
  for insert to authenticated with check (
    public.user_has_page_access('ppe_issue_records')
    and issued_by = (select auth.uid())
  );

drop policy if exists ppe_movements_insert_by_page_access on public.ppe_stock_movements;
drop policy if exists ppe_movements_insert on public.ppe_stock_movements;
create policy ppe_movements_insert_by_page_access on public.ppe_stock_movements
  for insert to authenticated with check (
    (public.user_has_page_access('stock_management')
      or public.user_has_page_access('stock_returns'))
    and recorded_by = (select auth.uid())
  );

-- Dashboard totals are aggregate-only. PPE issue rows and employee identities
-- remain available only to accounts granted a relevant stock/report page.
create or replace function public.get_dashboard_stock_summary(p_issue_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_can_view_stock boolean := public.user_has_page_access('stock_returns');
  v_result jsonb;
begin
  if auth.uid() is null or not public.user_has_page_access('dashboard') then
    raise exception 'Dashboard access is required.' using errcode = '42501';
  end if;

  with movement_totals as (
    select m.item_id,
      sum(case when m.movement_type in ('received','return') then m.quantity else -m.quantity end)::integer as quantity
    from public.ppe_stock_movements m
    where m.movement_date <= current_date
    group by m.item_id
  ), issue_totals as (
    select i.item_id, sum(i.quantity)::integer as quantity
    from public.ppe_issues i
    where i.issue_date <= current_date
    group by i.item_id
  ), stock as (
    select item.item_name, item.category, item.minimum_stock,
      item.opening_stock + coalesce(movement_totals.quantity,0) - coalesce(issue_totals.quantity,0) as available
    from public.ppe_items item
    left join movement_totals on movement_totals.item_id = item.id
    left join issue_totals on issue_totals.item_id = item.id
    where item.is_active
  )
  select jsonb_build_object(
    'issue_count', (select count(*) from public.ppe_issues where issue_date = p_issue_date),
    'employee_count', (select count(distinct employee_id) from public.ppe_issues where issue_date = p_issue_date),
    'configured_count', case when v_can_view_stock then (select count(*) from stock where minimum_stock > 0) else 0 end,
    'low_stock', case when v_can_view_stock then coalesce((
      select jsonb_agg(jsonb_build_object(
        'item', item_name,
        'category', category,
        'available', available,
        'minimum', minimum_stock
      ) order by available asc)
      from stock
      where available < 0 or (minimum_stock > 0 and available <= minimum_stock)
    ), '[]'::jsonb) else '[]'::jsonb end
  ) into v_result;

  return v_result;
end;
$$;
revoke all on function public.get_dashboard_stock_summary(date) from public, anon;
grant execute on function public.get_dashboard_stock_summary(date) to authenticated;

-- Only the Admin Edge Function may invalidate another account's app session.
grant select, update on public.active_device_sessions to service_role;
