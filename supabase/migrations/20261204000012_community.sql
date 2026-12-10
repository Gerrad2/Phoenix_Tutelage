-- ============================================================
-- 20261204000012_community.sql
-- Study groups, memberships, join requests, posts, comments,
-- reactions, reports, moderation cases and actions.
-- Runs after 20261204000011_missions.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Enums
-- ------------------------------------------------------------
create type public.moderation_state as enum ('visible', 'hidden', 'removed');

-- ------------------------------------------------------------
-- 1. Study groups
-- ------------------------------------------------------------
create table public.study_groups (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null
                     check (char_length(name) between 3 and 80),
  description        text
                     check (description is null or char_length(description) <= 1000),
  subject_id         uuid
                     references public.subjects(id) on delete restrict,
  visibility         text not null default 'private'
                     check (visibility in ('public', 'private')),
  status             text not null default 'active'
                     check (status in ('active', 'under_review', 'closed', 'archived')),
  is_locked          boolean not null default false,
  locked_at          timestamptz,
  locked_by          uuid
                     references public.auth_users(id) on delete restrict,
  max_members        smallint not null default 50
                     check (max_members between 2 and 500),
  created_by         uuid not null
                     references public.auth_users(id) on delete restrict,
  created_at         timestamptz not null default now(),
  last_active_at     timestamptz not null default now(),
  review_flagged_at  timestamptz,
  closed_at          timestamptz,
  constraint study_groups_closed_consistent
    check ((status in ('closed', 'archived')) = (closed_at is not null)),
  constraint study_groups_lock_consistent
    check (is_locked = false or (locked_at is not null and locked_by is not null))
);

-- Reviewing an inactive group: flag only. Never automatic deletion.
create or replace function private.guard_group_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status in ('closed', 'archived') and new.status <> old.status then
    raise exception 'closed or archived group cannot change status' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger study_groups_status_guard
  before update on public.study_groups
  for each row execute function private.guard_group_status();

-- ------------------------------------------------------------
-- Group admins: owner, moderator, or a site role with community:moderate
-- ------------------------------------------------------------
create or replace function private.auth_is_group_admin(p_group uuid, p_user uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (
    select 1 from public.group_memberships m
    where m.group_id = p_group and m.user_id = p_user
      and m.status = 'active' and m.member_role in ('owner', 'moderator')
  )
  or exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_name = ur.role_name
    where ur.user_id = p_user and ur.revoked_at is null
      and rp.permission = 'community:moderate'
  );
end $$;

revoke all on function private.auth_is_group_admin(uuid, uuid) from public;

-- ------------------------------------------------------------
-- Lock history: append-only
-- ------------------------------------------------------------
create table public.group_lock_events (
  id          bigint generated always as identity primary key,
  group_id    uuid not null
              references public.study_groups(id) on delete restrict,
  actor_id    uuid not null
              references public.auth_users(id) on delete restrict,
  locked      boolean not null,
  reason      text not null
              check (char_length(btrim(reason)) between 1 and 500),
  created_at  timestamptz not null default now()
);

create trigger group_lock_events_no_mutation
  before update or delete on public.group_lock_events
  for each row execute function public.auth_block_mutation();

