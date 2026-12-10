-- Academic taxonomy, versioned content, and private file storage.

-- Reference data is managed by administrators only. Syllabus versions record the official source.
create table public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  exam_board public.exam_board not null,
  academic_year smallint not null check (academic_year between 2000 and 2100),
  source_ref text not null check (char_length(source_ref) between 1 and 500),
  verified_on date not null,
  is_active boolean not null default false,
  unique (exam_board, academic_year)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  exam_board public.exam_board not null,
  code text not null check (code ~ '^[a-z0-9_]{2,30}$'),
  name text not null check (char_length(name) between 1 and 120),
  is_active boolean not null default false,
  unique (exam_board, code),
  unique (id, exam_board)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  syllabus_version_id uuid references public.syllabus_versions(id) on delete restrict,
  parent_topic_id uuid,
  name text not null check (char_length(name) between 1 and 200),
  position smallint not null default 0 check (position >= 0),
  is_active boolean not null default false,
  unique (id, subject_id)
);
alter table public.topics add constraint topics_parent_same_subject
  foreign key (parent_topic_id, subject_id) references public.topics(id, subject_id) on delete restrict;
create unique index topics_unique_name on public.topics(subject_id, coalesce(parent_topic_id, '00000000-0000-0000-0000-000000000000'::uuid), name);

-- Files: clients never write storage objects directly. Uploads go through a server function.
create table public.file_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('tutor_upload','import_source','avatar','ai_attachment')),
  object_path text not null unique check (object_path ~ '^[0-9a-f-]{36}/[^/]+'),
  mime_type text not null check (char_length(mime_type) between 3 and 120),
  size_bytes bigint not null check (size_bytes between 1 and 524288000),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  scan_status public.file_scan_status not null default 'pending',
  quarantined boolean not null default true,
  created_at timestamptz not null default now(),
  scanned_at timestamptz,
  check (quarantined = (scan_status <> 'clean')),
  check (split_part(object_path, '/', 1) = owner_id::text)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('phoenix-private', 'phoenix-private', false, 524288000,
  array['application/pdf','application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

do $$
declare b storage.buckets%rowtype;
begin
  select * into b from storage.buckets where id = 'phoenix-private';
  if b.public is distinct from false or b.file_size_limit is distinct from 524288000 then
    raise exception 'phoenix-private bucket exists with non-private settings; fix it before migrating' using errcode = '23514';
  end if;
end $$;
-- No storage.objects policies for anon or authenticated. Signed URLs are issued by the server only.

-- Lessons and resources ----------------------------------------------------------
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  topic_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (topic_id, subject_id) references public.topics(id, subject_id) on delete restrict,
  unique (id, subject_id)
);

create table public.lesson_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  version_no integer not null check (version_no > 0),
  author_id uuid not null references auth.users(id) on delete restrict,
  status public.content_status not null default 'draft',
  title text not null check (char_length(title) between 1 and 200),
  sections jsonb not null default '[]'::jsonb check (jsonb_typeof(sections) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  published_at timestamptz,
  unique (lesson_id, version_no),
  unique (id, lesson_id)
);
create unique index lesson_one_published on public.lesson_versions(lesson_id) where status = 'published';

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  topic_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (topic_id, subject_id) references public.topics(id, subject_id) on delete restrict,
  unique (id, subject_id)
);

