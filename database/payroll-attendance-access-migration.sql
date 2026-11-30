-- Apply after user-page-access-migration.sql and security-audit-hardening-migration.sql.
-- Payroll users need shift assignments and attendance to calculate monthly wage days.
-- Their existing Accounting page grant controls this read access.

drop policy if exists shifts_read_by_page_access on public.shift_assignments;
create policy shifts_read_by_page_access on public.shift_assignments
  for select to authenticated using (
    public.user_has_page_access('dashboard')
    or public.user_has_page_access('shift_board')
    or public.user_has_page_access('reports')
    or public.user_has_page_access('accounting')
  );

drop policy if exists attendance_read_by_page_access on public.attendance;
create policy attendance_read_by_page_access on public.attendance
  for select to authenticated using (
    public.user_has_page_access('attendance')
    or public.user_has_page_access('monthly_attendance')
    or public.user_has_page_access('shift_board')
    or public.user_has_page_access('reports')
    or public.user_has_page_access('accounting')
  );