-- ------------------------------------------------------------
-- Lock or unlock a group. Admins only.
-- ------------------------------------------------------------
create or replace function public.auth_set_group_lock(
  p_group   uuid,
  p_locked  boolean,
  p_reason  text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  g        public.study_groups%rowtype;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select * into g from public.study_groups where id = p_group for update;
  if not found then
    raise exception 'group not found' using errcode = 'P0002';
  end if;
  if g.status <> 'active' then
    raise exception 'only active groups can be locked or unlocked' using errcode = '42501';
  end if;
  if not private.auth_is_group_admin(p_group, v_actor) then
    raise exception 'only group admins can lock or unlock' using errcode = '42501';
  end if;
  if g.is_locked = p_locked then
    raise exception 'group is already % ', case when p_locked then 'locked' else 'unlocked' end
      using errcode = '22023';
  end if;

  update public.study_groups set
    is_locked = p_locked,
    locked_at = case when p_locked then now() else null end,
    locked_by = case when p_locked then v_actor else null end
  where id = p_group;

  insert into public.group_lock_events (group_id, actor_id, locked, reason)
  values (p_group, v_actor, p_locked, p_reason);
end $$;

revoke all on function public.auth_set_group_lock(uuid, boolean, text) from public;
grant execute on function public.auth_set_group_lock(uuid, boolean, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 2. Memberships
-- ------------------------------------------------------------
create table public.group_memberships (
  group_id    uuid not null
              references public.study_groups(id) on delete restrict,
  user_id     uuid not null
              references public.auth_users(id) on delete restrict,
  member_role text not null default 'member'
              check (member_role in ('member', 'moderator', 'owner')),
  status      text not null default 'active'
              check (status in ('active', 'left', 'removed', 'blocked')),
  joined_at   timestamptz not null default now(),
  ended_at    timestamptz,
  primary key (group_id, user_id),
  constraint group_memberships_ended_consistent
    check ((status = 'active') = (ended_at is null))
);

create index group_memberships_user_idx
  on public.group_memberships (user_id) where status = 'active';

-- ------------------------------------------------------------
-- 3. Join requests
-- ------------------------------------------------------------
create table public.membership_requests (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null
                references public.study_groups(id) on delete restrict,
  user_id       uuid not null
                references public.auth_users(id) on delete restrict,
  status        text not null default 'pending'
                check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  requested_at  timestamptz not null default now(),
  decided_by    uuid
                references public.auth_users(id) on delete restrict,
  decided_at    timestamptz,
  constraint membership_requests_decision_consistent
    check ((status = 'pending') = (decided_at is null and decided_by is null)),
  constraint membership_requests_no_self_decision
    check (decided_by is null or decided_by <> user_id)
);

create unique index membership_requests_one_pending
  on public.membership_requests (group_id, user_id) where status = 'pending';

-- Only one active membership per student per group; blocked students cannot re-request
create or replace function private.guard_join_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if exists (
      select 1 from public.group_memberships m
      where m.group_id = new.group_id and m.user_id = new.user_id
        and m.status in ('active', 'blocked')
    ) then
      raise exception 'already a member or blocked from this group' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.study_groups g
      where g.id = new.group_id and g.status = 'active'
    ) then
      raise exception 'group is not accepting requests' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger membership_requests_guard
  before insert on public.membership_requests
  for each row execute function private.guard_join_request();

-- ------------------------------------------------------------
-- 4. Posts, comments, reactions
-- ------------------------------------------------------------
create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null
              references public.study_groups(id) on delete restrict,
  author_id   uuid not null
              references public.auth_users(id) on delete restrict,
  body        text not null
              check (char_length(body) between 1 and 10000),
  state       public.moderation_state not null default 'visible',
  created_at  timestamptz not null default now(),
  edited_at   timestamptz,
  unique (id, group_id)
);

create index posts_group_idx on public.posts (group_id, created_at desc);

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null
              references public.posts(id) on delete restrict,
  author_id   uuid not null
              references public.auth_users(id) on delete restrict,
  body        text not null
              check (char_length(body) between 1 and 5000),
  state       public.moderation_state not null default 'visible',
  created_at  timestamptz not null default now(),
  edited_at   timestamptz
);

create index comments_post_idx on public.comments (post_id, created_at);

