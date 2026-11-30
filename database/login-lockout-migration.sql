-- Login lockout state is only accessed by the login-security Edge Function.
create table if not exists public.login_lockouts (
  email text primary key,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  temporary_lock_count integer not null default 0 check (temporary_lock_count between 0 and 1),
  blocked_until timestamptz,
  admin_locked boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint login_lockout_email_normalized check (email = lower(trim(email)))
);

alter table public.login_lockouts enable row level security;
revoke all on public.login_lockouts from anon, authenticated;
grant all on public.login_lockouts to service_role;

create or replace function public.check_login_lockout(p_email text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare r public.login_lockouts%rowtype;
begin
  select * into r from public.login_lockouts where email = lower(trim(p_email));
  if not found then return jsonb_build_object('locked', false); end if;
  if r.admin_locked then
    return jsonb_build_object('locked', true, 'admin_locked', true, 'failed_attempts', r.failed_attempts, 'updated_at', r.updated_at);
  end if;
  if r.blocked_until > now() then
    return jsonb_build_object('locked', true, 'admin_locked', false, 'blocked_until', r.blocked_until, 'failed_attempts', r.failed_attempts, 'updated_at', r.updated_at);
  end if;
  return jsonb_build_object('locked', false);
end;
$$;

create or replace function public.record_login_failure(p_email text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare r public.login_lockouts%rowtype; next_count integer;
begin
  insert into public.login_lockouts(email) values (lower(trim(p_email))) on conflict (email) do nothing;
  select * into r from public.login_lockouts where email = lower(trim(p_email)) for update;
  if r.admin_locked then return jsonb_build_object('locked', true, 'admin_locked', true); end if;
  if r.blocked_until > now() then return jsonb_build_object('locked', true, 'admin_locked', false, 'blocked_until', r.blocked_until); end if;
  if r.blocked_until is not null and r.blocked_until <= now() then
    update public.login_lockouts set blocked_until = null, failed_attempts = 0 where email = r.email;
    r.failed_attempts := 0;
  end if;
  next_count := r.failed_attempts + 1;
  if r.temporary_lock_count = 0 and next_count >= 3 then
    update public.login_lockouts set failed_attempts = 3, temporary_lock_count = 1,
      blocked_until = now() + interval '2 minutes', updated_at = now() where email = r.email;
    return jsonb_build_object('locked', true, 'admin_locked', false, 'blocked_until', now() + interval '2 minutes', 'failed_attempts', 3);
  elsif r.temporary_lock_count = 1 and next_count >= 2 then
    update public.login_lockouts set failed_attempts = next_count, admin_locked = true,
      blocked_until = null, updated_at = now() where email = r.email;
    return jsonb_build_object('locked', true, 'admin_locked', true, 'failed_attempts', next_count);
  end if;
  update public.login_lockouts set failed_attempts = next_count, updated_at = now() where email = r.email;
  return jsonb_build_object('locked', false, 'admin_locked', false, 'failed_attempts', next_count);
end;
$$;

create or replace function public.clear_login_lockout(p_email text)
returns void language sql security definer set search_path = public
as $$ delete from public.login_lockouts where email = lower(trim(p_email)); $$;

revoke all on function public.check_login_lockout(text) from public, anon, authenticated;
revoke all on function public.record_login_failure(text) from public, anon, authenticated;
revoke all on function public.clear_login_lockout(text) from public, anon, authenticated;
grant execute on function public.check_login_lockout(text) to service_role;
grant execute on function public.record_login_failure(text) to service_role;
grant execute on function public.clear_login_lockout(text) to service_role;
