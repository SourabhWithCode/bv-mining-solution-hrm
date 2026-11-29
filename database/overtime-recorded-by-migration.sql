-- Add the actor field required to audit and authorize overtime submissions.
alter table public.overtime_entries
  add column if not exists recorded_by uuid references auth.users(id) on delete set null;

notify pgrst, 'reload schema';
