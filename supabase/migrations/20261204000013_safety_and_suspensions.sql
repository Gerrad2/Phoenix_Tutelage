-- ============================================================
-- 20261204000013_safety_and_suspensions.sql
-- Safety signals, suspensions, community activity, account gate.
-- Runs after 20261204000012_community.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Shared gate: is this account allowed to act?
--    p_scope = 'account'   : blocks any active account suspension
--    p_scope = 'community' : also blocks community suspensions
-- ------------------------------------------------------------
create or replace function private.auth_assert_usable(p_user uuid, p_scope text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
begin
  select status into v_status from public.auth_users where id = p_user;
  if v_status is distinct from 'active' then
    raise exception 'account is not active' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.user_suspensions s
    where s.user_id = p_user
      and s.lifted_at is null
      and s.starts_at <= clock_timestamp()
      and (s.ends_at is null or s.ends_at > clock_timestamp())
      and (s.kind = 'account'
           or (p_scope = 'community' and s.kind in ('community_24h', 'community')))
  ) then
    raise exception 'account is suspended' using errcode = '42501';
  end if;
end $$;

revoke all on function private.auth_assert_usable(uuid, text) from public;

-- ------------------------------------------------------------
-- 2. Suspensions
-- ------------------------------------------------------------
create table public.user_suspensions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null
                references public.auth_users(id) on delete restrict,
  kind          text not null
                check (kind in ('community_24h', 'community', 'account')),
  reason        text not null
                check (char_length(btrim(reason)) between 1 and 1000),
  issued_by     uuid not null
                references public.auth_users(id) on delete restrict,
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz,
  lifted_at     timestamptz,
  lifted_by     uuid
                references public.auth_users(id) on delete restrict,
  lift_reason   text
                check (lift_reason is null or char_length(lift_reason) <= 1000),
  constraint user_suspensions_not_self
    check (user_id <> issued_by),
  constraint user_suspensions_24h_fixed
    check (kind <> 'community_24h' or ends_at = starts_at + interval '24 hours'),
  constraint user_suspensions_open_ended
    check (kind = 'community_24h' or ends_at is null),
  constraint user_suspensions_lift_consistent
    check ((lifted_at is null) = (lifted_by is null and lift_reason is null)),
  constraint user_suspensions_lift_after_start
    check (lifted_at is null or lifted_at >= starts_at)
);

-- One open suspension per kind per user
create unique index user_suspensions_one_open_key
  on public.user_suspensions (user_id, kind) where lifted_at is null;

-- Only the lift fields may change, and only once
create or replace function private.guard_suspension_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.lifted_at is not null then
    raise exception 'lifted suspension cannot change' using errcode = '42501';
  end if;
  if new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.reason is distinct from old.reason
     or new.issued_by is distinct from old.issued_by
     or new.starts_at is distinct from old.starts_at
     or new.ends_at is distinct from old.ends_at then
    raise exception 'only the lift fields can change' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger user_suspensions_update_guard
  before update on public.user_suspensions
  for each row execute function private.guard_suspension_update();

create trigger user_suspensions_no_delete
  before delete on public.user_suspensions
  for each row execute function public.auth_block_mutation();

-- Who may act on a target. Main admins are protected by main admins only.
create or replace function private.auth_assert_can_act_on(p_actor uuid, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_actor = p_target then
    raise exception 'cannot act on your own account' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.user_roles ur
    where ur.user_id = p_target and ur.role_name = 'main_admin' and ur.revoked_at is null
  ) and not exists (
    select 1 from public.user_roles ur
    where ur.user_id = p_actor and ur.role_name = 'main_admin' and ur.revoked_at is null
  ) then
    raise exception 'only a main admin can act on a main admin' using errcode = '42501';
  end if;
end $$;

revoke all on function private.auth_assert_can_act_on(uuid, uuid) from public;

