-- Pending income/expenses are not yet tied to a cash or bank account.
-- Run after accounting-migration.sql on an existing Supabase project.
alter table public.accounting_transactions
  drop constraint if exists accounting_transaction_shape;

alter table public.accounting_transactions
  add constraint accounting_transaction_shape check (
    (transaction_type = 'income' and payment_status = 'received'
      and source_account_id is null and destination_account_id is not null)
    or (transaction_type = 'income' and payment_status = 'pending'
      and source_account_id is null)
    or (transaction_type = 'expense' and payment_status = 'paid'
      and source_account_id is not null and destination_account_id is null)
    or (transaction_type = 'expense' and payment_status = 'pending'
      and destination_account_id is null)
    or (transaction_type = 'transfer' and payment_status = 'completed'
      and source_account_id is not null and destination_account_id is not null
      and source_account_id <> destination_account_id)
  );
