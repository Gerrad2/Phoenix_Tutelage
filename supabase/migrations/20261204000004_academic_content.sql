-- ============================================================
-- 20261204000004_academic_content.sql
-- Lessons, resources, versions, file assets, private bucket.
-- Runs after 20261204000003_academic_taxonomy.sql.
-- Owners link to auth_users (not auth.users).
-- Backend-only access for now. Not yet tested.
-- ============================================================

begin;

-- 1. Enums
create type public.content_status as enum (
  'draft', 'submitted', 'under_review', 'revision_requested',
  'approved', 'published', 'retired'
);

create type public.file_scan_status as enum (
  'pending', 'clean', 'infected', 'failed'
);

-- 2. File assets: clients never write storage objects directly.
--    Uploads go through a server function.
create table public.file_assets (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null
               references public.auth_users(id) on delete restrict,
  purpose      text not null
               check (purpose in ('tutor_upload', 'import_source', 'avatar', 'ai_attachment', 'lesson_video')),
  object_path  text not null unique
               check (object_path ~ '^[0-9a-f-]{36}/[^/]+'),
  mime_type    text not null
               check (char_length(mime_type) between 3 and 120),
  size_bytes   bigint not null
               check (size_bytes between 1 and 524288000),
  sha256       text
               check (sha256 ~ '^[0-9a-f]{64}$'),
  scan_status  public.file_scan_status not null default 'pending',
  quarantined  boolean not null default true,
  created_at   timestamptz not null default now(),
  scanned_at   timestamptz,
  -- Only clean files leave quarantine
  constraint file_assets_quarantine_matches_scan
    check (quarantined = (scan_status <> 'clean')),
  -- Path must start with the owner's id, so files stay with their owner
  constraint file_assets_path_owner
    check (split_part(object_path, '/', 1) = owner_id::text)
);

alter table public.file_assets enable row level security;
revoke all on public.file_assets from anon, authenticated;

-- 3. Private storage bucket (Supabase Storage)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'phoenix-private', 'phoenix-private', false, 524288000,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'
  ]
)
on conflict (id) do nothing;

-- Fail if an existing bucket with this name is not private
do $$
declare b storage.buckets%rowtype;
begin
  select * into b from storage.buckets where id = 'phoenix-private';
  if b.public is distinct from false or b.file_size_limit is distinct from 524288000 then
    raise exception 'phoenix-private bucket exists with non-private settings; fix it before migrating'
      using errcode = '23514';
  end if;
end $$;
-- No storage.objects policies for anon or authenticated.
-- Signed URLs are issued by the server only.

-- 4. Lessons
create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null
              references public.subjects(id) on delete restrict,
  topic_id    uuid not null,
  owner_id    uuid not null
              references public.auth_users(id) on delete restrict,
  created_at  timestamptz not null default now(),
  constraint lessons_topic_same_subject
    foreign key (topic_id, subject_id)
    references public.topics(id, subject_id) on delete restrict,
  unique (id, subject_id)
);

