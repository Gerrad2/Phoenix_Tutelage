-- ============================================================
-- 20261204000015_consent_and_privacy.sql
-- Consent categories, policy versions, consent log,
-- privacy requests. Runs after 20261204000014_arena_and_xp.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Policy versions: consent is tied to a published, effective version
-- ------------------------------------------------------------
create table public.consent_policy_versions (
  version        text primary key
                 check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(-[a-z0-9]+)?$'),
  summary        text not null
                 check (char_length(btrim(summary)) between 1 and 2000),
  status         text not null default 'draft'
                 check (status in ('draft', 'published', 'withdrawn')),
  published_at   timestamptz,
  effective_at   timestamptz,
  created_at     timestamptz not null default now(),
  constraint consent_policy_published_consistent
    check ((status = 'draft') or (published_at is not null and effective_at is not null)),
  constraint consent_policy_effective_after_published
    check (effective_at is null or published_at is null or effective_at >= published_at)
);

-- Published versions are final: text and dates cannot change
create or replace function private.guard_policy_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'policy versions cannot be deleted' using errcode = '42501';
  end if;
  if old.status <> 'draft' and (new.summary is distinct from old.summary
     or new.effective_at is distinct from old.effective_at
     or new.published_at is distinct from old.published_at) then
    raise exception 'published policy versions are final' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger consent_policy_versions_guard
  before update or delete on public.consent_policy_versions
  for each row execute function private.guard_policy_version();

-- ------------------------------------------------------------
-- 2. Consent categories: fixed list, changed only by migration
-- ------------------------------------------------------------
create table public.consent_categories (
  code         text primary key
               check (code in (
                 'ai_processing',
                 'third_party_media',
                 'cross_feature_recommendations',
                 'group_profile_visibility'
               )),
  description  text not null
               check (char_length(description) between 1 and 500)
);

insert into public.consent_categories (code, description) values
  ('ai_processing',                'Ask Pheo may process my questions and learning data'),
  ('third_party_media',            'Lessons may play embedded YouTube or Vimeo videos'),
  ('cross_feature_recommendations','Use my practice results to recommend learning, and the reverse'),
  ('group_profile_visibility',     'Show my display name and profile details to study group members')
on conflict (code) do nothing;

-- ------------------------------------------------------------
-- 3. Consent log: append-only. Current state is the latest row.
-- ------------------------------------------------------------
create table public.consent_events (
  id              bigint generated always as identity primary key,
  user_id         uuid not null
                  references public.auth_users(id) on delete restrict,
  category        text not null
                  references public.consent_categories(code) on delete restrict,
  granted         boolean not null,
  policy_version  text not null
                  references public.consent_policy_versions(version) on delete restrict,
  created_at      timestamptz not null default now()
);

create index consent_events_current_idx
  on public.consent_events (user_id, category, created_at desc, id desc);

create trigger consent_events_no_mutation
  before update or delete on public.consent_events
  for each row execute function public.auth_block_mutation();

-- The check other features call: is consent currently granted?
create or replace function private.auth_has_consent(p_user uuid, p_category text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select ce.granted
    from public.consent_events ce
    where ce.user_id = p_user and ce.category = p_category
    order by ce.created_at desc, ce.id desc
    limit 1
  ), false)
$$;

revoke all on function private.auth_has_consent(uuid, text) from public;

-- Grant or withdraw consent. Withdrawal always works; granting needs an active account.
create or replace function public.auth_set_consent(
  p_category       text,
  p_granted        boolean,
  p_policy_version text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  if p_granted then
    perform private.auth_assert_usable(v_actor, 'account');
    if not exists (
      select 1 from public.consent_policy_versions pv
      where pv.version = p_policy_version
        and pv.status = 'published'
        and pv.effective_at <= clock_timestamp()
    ) then
      raise exception 'policy version is not in effect' using errcode = '42501';
    end if;
  end if;

  insert into public.consent_events (user_id, category, granted, policy_version)
  values (v_actor, p_category, p_granted, p_policy_version);
end $$;

revoke all on function public.auth_set_consent(text, boolean, text) from public;
grant execute on function public.auth_set_consent(text, boolean, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 4. Privacy requests: export, correction, deletion
-- ------------------------------------------------------------
create table public.privacy_requests (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null
                 references public.auth_users(id) on delete restrict,
  kind           text not null
                 check (kind in ('export', 'correction', 'deletion')),
  status         text not null default 'open'
                 check (status in ('open', 'completed', 'rejected')),
  opened_at      timestamptz not null default now(),
  closed_at      timestamptz,
  closed_by      uuid
                 references public.auth_users(id) on delete restrict,
  closure_note   text
                 check (closure_note is null or char_length(closure_note) <= 1000),
  constraint privacy_requests_closed_consistent
    check ((status = 'open') = (closed_at is null and closed_by is null)),
  constraint privacy_requests_no_self_close
    check (closed_by is null or closed_by <> user_id)
);

-- One open request per student per kind
create unique index privacy_requests_one_open_key
  on public.privacy_requests (user_id, kind) where status = 'open';

-- Only the closing fields change, and only once
create or replace function private.guard_privacy_request()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'privacy requests cannot be deleted' using errcode = '42501';
  end if;
  if old.status <> 'open' then
    raise exception 'closed privacy request cannot change' using errcode = '42501';
  end if;
  if new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.opened_at is distinct from old.opened_at then
    raise exception 'only the closing fields can change' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger privacy_requests_guard
  before update or delete on public.privacy_requests
  for each row execute function private.guard_privacy_request();

-- A student opens a request for themselves
create or replace function public.auth_open_privacy_request(p_kind text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  -- Export and correction need no active account; deletion is recorded regardless
  insert into public.privacy_requests (user_id, kind)
  values (v_actor, p_kind)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.auth_open_privacy_request(text) from public;
grant execute on function public.auth_open_privacy_request(text) to phoenix_auth_backend;

-- A security admin or main admin closes a request. MFA required. Not self.
create or replace function public.auth_close_privacy_request(
  p_request uuid,
  p_status  text,
  p_note    text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_require_permission(v_actor, 'security:administer');

  if p_status not in ('completed', 'rejected') then
    raise exception 'invalid closing status' using errcode = '22023';
  end if;

  update public.privacy_requests set
    status = p_status, closed_at = clock_timestamp(),
    closed_by = v_actor, closure_note = p_note
  where id = p_request and status = 'open';

  if not found then
    raise exception 'request not open' using errcode = '42501';
  end if;
end $$;

revoke all on function public.auth_close_privacy_request(uuid, text, text) from public;
grant execute on function public.auth_close_privacy_request(uuid, text, text) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 5. Security: backend only
-- ------------------------------------------------------------
alter table public.consent_policy_versions enable row level security;
alter table public.consent_categories      enable row level security;
alter table public.consent_events          enable row level security;
alter table public.privacy_requests        enable row level security;

revoke all on public.consent_policy_versions, public.consent_categories,
              public.consent_events, public.privacy_requests
  from anon, authenticated;

-- ------------------------------------------------------------
-- 6. Backend grants
-- ------------------------------------------------------------
grant select, insert         on public.consent_policy_versions to phoenix_auth_backend;
grant select                 on public.consent_categories      to phoenix_auth_backend;
grant select                 on public.consent_events          to phoenix_auth_backend;
grant select                 on public.privacy_requests        to phoenix_auth_backend;

commit;