-- Set the status-history context, then change status (file 1 trigger logs it)
create or replace function private.auth_set_status(
  p_user uuid, p_status text, p_reason text, p_actor uuid
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
begin
  select ur.role_name into v_role
  from public.user_roles ur
  where ur.user_id = p_actor and ur.revoked_at is null
    and ur.role_name in ('main_admin', 'security_admin')
  order by case ur.role_name when 'main_admin' then 1 else 2 end
  limit 1;

  perform set_config('auth.status_reason', p_reason, true);
  perform set_config('auth.actor_id', p_actor::text, true);
  perform set_config('auth.actor_role', coalesce(v_role, 'unknown'), true);

  update public.auth_users set status = p_status where id = p_user;
end $$;

revoke all on function private.auth_set_status(uuid, text, text, uuid) from public;

-- Issue a suspension
create or replace function public.auth_issue_suspension(
  p_user   uuid,
  p_kind   text,
  p_reason text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_id    uuid;
  v_status text;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  perform private.auth_require_permission(v_actor, 'account:suspend');
  perform private.auth_assert_can_act_on(v_actor, p_user);

  if p_kind not in ('community_24h', 'community', 'account') then
    raise exception 'unknown suspension kind' using errcode = '22023';
  end if;

  insert into public.user_suspensions (user_id, kind, reason, issued_by, ends_at)
  values (
    p_user, p_kind, p_reason, v_actor,
    case when p_kind = 'community_24h' then now() + interval '24 hours' else null end
  )
  returning id into v_id;

  if p_kind = 'account' then
    select status into v_status from public.auth_users where id = p_user;
    if v_status <> 'active' then
      raise exception 'account must be active to suspend it' using errcode = '42501';
    end if;
    perform private.auth_set_status(p_user, 'suspended', p_reason, v_actor);
  end if;

  insert into public.auth_security_events (user_id, event_type, severity, metadata)
  values (p_user, 'suspension_issued', 'warning',
          jsonb_build_object('suspension_id', v_id, 'kind', p_kind));

  return v_id;
end $$;

revoke all on function public.auth_issue_suspension(uuid, text, text) from public;
grant execute on function public.auth_issue_suspension(uuid, text, text) to phoenix_auth_backend;

-- Lift a suspension. Account suspensions restore the account when no other remains.
create or replace function public.auth_lift_suspension(
  p_suspension uuid,
  p_reason     text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  s       public.user_suspensions%rowtype;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  perform private.auth_require_permission(v_actor, 'account:suspend');

  select * into s from public.user_suspensions where id = p_suspension for update;
  if not found or s.lifted_at is not null then
    raise exception 'no open suspension' using errcode = '42501';
  end if;
  perform private.auth_assert_can_act_on(v_actor, s.user_id);

  update public.user_suspensions set
    lifted_at = now(), lifted_by = v_actor, lift_reason = p_reason
  where id = p_suspension;

  if s.kind = 'account' and not exists (
    select 1 from public.user_suspensions
    where user_id = s.user_id and kind = 'account' and lifted_at is null
  ) then
    perform private.auth_set_status(s.user_id, 'active', p_reason, v_actor);
  end if;

  insert into public.auth_security_events (user_id, event_type, severity, metadata)
  values (s.user_id, 'suspension_lifted', 'info',
          jsonb_build_object('suspension_id', p_suspension));
end $$;

revoke all on function public.auth_lift_suspension(uuid, text) from public;
grant execute on function public.auth_lift_suspension(uuid, text) to phoenix_auth_backend;

-- Block suspended or inactive accounts from community writes and reports
create or replace function private.guard_community_usable()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'community');
  return new;
end $$;

create trigger posts_usable
  before insert on public.posts
  for each row execute function private.guard_community_usable();
create trigger comments_usable
  before insert on public.comments
  for each row execute function private.guard_community_usable();
create trigger post_reactions_usable
  before insert on public.post_reactions
  for each row execute function private.guard_community_usable();
create trigger membership_requests_usable
  before insert on public.membership_requests
  for each row execute function private.guard_community_usable();
create trigger content_reports_usable
  before insert on public.content_reports
  for each row execute function private.guard_community_usable();

-- ------------------------------------------------------------
-- 3. Safety signals: detector output only. No message text is stored.
-- ------------------------------------------------------------
create table public.safety_signals (
  id                uuid primary key default gen_random_uuid(),
  subject_user_id   uuid
                    references public.auth_users(id) on delete restrict,
  post_id           uuid
                    references public.posts(id) on delete restrict,
  comment_id        uuid
                    references public.comments(id) on delete restrict,
  signal_type       text not null
                    check (signal_type in ('contact_exchange', 'abuse', 'spam')),
  severity          text not null default 'low'
                    check (severity in ('low', 'high')),
  confidence        numeric(4,3) not null
                    check (confidence between 0 and 1),
  detector_version  text not null
                    check (char_length(detector_version) between 1 and 40),
  status            text not null default 'open'
                    check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  reviewed_by       uuid
                    references public.auth_users(id) on delete restrict,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  constraint safety_signals_one_target
    check (num_nonnulls(post_id, comment_id) <= 1),
  constraint safety_signals_review_consistent
    check ((status = 'open') = (reviewed_by is null and reviewed_at is null)),
  constraint safety_signals_no_self_review
    check (reviewed_by is null or reviewed_by <> subject_user_id)
);

create index safety_signals_open_idx
  on public.safety_signals (severity, created_at) where status = 'open';

-- Review a signal. Moderators with MFA only.
create or replace function public.auth_review_safety_signal(
  p_signal uuid,
  p_status text,
  p_note   text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_open  boolean;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  perform private.auth_require_permission(v_actor, 'community:moderate');

  if p_status not in ('reviewed', 'actioned', 'dismissed') then
    raise exception 'invalid review status' using errcode = '22023';
  end if;

  update public.safety_signals set
    status = p_status, reviewed_by = v_actor, reviewed_at = now()
  where id = p_signal and status = 'open'
  returning true into v_open;

  if not found then
    raise exception 'signal not open' using errcode = '42501';
  end if;
end $$;

revoke all on function public.auth_review_safety_signal(uuid, text, text) from public;
grant execute on function public.auth_review_safety_signal(uuid, text, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 4. Community activity history: append-only
-- ------------------------------------------------------------
create table public.community_activity_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null
              references public.auth_users(id) on delete restrict,
  group_id    uuid
              references public.study_groups(id) on delete restrict,
  event_type  text not null
              check (event_type in (
                'joined', 'left', 'posted', 'commented',
                'reported', 'suspended', 'unsuspended'
              )),
  created_at  timestamptz not null default now()
);

create index community_activity_user_idx
  on public.community_activity_events (user_id, created_at desc);

create trigger community_activity_no_mutation
  before update or delete on public.community_activity_events
  for each row execute function public.auth_block_mutation();

create or replace function private.log_community_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
begin
  if tg_table_name = 'posts' then
    insert into public.community_activity_events (user_id, group_id, event_type)
    values (new.author_id, new.group_id, 'posted');
  elsif tg_table_name = 'comments' then
    select p.group_id into v_group from public.posts p where p.id = new.post_id;
    insert into public.community_activity_events (user_id, group_id, event_type)
    values (new.author_id, v_group, 'commented');
  elsif tg_table_name = 'content_reports' then
    insert into public.community_activity_events (user_id, group_id, event_type)
    values (new.reporter_id, null, 'reported');
  elsif tg_table_name = 'group_memberships' then
    if tg_op = 'INSERT' and new.status = 'active' then
      insert into public.community_activity_events (user_id, group_id, event_type)
      values (new.user_id, new.group_id, 'joined');
    elsif tg_op = 'UPDATE' and old.status = 'active' and new.status <> 'active' then
      insert into public.community_activity_events (user_id, group_id, event_type)
      values (new.user_id, new.group_id, 'left');
    end if;
  end if;
  return new;
end $$;

create trigger posts_activity
  after insert on public.posts
  for each row execute function private.log_community_activity();
create trigger comments_activity
  after insert on public.comments
  for each row execute function private.log_community_activity();
create trigger content_reports_activity
  after insert on public.content_reports
  for each row execute function private.log_community_activity();
create trigger group_memberships_activity
  after insert or update of status on public.group_memberships
  for each row execute function private.log_community_activity();

-- ------------------------------------------------------------
-- 5. Security: backend only
-- ------------------------------------------------------------
alter table public.user_suspensions          enable row level security;
alter table public.safety_signals            enable row level security;
alter table public.community_activity_events enable row level security;

revoke all on public.user_suspensions, public.safety_signals,
              public.community_activity_events
  from anon, authenticated;

-- ------------------------------------------------------------
-- 6. Backend grants
-- ------------------------------------------------------------
grant select on public.user_suspensions, public.community_activity_events to phoenix_auth_backend;
grant select, insert on public.safety_signals                             to phoenix_auth_backend;

commit;