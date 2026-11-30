-- Apply after accounting-migration.sql. Link a Salary Advance expense to its employee
-- so Payroll can automatically deduct paid advances from the selected month.
alter table public.accounting_transactions
  add column if not exists employee_id uuid references public.employees(id) on delete restrict;

create index if not exists accounting_transactions_employee_advance_idx
  on public.accounting_transactions(employee_id, transaction_date)
  where transaction_type = 'expense' and category = 'Salary Advance' and payment_status = 'paid';

notify pgrst, 'reload schema';