create table public.post_reactions (
  post_id     uuid not null
              references public.posts(id) on delete restrict,
  user_id     uuid not null
              references public.auth_users(id) on delete restrict,
  kind        text not null
              check (kind in ('helpful', 'like')),
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- Only active members of an active group can post, comment, or react
create or replace function private.guard_member_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_group   uuid;
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_ok      boolean;
  v_locked  boolean;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  if tg_table_name = 'posts' then
    v_group := new.group_id;
  else
    select p.group_id into v_group from public.posts p where p.id = new.post_id;
  end if;

  select exists (
    select 1
    from public.group_memberships m
    join public.study_groups g on g.id = m.group_id
    where m.group_id = v_group and m.user_id = v_actor
      and m.status = 'active' and g.status = 'active'
  ) into v_ok;

  if not v_ok then
    raise exception 'only active members of an active group can write here' using errcode = '42501';
  end if;

  -- Locked groups: only admins send messages. Reactions are not messages.
  if tg_table_name <> 'post_reactions' then
    select g.is_locked into v_locked from public.study_groups g where g.id = v_group;
    if v_locked and not private.auth_is_group_admin(v_group, v_actor) then
      raise exception 'this group is locked; only admins can send messages' using errcode = '42501';
    end if;
  end if;

  if tg_table_name in ('posts', 'comments') then
    if new.author_id <> v_actor then
      raise exception 'authors can only write as themselves' using errcode = '42501';
    end if;
  else
    if new.user_id <> v_actor then
      raise exception 'reactions can only be added as yourself' using errcode = '42501';
    end if;
  end if;

  return new;
end $$;
-- ------------------------------------------------------------
-- @ mentions: saved per message, checked against group membership
-- ------------------------------------------------------------
create table public.message_mentions (
  id                 bigint generated always as identity primary key,
  group_id           uuid not null
                     references public.study_groups(id) on delete restrict,
  post_id            uuid
                     references public.posts(id) on delete restrict,
  comment_id         uuid
                     references public.comments(id) on delete restrict,
  mentioned_user_id  uuid not null
                     references public.auth_users(id) on delete restrict,
  created_at         timestamptz not null default now(),
  constraint message_mentions_one_target
    check (num_nonnulls(post_id, comment_id) = 1)
);

create unique index message_mentions_post_key
  on public.message_mentions (post_id, mentioned_user_id) where post_id is not null;
create unique index message_mentions_comment_key
  on public.message_mentions (comment_id, mentioned_user_id) where comment_id is not null;

create or replace function private.guard_message_mention()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_group   uuid;
  v_count   integer;
begin
  -- The message must belong to the stated group
  if new.post_id is not null then
    select p.group_id into v_group from public.posts p where p.id = new.post_id;
  else
    select p.group_id into v_group from public.comments c
    join public.posts p on p.id = c.post_id where c.id = new.comment_id;
  end if;
  if v_group is distinct from new.group_id then
    raise exception 'mention group does not match the message' using errcode = '23514';
  end if;

  -- Tagged person must be an active member of this group
  if not exists (
    select 1 from public.group_memberships m
    where m.group_id = new.group_id and m.user_id = new.mentioned_user_id
      and m.status = 'active'
  ) then
    raise exception 'can only tag active members of this group' using errcode = '42501';
  end if;

  -- Cap tags per message
  select count(*) into v_count from public.message_mentions
  where (post_id is not distinct from new.post_id)
    and (comment_id is not distinct from new.comment_id);
  if v_count >= 20 then
    raise exception 'a message can tag at most 20 people' using errcode = '22023';
  end if;

  return new;
end $$;

create trigger message_mentions_guard
  before insert on public.message_mentions
  for each row execute function private.guard_message_mention();

create trigger message_mentions_no_mutation
  before update or delete on public.message_mentions
  for each row execute function public.auth_block_mutation();
  
-- ------------------------------------------------------------
-- 5. Reports and moderation cases
-- ------------------------------------------------------------
create table public.content_reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null
               references public.auth_users(id) on delete restrict,
  post_id      uuid
               references public.posts(id) on delete restrict,
  comment_id   uuid
               references public.comments(id) on delete restrict,
  reason       text not null
               check (char_length(reason) between 1 and 2000),
  status       text not null default 'open'
               check (status in ('open', 'actioned', 'dismissed')),
  created_at   timestamptz not null default now(),
  constraint content_reports_one_target
    check (num_nonnulls(post_id, comment_id) = 1)
);

create table public.moderation_cases (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null unique
                references public.content_reports(id) on delete restrict,
  assigned_to   uuid
                references public.auth_users(id) on delete restrict,
  status        text not null default 'open'
                check (status in ('open', 'assigned', 'escalated', 'closed')),
  created_at    timestamptz not null default now(),
  closed_at     timestamptz,
  constraint moderation_cases_closed_consistent
    check ((status = 'closed') = (closed_at is not null))
);

