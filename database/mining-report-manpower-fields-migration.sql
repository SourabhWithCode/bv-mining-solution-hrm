-- Ensure the current Mining Report manpower/name fields exist on older projects.
alter table public.mining_reports
  add column if not exists operator_name text not null default '',
  add column if not exists manpower_names text not null default '',
  add column if not exists mechanic_names text not null default '';

-- Refresh PostgREST's schema cache so the API recognizes the new columns.
notify pgrst, 'reload schema';