create table public.resource_versions (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  version_no integer not null check (version_no > 0),
  author_id uuid not null references auth.users(id) on delete restrict,
  status public.content_status not null default 'draft',
  title text not null check (char_length(title) between 1 and 200),
  description text check (description is null or char_length(description) <= 2000),
  file_asset_id uuid not null references public.file_assets(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  published_at timestamptz,
  unique (resource_id, version_no),
  unique (id, resource_id)
);
create unique index resource_one_published on public.resource_versions(resource_id) where status = 'published';

-- Immutability: content of a version cannot change once it has been submitted.
create function private.guard_version_immutable() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'only draft versions can be deleted' using errcode = '42501'; end if;
    return old;
  end if;
  if old.status not in ('draft','revision_requested')
     and (to_jsonb(new) - 'status' - 'updated_at' - 'submitted_at' - 'decided_at' - 'published_at')
         is distinct from (to_jsonb(old) - 'status' - 'updated_at' - 'submitted_at' - 'decided_at' - 'published_at') then
    raise exception 'content of a submitted or published version is immutable; create a new version' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger lesson_versions_immutable before update or delete on public.lesson_versions
  for each row execute function private.guard_version_immutable();
create trigger resource_versions_immutable before update or delete on public.resource_versions
  for each row execute function private.guard_version_immutable();

-- Create and version functions. Only tutors and administrators author content.
create function private.is_author_role() returns boolean language sql stable security definer set search_path = '' as $$
  select private.holds_role((select auth.uid()), 'tutor') or private.holds_role((select auth.uid()), 'administrator')
$$;

create function public.create_lesson(p_subject uuid, p_topic uuid, p_title text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_lesson uuid;
begin
  if not private.is_author_role() or private.is_sanctioned((select auth.uid()), 'account') then
    raise exception 'authoring role required' using errcode = '42501';
  end if;
  insert into public.lessons(subject_id, topic_id, owner_id) values (p_subject, p_topic, (select auth.uid()))
    returning id into v_lesson;
  insert into public.lesson_versions(lesson_id, version_no, author_id, title) values (v_lesson, 1, (select auth.uid()), p_title);
  return v_lesson;
end $$;

-- Editing a published lesson starts a new draft version. The published version stays live until a new one is published.
create function public.start_lesson_revision(p_lesson uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_latest record; v_new uuid;
begin
  if not exists (select 1 from public.lessons l where l.id = p_lesson and l.owner_id = (select auth.uid())) then
    raise exception 'not the owner' using errcode = '42501';
  end if;
  if exists (select 1 from public.lesson_versions v where v.lesson_id = p_lesson and v.status in ('draft','submitted','under_review','revision_requested','approved')) then
    raise exception 'an unfinished version already exists' using errcode = '23505';
  end if;
  select * into v_latest from public.lesson_versions v where v.lesson_id = p_lesson order by version_no desc limit 1;
  insert into public.lesson_versions(lesson_id, version_no, author_id, title, sections)
  values (p_lesson, v_latest.version_no + 1, (select auth.uid()), v_latest.title, v_latest.sections)
  returning id into v_new;
  return v_new;
end $$;

create function public.create_resource(p_subject uuid, p_topic uuid, p_title text, p_description text, p_file uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_resource uuid;
begin
  if not private.is_author_role() or private.is_sanctioned((select auth.uid()), 'account') then
    raise exception 'authoring role required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.file_assets f where f.id = p_file and f.owner_id = (select auth.uid())) then
    raise exception 'file not found for this user' using errcode = '42501';
  end if;
  insert into public.resources(subject_id, topic_id, owner_id) values (p_subject, p_topic, (select auth.uid()))
    returning id into v_resource;
  insert into public.resource_versions(resource_id, version_no, author_id, title, description, file_asset_id)
  values (v_resource, 1, (select auth.uid()), p_title, p_description, p_file);
  return v_resource;
end $$;

-- Row level security ---------------------------------------------------------------
alter table public.syllabus_versions enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.file_assets enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_versions enable row level security;
alter table public.resources enable row level security;
alter table public.resource_versions enable row level security;

grant select on public.syllabus_versions, public.subjects, public.topics to authenticated;
create policy academic_read on public.syllabus_versions for select to authenticated using (is_active);
create policy subjects_read on public.subjects for select to authenticated using (is_active);
create policy topics_read on public.topics for select to authenticated
  using (is_active and exists (select 1 from public.subjects s where s.id = subject_id and s.is_active));
create policy academic_manage on public.syllabus_versions for all to authenticated
  using (private.can('manage_academic')) with check (private.can('manage_academic'));
create policy subjects_manage on public.subjects for all to authenticated
  using (private.can('manage_academic')) with check (private.can('manage_academic'));
create policy topics_manage on public.topics for all to authenticated
  using (private.can('manage_academic')) with check (private.can('manage_academic'));

grant select on public.file_assets to authenticated;
create policy file_assets_own_read on public.file_assets for select to authenticated using (owner_id = (select auth.uid()));

grant select on public.lessons to authenticated;
create policy lessons_read on public.lessons for select to authenticated
  using (owner_id = (select auth.uid()) or private.can('review_content')
         or exists (select 1 from public.lesson_versions v where v.lesson_id = id and v.status = 'published'));

grant select on public.lesson_versions to authenticated;
grant update (title, sections) on public.lesson_versions to authenticated;
create policy lesson_versions_read on public.lesson_versions for select to authenticated
  using (status = 'published' or author_id = (select auth.uid()) or private.can('review_content'));
create policy lesson_versions_edit_draft on public.lesson_versions for update to authenticated
  using (author_id = (select auth.uid()) and status in ('draft','revision_requested'))
  with check (author_id = (select auth.uid()) and status in ('draft','revision_requested'));

grant select on public.resources, public.resource_versions to authenticated;
grant update (title, description) on public.resource_versions to authenticated;
create policy resources_read on public.resources for select to authenticated
  using (owner_id = (select auth.uid()) or private.can('review_content')
         or exists (select 1 from public.resource_versions v where v.resource_id = id and v.status = 'published'));
create policy resource_versions_read on public.resource_versions for select to authenticated
  using (status = 'published' or author_id = (select auth.uid()) or private.can('review_content'));
create policy resource_versions_edit_draft on public.resource_versions for update to authenticated
  using (author_id = (select auth.uid()) and status in ('draft','revision_requested'))
  with check (author_id = (select auth.uid()) and status in ('draft','revision_requested'));

grant execute on function public.create_lesson(uuid, uuid, text) to authenticated;
grant execute on function public.start_lesson_revision(uuid) to authenticated;
grant execute on function public.create_resource(uuid, uuid, text, text, uuid) to authenticated;