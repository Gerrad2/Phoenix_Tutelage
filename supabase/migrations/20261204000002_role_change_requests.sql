-- ============================================================
-- 20261204000002_role_change_requests.sql
-- Approval workflow for role grants and revokes.
-- Runs after 20261204000001_identity_roles.sql.
-- Only auth_decide_role_request() changes requests or grants.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Requests
create table public.role_change_requests (
  id              uuid primary key default gen_random_uuid(),
  target_user_id  uuid not null
                  references public.auth_users(id) on delete restrict,
  role_name       text not null
                  references public.roles(name) on delete restrict,
  action          text not null
                  check (action in ('grant', 'revoke')),
  reason          text not null
                  check (length(btrim(reason)) > 0),
  requested_by    uuid not null
                  references public.auth_users(id) on delete restrict,
  requested_at    timestamptz not null default now(),
  status          text not null default 'pending'
                  check (status in ('pending', 'approved', 'rejected')),
  decided_by      uuid
                  references public.auth_users(id) on delete restrict,
  decided_at      timestamptz,
  decision_note   text,

  -- No self-request
  constraint role_change_requests_not_self
    check (target_user_id <> requested_by),
  -- No self-approval
  constraint role_change_requests_decider_not_requester
    check (decided_by is null or decided_by <> requested_by),
  -- main_admin is bootstrapped by an operator, never by request
  constraint role_change_requests_no_main_admin
    check (role_name <> 'main_admin'),
  -- Decision fields are set together, and only when decided
  constraint role_change_requests_decision_consistent
    check (
      (status = 'pending' and decided_by is null and decided_at is null)
      or (status in ('approved', 'rejected') and decided_by is not null and decided_at is not null)
    ),
  constraint role_change_requests_decided_after_requested
    check (decided_at is null or decided_at >= requested_at)
);

-- Only one open request per user, role and action
create unique index role_change_requests_one_pending_key
  on public.role_change_requests (target_user_id, role_name, action)
  where status = 'pending';

create index role_change_requests_status_idx
  on public.role_change_requests (status, requested_at desc);

-- 2. Decision function: the only path that changes a request or a role grant.
create or replace function public.auth_decide_role_request(
  p_request_id uuid,
  p_approve    boolean,
  p_note       text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v        public.role_change_requests%rowtype;
  v_actor  uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set';
  end if;

  select * into v
  from public.role_change_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'request not found';
  end if;
  if v.status <> 'pending' then
    raise exception 'request already decided';
  end if;
  if v_actor = v.requested_by then
    raise exception 'self-approval is not allowed';
  end if;

  -- Admin and security admin changes need a main_admin decision
  if v.role_name in ('administrator', 'security_admin') and not exists (
    select 1 from public.user_roles ur
    where ur.user_id = v_actor and ur.role_name = 'main_admin' and ur.revoked_at is null
  ) then
    raise exception 'only main_admin can decide administrator or security_admin changes';
  end if;

  if not p_approve then
    update public.role_change_requests
       set status = 'rejected', decided_by = v_actor, decided_at = now(), decision_note = p_note
     where id = p_request_id;
    return;
  end if;

  if v.action = 'grant' then
    -- Promotion path: tutor -> moderator -> administrator
    if v.role_name = 'moderator' and not exists (
      select 1 from public.user_roles
      where user_id = v.target_user_id and role_name = 'tutor' and revoked_at is null
    ) then
      raise exception 'target must hold an active tutor role first';
    end if;
    if v.role_name = 'administrator' and not exists (
      select 1 from public.user_roles
      where user_id = v.target_user_id and role_name = 'moderator' and revoked_at is null
    ) then
      raise exception 'target must hold an active moderator role first';
    end if;

    insert into public.user_roles (user_id, role_name, granted_by, reason)
    values (v.target_user_id, v.role_name, v.requested_by, v.reason);
  else
    -- Block revoke while a higher role depends on this one
    if v.role_name = 'tutor' and exists (
      select 1 from public.user_roles
      where user_id = v.target_user_id and role_name = 'moderator' and revoked_at is null
    ) then
      raise exception 'cannot revoke tutor while moderator is active; revoke moderator first';
    end if;
    if v.role_name = 'moderator' and exists (
      select 1 from public.user_roles
      where user_id = v.target_user_id and role_name = 'administrator' and revoked_at is null
    ) then
      raise exception 'cannot revoke moderator while administrator is active; revoke administrator first';
    end if;

    update public.user_roles
       set revoked_at = now(), revoked_by = v_actor, reason = v.reason
     where user_id = v.target_user_id and role_name = v.role_name and revoked_at is null;
  end if;

  update public.role_change_requests
     set status = 'approved', decided_by = v_actor, decided_at = now(), decision_note = p_note
   where id = p_request_id;
end $$;

-- 3. Lock down the function: only the backend role may call it
revoke all on function public.auth_decide_role_request(uuid, boolean, text) from public;
grant execute on function public.auth_decide_role_request(uuid, boolean, text) to phoenix_auth_backend;

-- 4. Security
alter table public.role_change_requests enable row level security;
revoke all on public.role_change_requests from anon, authenticated;

-- 5. Backend grants: insert and read requests. No direct update or delete.
grant select, insert on public.role_change_requests to phoenix_auth_backend;

commit;