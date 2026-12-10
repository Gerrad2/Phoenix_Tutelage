-- ============================================================
-- 20261204000016_ai_notifications_media.sql
-- AI providers and usage, learning memory, notifications,
-- push devices, media assets, exam results view.
-- Runs after 20261204000015_consent_and_privacy.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Allow 'media' as a file purpose (from file 4)
-- ------------------------------------------------------------
alter table public.file_assets drop constraint file_assets_purpose_check;
alter table public.file_assets add constraint file_assets_purpose_check
  check (purpose in ('tutor_upload', 'import_source', 'avatar', 'ai_attachment', 'lesson_video', 'media'));

-- ------------------------------------------------------------
-- 1. AI providers: switched off until enabled. No keys stored here.
-- ------------------------------------------------------------
create table public.ai_providers (
  code                text primary key
                      check (code in ('anthropic', 'openai', 'google_gemini', 'deepseek')),
  enabled             boolean not null default false,
  default_model       text not null
                      check (char_length(default_model) between 1 and 120),
  daily_token_budget  bigint not null default 0
                      check (daily_token_budget >= 0),
  updated_by          uuid
                      references public.auth_users(id) on delete restrict,
  updated_at          timestamptz not null default now()
);

insert into public.ai_providers (code, default_model) values
  ('anthropic',     'to-be-set'),
  ('openai',        'to-be-set'),
  ('google_gemini', 'to-be-set'),
  ('deepseek',      'to-be-set')
on conflict (code) do nothing;

create table public.ai_usage_daily (
  provider      text not null
                references public.ai_providers(code) on delete restrict,
  usage_date    date not null,
  requests      integer not null default 0 check (requests >= 0),
  tokens_in     bigint not null default 0 check (tokens_in >= 0),
  tokens_out    bigint not null default 0 check (tokens_out >= 0),
  primary key (provider, usage_date)
);