create table public.lesson_versions (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null
                references public.lessons(id) on delete cascade,
  version_no    integer not null check (version_no > 0),
  author_id     uuid not null
                references public.auth_users(id) on delete restrict,
  status        public.content_status not null default 'draft',
  title         text not null
                check (char_length(title) between 1 and 200),
  sections      jsonb not null default '[]'::jsonb
                check (jsonb_typeof(sections) = 'array'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  decided_at    timestamptz,
  published_at  timestamptz,
  unique (lesson_id, version_no),
  unique (id, lesson_id)
);

-- Only one published version per lesson
create unique index lesson_one_published
  on public.lesson_versions (lesson_id)
  where status = 'published';

-- 5. Learning resources
create table public.resources (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null
              references public.subjects(id) on delete restrict,
  topic_id    uuid not null,
  owner_id    uuid not null
              references public.auth_users(id) on delete restrict,
  created_at  timestamptz not null default now(),
  constraint resources_topic_same_subject
    foreign key (topic_id, subject_id)
    references public.topics(id, subject_id) on delete restrict,
  unique (id, subject_id)
);

create table public.resource_versions (
  id             uuid primary key default gen_random_uuid(),
  resource_id    uuid not null
                 references public.resources(id) on delete cascade,
  version_no     integer not null check (version_no > 0),
  author_id      uuid not null
                 references public.auth_users(id) on delete restrict,
  status         public.content_status not null default 'draft',
  title          text not null
                 check (char_length(title) between 1 and 200),
  description    text
                 check (description is null or char_length(description) <= 2000),
  file_asset_id  uuid not null
                 references public.file_assets(id) on delete restrict,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  decided_at     timestamptz,
  published_at   timestamptz,
  unique (resource_id, version_no),
  unique (id, resource_id)
);

create unique index resource_one_published
  on public.resource_versions (resource_id)
  where status = 'published';

-- 6. Version lock: content is frozen once submitted or published.
--    Only status and timestamps may change; content needs a new version.
create or replace function private.guard_version_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'only draft versions can be deleted' using errcode = '42501';
    end if;
    return old;
  end if;

  if old.status not in ('draft', 'revision_requested')
     and (to_jsonb(new) - 'status' - 'updated_at' - 'submitted_at' - 'decided_at' - 'published_at')
         is distinct from
         (to_jsonb(old) - 'status' - 'updated_at' - 'submitted_at' - 'decided_at' - 'published_at')
  then
    raise exception 'content of a submitted or published version is immutable; create a new version'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger lesson_versions_immutable
  before update or delete on public.lesson_versions
  for each row execute function private.guard_version_immutable();

create trigger resource_versions_immutable
  before update or delete on public.resource_versions
  for each row execute function private.guard_version_immutable();

  -- 5b. Lesson videos: uploaded file OR external link, never both
create table public.lesson_videos (
  id                 uuid primary key default gen_random_uuid(),
  lesson_version_id  uuid not null
                     references public.lesson_versions(id) on delete cascade,
  position           smallint not null default 0
                     check (position >= 0),
  title              text not null
                     check (char_length(title) between 1 and 200),
  source_type        text not null
                     check (source_type in ('upload', 'url')),
  file_asset_id      uuid
                     references public.file_assets(id) on delete restrict,
  provider           text
                     check (provider in ('youtube', 'vimeo')),
  video_url          text
                     check (char_length(video_url) <= 300),
  duration_seconds   integer
                     check (duration_seconds is null or duration_seconds between 1 and 43200),
  created_at         timestamptz not null default now(),

  -- Exactly one source, and its fields must match
  constraint lesson_videos_one_source
    check (
      (source_type = 'upload' and file_asset_id is not null
         and provider is null and video_url is null)
      or
      (source_type = 'url' and file_asset_id is null
         and provider is not null and video_url is not null)
    ),
  -- URL must match the allowlisted provider pattern
  constraint lesson_videos_url_allowlist
    check (
      provider is null
      or (provider = 'youtube'
          and video_url ~ '^https://(www\.)?(youtube\.com/watch\?v=|youtu\.be/)[A-Za-z0-9_-]{6,20}$')
      or (provider = 'vimeo'
          and video_url ~ '^https://(www\.)?vimeo\.com/[0-9]{4,12}$')
    ),
  unique (lesson_version_id, position)
);

-- Guard: only on draft or revision versions, and uploads must be clean lesson videos
create or replace function private.guard_lesson_video()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_status  public.content_status;
  v_purpose text;
  v_scan    public.file_scan_status;
begin
  select status into v_status
  from public.lesson_versions
  where id = coalesce(new.lesson_version_id, old.lesson_version_id);

  if v_status not in ('draft', 'revision_requested') then
    raise exception 'videos can only change on draft or revision versions' using errcode = '42501';
  end if;

  if tg_op <> 'DELETE' and new.file_asset_id is not null then
    select purpose, scan_status into v_purpose, v_scan
    from public.file_assets where id = new.file_asset_id;
    if v_purpose <> 'lesson_video' or v_scan <> 'clean' then
      raise exception 'video file must be a clean lesson_video asset' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger lesson_videos_guard
  before insert or update or delete on public.lesson_videos
  for each row execute function private.guard_lesson_video();

alter table public.lesson_videos enable row level security;
revoke all on public.lesson_videos from anon, authenticated;

-- 7. Security: backend only
alter table public.lessons           enable row level security;
alter table public.lesson_versions   enable row level security;
alter table public.resources         enable row level security;
alter table public.resource_versions enable row level security;

revoke all on public.lessons, public.lesson_versions,
              public.resources, public.resource_versions
  from anon, authenticated;

-- 8. Backend grants
grant select, insert, update on
  public.file_assets,
  public.lessons,
  public.lesson_versions,
  public.resources,
  public.resource_versions
to phoenix_auth_backend;

commit;