-- Report: creates the report and its case together
create or replace function public.auth_report_content(
  p_post    uuid,
  p_comment uuid,
  p_reason  text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_author uuid;
  v_report uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  if p_post is not null then
    select author_id into v_author from public.posts where id = p_post;
  else
    select author_id into v_author from public.comments where id = p_comment;
  end if;
  if v_author is null then
    raise exception 'content not found' using errcode = 'P0002';
  end if;
  if v_author = v_actor then
    raise exception 'cannot report your own content' using errcode = '42501';
  end if;

  insert into public.content_reports (reporter_id, post_id, comment_id, reason)
  values (v_actor, p_post, p_comment, p_reason)
  returning id into v_report;

  insert into public.moderation_cases (report_id) values (v_report);
  return v_report;
end $$;

revoke all on function public.auth_report_content(uuid, uuid, text) from public;
grant execute on function public.auth_report_content(uuid, uuid, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 6. Moderation actions: append-only log
-- ------------------------------------------------------------
create table public.moderation_actions (
  id          bigint generated always as identity primary key,
  case_id     uuid not null
              references public.moderation_cases(id) on delete restrict,
  actor_id    uuid not null
              references public.auth_users(id) on delete restrict,
  action      text not null
              check (action in ('hide', 'restore', 'remove', 'warn', 'escalate', 'dismiss')),
  reason      text
              check (reason is null or char_length(reason) <= 2000),
  created_at  timestamptz not null default now()
);

create trigger moderation_actions_no_mutation
  before update or delete on public.moderation_actions
  for each row execute function public.auth_block_mutation();

-- Apply a moderation action. Requires the permission with MFA.
-- Moderators cannot act on their own content or on their own report.
create or replace function public.auth_moderate_case(
  p_case   uuid,
  p_action text,
  p_reason text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  c         public.moderation_cases%rowtype;
  r         public.content_reports%rowtype;
  v_author  uuid;
  v_state   public.moderation_state;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  perform private.auth_require_permission(v_actor, 'community:moderate');

  select * into c from public.moderation_cases where id = p_case for update;
  if not found or c.status = 'closed' then
    raise exception 'case not open' using errcode = '42501';
  end if;

  select * into r from public.content_reports where id = c.report_id;

  if v_actor = r.reporter_id then
    raise exception 'reporter cannot moderate their own report' using errcode = '42501';
  end if;

  if r.post_id is not null then
    select author_id into v_author from public.posts where id = r.post_id;
  else
    select author_id into v_author from public.comments where id = r.comment_id;
  end if;
  if v_actor = v_author then
    raise exception 'cannot moderate your own content' using errcode = '42501';
  end if;

  if p_action not in ('hide', 'restore', 'remove', 'warn', 'escalate', 'dismiss') then
    raise exception 'unknown action' using errcode = '22023';
  end if;

  v_state := case p_action
    when 'hide'    then 'hidden'
    when 'remove'  then 'removed'
    when 'restore' then 'visible'
    else null end;

  if v_state is not null then
    if r.post_id is not null then
      update public.posts set state = v_state where id = r.post_id;
    else
      update public.comments set state = v_state where id = r.comment_id;
    end if;
  end if;

  insert into public.moderation_actions (case_id, actor_id, action, reason)
  values (p_case, v_actor, p_action, p_reason);

  update public.moderation_cases set
    status      = case
                    when p_action = 'escalate' then 'escalated'
                    when p_action = 'dismiss'  then 'closed'
                    when p_action in ('hide', 'remove', 'warn', 'restore') then 'closed'
                    else status end,
    assigned_to = coalesce(assigned_to, v_actor),
    closed_at   = case when p_action in ('dismiss', 'hide', 'remove', 'warn', 'restore')
                       then now() else closed_at end
  where id = p_case;

  update public.content_reports set
    status = case when p_action = 'dismiss' then 'dismissed'
                  when p_action in ('hide', 'remove', 'warn', 'restore') then 'actioned'
                  else status end
  where id = r.id;
end $$;

revoke all on function public.auth_moderate_case(uuid, text, text) from public;
grant execute on function public.auth_moderate_case(uuid, text, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 7. Security: backend only
-- ------------------------------------------------------------
alter table public.study_groups          enable row level security;
alter table public.group_memberships     enable row level security;
alter table public.membership_requests   enable row level security;
alter table public.posts                 enable row level security;
alter table public.comments              enable row level security;
alter table public.post_reactions        enable row level security;
alter table public.content_reports       enable row level security;
alter table public.moderation_cases      enable row level security;
alter table public.moderation_actions    enable row level security;
alter table public.message_mentions     enable row level security;
alter table public.group_lock_events    enable row level security;

revoke all on public.study_groups, public.group_memberships, public.membership_requests,
              public.posts, public.comments, public.post_reactions,
              public.content_reports, public.moderation_cases, public.moderation_actions
  from anon, authenticated;
revoke all on public.message_mentions, public.group_lock_events from anon, authenticated;

-- ------------------------------------------------------------
-- 8. Backend grants
--     Groups and memberships: insert and update for the functions and owners.
--     Content: insert only, edits and removals through the guards above.
-- ------------------------------------------------------------
grant select, insert, update on public.study_groups, public.group_memberships,
                                public.membership_requests to phoenix_auth_backend;
grant select, insert         on public.posts, public.comments,
                                public.post_reactions,
                                public.content_reports,
                                public.moderation_cases     to phoenix_auth_backend;
grant select                 on public.moderation_actions   to phoenix_auth_backend;
grant select, insert on public.message_mentions, public.group_lock_events to phoenix_auth_backend;

commit;