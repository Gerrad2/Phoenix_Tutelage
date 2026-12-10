-- ============================================================
-- 20261204000007_question_bank.sql
-- Questions, versions, options, private answer keys, QC runs.
-- Runs after 20261204000006_tutor_applications.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 0. Allow 'question' in the content review log (from file 5)
alter table public.content_review_events
  drop constraint content_review_events_content_kind_check;
alter table public.content_review_events
  add constraint content_review_events_content_kind_check
  check (content_kind in ('lesson', 'resource', 'question'));

-- 1. Questions: identity and placement
create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  exam_board  public.exam_board not null,
  subject_id  uuid not null,
  topic_id    uuid not null,
  created_by  uuid not null
              references public.auth_users(id) on delete restrict,
  created_at  timestamptz not null default now(),
  constraint questions_topic_same_subject
    foreign key (topic_id, subject_id)
    references public.topics(id, subject_id) on delete restrict,
  constraint questions_subject_same_board
    foreign key (subject_id, exam_board)
    references public.subjects(id, exam_board) on delete restrict,
  unique (id, subject_id)
);

-- 2. Question versions: content, locked once submitted or published
create table public.question_versions (
  id              uuid primary key default gen_random_uuid(),
  question_id     uuid not null
                  references public.questions(id) on delete cascade,
  version_no      integer not null check (version_no > 0),
  author_id       uuid not null
                  references public.auth_users(id) on delete restrict,
  status          public.content_status not null default 'draft',
  question_type   text not null
                  check (question_type in ('single_choice', 'numeric', 'short_answer')),
  stem            jsonb not null,
  marks           smallint not null default 1
                  check (marks between 1 and 10),
  difficulty      smallint
                  check (difficulty between 1 and 5),
  explanation     jsonb not null default '{}'::jsonb
                  check (jsonb_typeof(explanation) = 'object'),
  provenance      jsonb not null default '{}'::jsonb
                  check (jsonb_typeof(provenance) = 'object'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  submitted_at    timestamptz,
  decided_at      timestamptz,
  published_at    timestamptz,
  unique (question_id, version_no),
  unique (id, question_id)
);

create unique index question_one_published
  on public.question_versions (question_id)
  where status = 'published';

-- Same lock rule as lessons: reuses the function from file 4
create trigger question_versions_immutable
  before update or delete on public.question_versions
  for each row execute function private.guard_version_immutable();

-- 3. Options: labelled choices, editable only while the version is editable
create table public.question_options (
  id                  uuid primary key default gen_random_uuid(),
  question_version_id uuid not null
                      references public.question_versions(id) on delete cascade,
  label               text not null
                      check (label ~ '^[A-Z]$'),
  body                jsonb not null,
  position            smallint not null
                      check (position between 0 and 9),
  unique (question_version_id, label),
  unique (question_version_id, position),
  unique (id, question_version_id)
);

-- 4. Private answer keys: separate schema, no client access
create table private.question_keys (
  question_version_id  uuid primary key
                       references public.question_versions(id) on delete cascade,
  correct_option_id    uuid,
  accepted_answer      jsonb,
  check (num_nonnulls(correct_option_id, accepted_answer) = 1),
  foreign key (correct_option_id, question_version_id)
    references public.question_options(id, question_version_id) on delete restrict
);

revoke all on private.question_keys from public, anon, authenticated;

-- 5. Edit guards: options and keys change only while the version is editable
create or replace function private.assert_version_editable(p_version uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.question_versions v
    where v.id = p_version and v.status in ('draft', 'revision_requested')
  ) then
    raise exception 'version is not editable' using errcode = '42501';
  end if;
end $$;

create or replace function private.guard_option_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_version_editable(coalesce(new.question_version_id, old.question_version_id));
  return coalesce(new, old);
end $$;

create trigger question_options_editable
  before insert or update or delete on public.question_options
  for each row execute function private.guard_option_edit();

create or replace function private.guard_key_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_version_editable(coalesce(new.question_version_id, old.question_version_id));
  return coalesce(new, old);
end $$;

create trigger question_keys_editable
  before insert or update or delete on private.question_keys
  for each row execute function private.guard_key_edit();

-- 6. QC runs: written by the pipeline, append-only
create table public.question_qc_runs (
  id                   uuid primary key default gen_random_uuid(),
  question_version_id  uuid not null
                       references public.question_versions(id) on delete cascade,
  checks               jsonb not null default '{}'::jsonb
                       check (jsonb_typeof(checks) = 'object'),
  result               text not null
                       check (result in ('passed', 'failed', 'needs_human')),
  verifier_provider    text
                       check (verifier_provider in ('anthropic', 'openai', 'google_gemini', 'deepseek')),
  created_at           timestamptz not null default now()
);

create trigger question_qc_runs_no_mutation
  before update or delete on public.question_qc_runs
  for each row execute function public.auth_block_mutation();

-- 7. Security: backend only
alter table public.questions         enable row level security;
alter table public.question_versions enable row level security;
alter table public.question_options  enable row level security;
alter table public.question_qc_runs  enable row level security;

revoke all on public.questions, public.question_versions,
              public.question_options, public.question_qc_runs
  from anon, authenticated;

-- 8. Backend grants
grant select, insert, update on public.questions, public.question_versions to phoenix_auth_backend;
grant select, insert, update on public.question_options                   to phoenix_auth_backend;
grant select, insert         on public.question_qc_runs                   to phoenix_auth_backend;

commit;