-- Gate before every AI call: provider on, budget left, student consented, account usable
create or replace function public.auth_ai_allowed(p_provider text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  p        public.ai_providers%rowtype;
  v_used   bigint;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select * into p from public.ai_providers where code = p_provider;
  if not found or not p.enabled then
    return false;
  end if;

  if not private.auth_has_consent(v_actor, 'ai_processing') then
    return false;
  end if;

  select coalesce(u.tokens_in + u.tokens_out, 0) into v_used
  from public.ai_usage_daily u
  where u.provider = p_provider
    and u.usage_date = (now() at time zone 'Africa/Lagos')::date;

  return coalesce(v_used, 0) < p.daily_token_budget;
end $$;

revoke all on function public.auth_ai_allowed(text) from public;
grant execute on function public.auth_ai_allowed(text) to phoenix_auth_backend;

-- Record usage after a call. Totals only; no prompts or answers stored.
create or replace function public.auth_record_ai_usage(
  p_provider   text,
  p_tokens_in  bigint,
  p_tokens_out bigint
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_tokens_in < 0 or p_tokens_out < 0 then
    raise exception 'token counts cannot be negative' using errcode = '22023';
  end if;
  insert into public.ai_usage_daily (provider, usage_date, requests, tokens_in, tokens_out)
  values (p_provider, (now() at time zone 'Africa/Lagos')::date, 1, p_tokens_in, p_tokens_out)
  on conflict (provider, usage_date) do update
    set requests   = public.ai_usage_daily.requests + 1,
        tokens_in  = public.ai_usage_daily.tokens_in + excluded.tokens_in,
        tokens_out = public.ai_usage_daily.tokens_out + excluded.tokens_out;
end $$;

revoke all on function public.auth_record_ai_usage(text, bigint, bigint) from public;
grant execute on function public.auth_record_ai_usage(text, bigint, bigint) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 2. Learning memory: short structured notes, student-controlled
-- ------------------------------------------------------------
create table public.memory_items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null
               references public.auth_users(id) on delete restrict,
  kind         text not null
               check (kind in ('strength', 'weakness', 'misconception', 'preference', 'goal', 'revision_priority')),
  subject_id   uuid
               references public.subjects(id) on delete restrict,
  topic_id     uuid,
  note         text not null
               check (char_length(btrim(note)) between 1 and 500),
  source       text not null
               check (source in ('student_entered')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint memory_items_topic_same_subject
    foreign key (topic_id, subject_id)
    references public.topics(id, subject_id) on delete restrict
);

create index memory_items_user_idx on public.memory_items (user_id, created_at desc);

create trigger memory_items_owner
  before insert or update on public.memory_items
  for each row execute function private.guard_owner_write();

create or replace function public.auth_add_memory_item(
  p_kind       text,
  p_subject    uuid,
  p_topic      uuid,
  p_note       text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_count integer;
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select count(*) into v_count from public.memory_items where user_id = v_actor;
  if v_count >= 200 then
    raise exception 'memory is full; delete items first' using errcode = '22023';
  end if;

  insert into public.memory_items (user_id, kind, subject_id, topic_id, note, source)
  values (v_actor, p_kind, p_subject, p_topic, p_note, 'student_entered')
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.auth_add_memory_item(text, uuid, uuid, text) from public;
grant execute on function public.auth_add_memory_item(text, uuid, uuid, text) to phoenix_auth_backend;

create or replace function public.auth_correct_memory_item(p_item uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  update public.memory_items set note = p_note, updated_at = now()
  where id = p_item and user_id = v_actor;
  if not found then
    raise exception 'memory item not found' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.auth_correct_memory_item(uuid, text) from public;
grant execute on function public.auth_correct_memory_item(uuid, text) to phoenix_auth_backend;

-- Permanent delete by the owner. Memory is the student's own data.
create or replace function public.auth_delete_memory_item(p_item uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  delete from public.memory_items where id = p_item and user_id = v_actor;
  if not found then
    raise exception 'memory item not found' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.auth_delete_memory_item(uuid) from public;
grant execute on function public.auth_delete_memory_item(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 3. Notifications: types, preferences, delivery log
-- ------------------------------------------------------------
create table public.notification_types (
  code          text primary key
                check (code ~ '^[a-z_]{3,50}$'),
  category      text not null
                check (category in ('account', 'security', 'learning', 'community', 'competition')),
  essential     boolean not null default false,
  description   text not null
                check (char_length(description) between 1 and 300)
);

insert into public.notification_types (code, category, essential, description) values
  ('account_verification',   'account',     true,  'Verify your email or phone'),
  ('password_changed',       'security',    true,  'Your password was changed'),
  ('security_alert',         'security',    true,  'Unusual sign-in or account activity'),
  ('suspension_notice',      'account',     true,  'Your account or community access was restricted'),
  ('exam_result_released',   'learning',    false, 'Your exam result is available'),
  ('mission_available',      'learning',    false, 'Today''s mission is ready'),
  ('streak_at_risk',         'learning',    false, 'Study today to keep your streak'),
  ('community_reply',        'community',   false, 'Someone replied to your post'),
  ('mention',                'community',   false, 'Someone tagged you'),
  ('competition_result',     'competition', false, 'Your competition result is in')
on conflict (code) do nothing;

create table public.notification_preferences (
  user_id     uuid not null
              references public.auth_users(id) on delete restrict,
  type_code   text not null
              references public.notification_types(code) on delete restrict,
  in_app      boolean not null default true,
  push        boolean not null default true,
  email       boolean not null default false,
  primary key (user_id, type_code)
);

-- Essential notices stay on in app, whatever the student chooses
create or replace function private.guard_notification_preference()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_essential boolean;
begin
  select essential into v_essential from public.notification_types where code = new.type_code;
  if v_essential and not new.in_app then
    raise exception 'essential notices cannot be turned off in app' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger notification_preferences_essential
  before insert or update on public.notification_preferences
  for each row execute function private.guard_notification_preference();

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null
               references public.auth_users(id) on delete restrict,
  type_code    text not null
               references public.notification_types(code) on delete restrict,
  title        text not null
               check (char_length(title) between 1 and 120),
  body         text not null
               check (char_length(body) between 1 and 500),
  dedup_key    text
               check (dedup_key is null or char_length(dedup_key) between 1 and 200),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  constraint notifications_dedup
    unique (user_id, dedup_key)
);

create index notifications_unread_idx
  on public.notifications (user_id, created_at desc) where read_at is null;

-- Only read_at may change, and only once
create or replace function private.guard_notification_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'notifications cannot be deleted by this path' using errcode = '42501';
  end if;
  if new.user_id is distinct from old.user_id
     or new.type_code is distinct from old.type_code
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at
     or new.dedup_key is distinct from old.dedup_key then
    raise exception 'only read state can change' using errcode = '42501';
  end if;
  if old.read_at is not null and new.read_at is distinct from old.read_at then
    raise exception 'read state is already set' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger notifications_update_guard
  before update or delete on public.notifications
  for each row execute function private.guard_notification_update();

-- Send a notice, honouring preferences. Essential notices always reach the app.
create or replace function private.auth_notify(
  p_user      uuid,
  p_type      text,
  p_title     text,
  p_body      text,
  p_dedup     text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_essential boolean;
  v_in_app    boolean;
  v_id        uuid;
begin
  select essential into v_essential from public.notification_types where code = p_type;
  if not found then
    raise exception 'unknown notification type' using errcode = '22023';
  end if;

  select coalesce(np.in_app, true) into v_in_app
  from (select 1) s
  left join public.notification_preferences np
    on np.user_id = p_user and np.type_code = p_type;

  if not (v_essential or v_in_app) then
    return null;
  end if;

  insert into public.notifications (user_id, type_code, title, body, dedup_key)
  values (p_user, p_type, p_title, p_body, p_dedup)
  on conflict (user_id, dedup_key) do nothing
  returning id into v_id;

  return v_id;
end $$;

revoke all on function private.auth_notify(uuid, text, text, text, text) from public;

-- Student sets their own preference (essential types stay in app)
create or replace function public.auth_set_notification_pref(
  p_type   text,
  p_channel text,
  p_value  boolean
)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  if p_channel not in ('in_app', 'push', 'email') then
    raise exception 'unknown channel' using errcode = '22023';
  end if;

  insert into public.notification_preferences (user_id, type_code)
  values (v_actor, p_type)
  on conflict (user_id, type_code) do nothing;

  execute format(
    'update public.notification_preferences set %I = $1 where user_id = $2 and type_code = $3',
    p_channel)
  using p_value, v_actor, p_type;
end $$;

revoke all on function public.auth_set_notification_pref(text, text, boolean) from public;
grant execute on function public.auth_set_notification_pref(text, text, boolean) to phoenix_auth_backend;

-- Mark read (owner only, once)
create or replace function public.auth_mark_read(p_notification uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  update public.notifications set read_at = now()
  where id = p_notification and user_id = v_actor and read_at is null;
end $$;

revoke all on function public.auth_mark_read(uuid) from public;
grant execute on function public.auth_mark_read(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 4. Push devices: token stored encrypted, looked up by hash
-- ------------------------------------------------------------
create table public.push_devices (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null
                   references public.auth_users(id) on delete restrict,
  platform         text not null
                   check (platform in ('android', 'ios', 'web')),
  token_hash       text not null
                   check (char_length(token_hash) between 32 and 200),
  token_encrypted  bytea not null,
  created_at       timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  revoked_at       timestamptz,
  constraint push_devices_token_per_user
    unique (user_id, token_hash)
);

create trigger push_devices_owner
  before insert on public.push_devices
  for each row execute function private.guard_owner_write();

create or replace function public.auth_revoke_push_device(p_device uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  update public.push_devices set revoked_at = now()
  where id = p_device and user_id = v_actor and revoked_at is null;
end $$;

revoke all on function public.auth_revoke_push_device(uuid) from public;
grant execute on function public.auth_revoke_push_device(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 5. Media assets: images need alt text; media must be scanned
-- ------------------------------------------------------------
create table public.media_assets (
  id              uuid primary key default gen_random_uuid(),
  file_asset_id   uuid not null unique
                  references public.file_assets(id) on delete restrict,
  kind            text not null
                  check (kind in ('image', 'diagram')),
  alt_text        text
                  check (alt_text is null or char_length(alt_text) between 1 and 500),
  width_px        integer
                  check (width_px is null or width_px between 1 and 10000),
  height_px       integer
                  check (height_px is null or height_px between 1 and 10000),
  created_by      uuid not null
                  references public.auth_users(id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint media_assets_alt_required
    check (kind <> 'image' or alt_text is not null)
);

create or replace function private.guard_media_asset()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_purpose text; v_scan public.file_scan_status;
begin
  select purpose, scan_status into v_purpose, v_scan
  from public.file_assets where id = new.file_asset_id;
  if v_purpose <> 'media' or v_scan <> 'clean' then
    raise exception 'media must be a clean media file' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger media_assets_guard
  before insert on public.media_assets
  for each row execute function private.guard_media_asset();

-- ------------------------------------------------------------
-- 6. Exam results: visible only after release
-- ------------------------------------------------------------
create view public.exam_results_visible
with (security_invoker = true) as
select
  a.id            as attempt_id,
  a.exam_id,
  a.user_id,
  a.status,
  a.score,
  a.max_score,
  a.submitted_at
from public.exam_attempts a
join public.exams e on e.id = a.exam_id
where a.status <> 'in_progress'
  and (e.results_release = 'immediate' or e.results_released_at is not null);

-- ------------------------------------------------------------
-- 7. Security: backend only
-- ------------------------------------------------------------
alter table public.ai_providers              enable row level security;
alter table public.ai_usage_daily            enable row level security;
alter table public.memory_items              enable row level security;
alter table public.notification_types        enable row level security;
alter table public.notification_preferences  enable row level security;
alter table public.notifications             enable row level security;
alter table public.push_devices              enable row level security;
alter table public.media_assets              enable row level security;

revoke all on public.ai_providers, public.ai_usage_daily, public.memory_items,
              public.notification_types, public.notification_preferences,
              public.notifications, public.push_devices, public.media_assets,
              public.exam_results_visible
  from anon, authenticated;

-- ------------------------------------------------------------
-- 8. Backend grants
--     Memory and notifications change only through the functions above.
-- ------------------------------------------------------------
grant select                 on public.ai_providers, public.ai_usage_daily to phoenix_auth_backend;
grant select, insert, update on public.ai_providers                        to phoenix_auth_backend;
grant select                 on public.memory_items                        to phoenix_auth_backend;
grant select                 on public.notification_types                  to phoenix_auth_backend;
grant select                 on public.notification_preferences            to phoenix_auth_backend;
grant select                 on public.notifications                       to phoenix_auth_backend;
grant select, insert, update on public.push_devices                        to phoenix_auth_backend;
grant select, insert         on public.media_assets                        to phoenix_auth_backend;
grant select                 on public.exam_results_visible                to phoenix_auth_backend;

commit;