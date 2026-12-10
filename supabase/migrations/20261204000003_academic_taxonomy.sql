-- ============================================================
-- 20261204000003_academic_taxonomy.sql
-- Exam boards, syllabus versions, subjects, topics.
-- Runs after 20261204000002_role_change_requests.sql.
-- Admin-managed reference data. Backend-only access for now.
-- Not yet tested.
-- ============================================================

begin;

create schema if not exists private;

-- 1. Enum: current exam scope only
create type public.exam_board as enum ('jamb', 'waec');

-- 2. Syllabus versions: the official source for a board and year
create table public.syllabus_versions (
  id             uuid primary key default gen_random_uuid(),
  exam_board     public.exam_board not null,
  academic_year  smallint not null
                 check (academic_year between 2000 and 2100),
  source_ref     text not null
                 check (char_length(source_ref) between 1 and 500),
  verified_on    date not null,
  is_active      boolean not null default false,
  unique (exam_board, academic_year)
);

-- Only one active syllabus per board
create unique index syllabus_versions_one_active_key
  on public.syllabus_versions (exam_board)
  where is_active;

-- 3. Subjects
create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  exam_board  public.exam_board not null,
  code        text not null
              check (code ~ '^[a-z0-9_]{2,30}$'),
  name        text not null
              check (char_length(name) between 1 and 120),
  is_active   boolean not null default false,
  unique (exam_board, code),
  unique (id, exam_board)
);

-- 4. Topics: nested under a subject
create table public.topics (
  id                  uuid primary key default gen_random_uuid(),
  subject_id          uuid not null
                      references public.subjects(id) on delete restrict,
  syllabus_version_id uuid
                      references public.syllabus_versions(id) on delete restrict,
  parent_topic_id     uuid,
  name                text not null
                      check (char_length(name) between 1 and 200),
  position            smallint not null default 0
                      check (position >= 0),
  is_active           boolean not null default false,
  unique (id, subject_id)
);

-- A child topic must sit in the same subject as its parent
alter table public.topics
  add constraint topics_parent_same_subject
  foreign key (parent_topic_id, subject_id)
  references public.topics(id, subject_id)
  on delete restrict;

-- Topic names are unique within their parent (or at subject root)
create unique index topics_unique_name
  on public.topics (
    subject_id,
    coalesce(parent_topic_id, '00000000-0000-0000-0000-000000000000'::uuid),
    name
  );

-- 5. Security: backend only
alter table public.syllabus_versions enable row level security;
alter table public.subjects          enable row level security;
alter table public.topics            enable row level security;

revoke all on public.syllabus_versions from anon, authenticated;
revoke all on public.subjects          from anon, authenticated;
revoke all on public.topics            from anon, authenticated;

-- 6. Backend grants: admin reference data
grant select, insert, update on
  public.syllabus_versions,
  public.subjects,
  public.topics
to phoenix_auth_backend;

commit;