-- Keep prior session rows for audit/debugging while enforcing one active session per user.
alter table public.active_device_sessions
  add column if not exists id uuid;

update public.active_device_sessions
set id = gen_random_uuid()
where id is null;

alter table public.active_device_sessions
  alter column id set default gen_random_uuid(),
  alter column id set not null,
  add column if not exists is_active boolean not null default true;

alter table public.active_device_sessions
  drop constraint if exists active_device_sessions_pkey;

alter table public.active_device_sessions
  add constraint active_device_sessions_pkey primary key (id);

create unique index if not exists active_device_sessions_one_active_per_user
  on public.active_device_sessions (user_id)
  where is_active;

alter table public.active_device_sessions enable row level security;
drop policy if exists active_device_sessions_no_direct_access on public.active_device_sessions;
drop policy if exists active_device_sessions_read_own on public.active_device_sessions;

create policy active_device_sessions_read_own
  on public.active_device_sessions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_profiles profile
      where profile.id = active_device_sessions.user_id
        and profile.id = (select auth.uid())
    )
  );

revoke all on table public.active_device_sessions from anon, authenticated;
grant select on table public.active_device_sessions to authenticated;

create or replace function public.claim_active_device_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_session_id is null then
    raise exception 'Device session id is required';
  end if;

  insert into public.active_device_sessions(user_id, session_id, updated_at, is_active)
  values (auth.uid(), p_session_id, now(), true)
  on conflict (user_id) where is_active do update
    set session_id = excluded.session_id,
        updated_at = excluded.updated_at,
        is_active = true;
end;
$$;

create or replace function public.is_active_device_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.active_device_sessions s
    where s.user_id = auth.uid()
      and s.session_id = p_session_id
      and s.is_active
  );
$$;

create or replace function public.release_active_device_session(p_session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.active_device_sessions s
  set is_active = false,
      updated_at = now()
  where s.user_id = auth.uid()
    and s.session_id = p_session_id
    and s.is_active;
$$;

revoke all on function public.claim_active_device_session(uuid) from public, anon;
revoke all on function public.is_active_device_session(uuid) from public, anon;
revoke all on function public.release_active_device_session(uuid) from public, anon;
grant execute on function public.claim_active_device_session(uuid) to authenticated;
grant execute on function public.is_active_device_session(uuid) to authenticated;
grant execute on function public.release_active_device_session(uuid) to authenticated;
