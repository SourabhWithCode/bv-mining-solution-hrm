-- Add the detailed wage-register fields to an existing payroll table.
-- Run after accounting-migration.sql.
alter table public.payroll_records
  add column if not exists designation text not null default '',
  add column if not exists work_days integer not null default 0 check (work_days >= 0),
  add column if not exists present_days integer not null default 0 check (present_days >= 0),
  add column if not exists lop_days integer not null default 0 check (lop_days >= 0),
  add column if not exists payable_days integer not null default 0 check (payable_days >= 0),
  add column if not exists paid_wage numeric(14,2) not null default 0 check (paid_wage >= 0),
  add column if not exists basic_wages numeric(14,2) not null default 0 check (basic_wages >= 0),
  add column if not exists gross_salary numeric(14,2) not null default 0 check (gross_salary >= 0),
  add column if not exists pf_amount numeric(14,2) not null default 0 check (pf_amount >= 0),
  add column if not exists pt_amount numeric(14,2) not null default 0 check (pt_amount >= 0),
  add column if not exists advance_amount numeric(14,2) not null default 0 check (advance_amount >= 0);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'payroll_days_within_work_days'
      and conrelid = 'public.payroll_records'::regclass
  ) then
    alter table public.payroll_records
      add constraint payroll_days_within_work_days
      check (present_days <= work_days and lop_days <= work_days and payable_days <= work_days);
  end if;
end;
$$;
