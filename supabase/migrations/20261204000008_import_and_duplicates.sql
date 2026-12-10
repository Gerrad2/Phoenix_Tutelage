-- ============================================================
-- 20261204000008_import_and_duplicates.sql
-- Import batches, import items, duplicate candidates.
-- Runs after 20261204000007_question_bank.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Import batches: one source upload
create table public.import_batches (
  id             uuid primary key default gen_random_uuid(),
  uploaded_by    uuid not null
                 references public.auth_users(id) on delete restrict,
  file_asset_id  uuid not null
                 references public.file_assets(id) on delete restrict,
  exam_board     public.exam_board not null,
  subject_id     uuid not null
                 references public.subjects(id) on delete restrict,
  status         text not null default 'queued'
                 check (status in ('queued', 'processing', 'completed', 'partially_failed', 'failed')),
  created_at     timestamptz not null default now(),
  finished_at    timestamptz,
  constraint import_batches_finished_consistent
    check ((status in ('completed', 'partially_failed', 'failed')) = (finished_at is not null)),
  constraint import_batches_finished_after_created
    check (finished_at is null or finished_at >= created_at)
);

-- A batch can only reference a clean import source file
create or replace function private.guard_import_batch_file()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_purpose text;
  v_scan    public.file_scan_status;
begin
  select purpose, scan_status into v_purpose, v_scan
  from public.file_assets where id = new.file_asset_id;

  if v_purpose <> 'import_source' or v_scan <> 'clean' then
    raise exception 'import batch needs a clean import_source file' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger import_batches_file_guard
  before insert on public.import_batches
  for each row execute function private.guard_import_batch_file();

-- Status only moves forward
create or replace function private.guard_import_batch_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status in ('completed', 'partially_failed', 'failed') and new.status <> old.status then
    raise exception 'finished import batch cannot change status' using errcode = '42501';
  end if;
  if old.status = 'processing' and new.status = 'queued' then
    raise exception 'batch cannot return to queued' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger import_batches_status_forward
  before update on public.import_batches
  for each row execute function private.guard_import_batch_status();

-- 2. Import items: one extracted page or question. Failures stay local.
create table public.import_items (
  id                   uuid primary key default gen_random_uuid(),
  batch_id             uuid not null
                       references public.import_batches(id) on delete cascade,
  page_ref             integer
                       check (page_ref is null or page_ref > 0),
  status               text not null default 'extracted'
                       check (status in ('extracted', 'failed', 'quarantined', 'converted')),
  attempts             smallint not null default 0
                       check (attempts >= 0),
  raw_extract          jsonb not null default '{}'::jsonb
                       check (jsonb_typeof(raw_extract) = 'object'),
  error_summary        text
                       check (error_summary is null or char_length(error_summary) <= 500),
  question_version_id  uuid
                       references public.question_versions(id) on delete set null,
  constraint import_items_error_consistent
    check (status <> 'failed' or error_summary is not null),
  constraint import_items_converted_has_version
    check (status <> 'converted' or question_version_id is not null)
);

create index import_items_batch_idx
  on public.import_items (batch_id, status);

-- 3. Duplicate candidates: a possible match between two versions
create table public.duplicate_candidates (
  id                   uuid primary key default gen_random_uuid(),
  question_version_a   uuid not null
                       references public.question_versions(id) on delete cascade,
  question_version_b   uuid not null
                       references public.question_versions(id) on delete cascade,
  match_type           text not null
                       check (match_type in ('exact', 'near', 'semantic', 'answer', 'image')),
  score                numeric(4,3) not null
                       check (score between 0 and 1),
  status               text not null default 'open'
                       check (status in ('open', 'same', 'distinct', 'merged')),
  reviewed_by          uuid
                       references public.auth_users(id) on delete restrict,
  reviewed_at          timestamptz,

  -- Store each pair once, in a fixed order
  constraint duplicate_candidates_ordered
    check (question_version_a < question_version_b),
  -- Open candidates have no decision; decided ones have both fields
  constraint duplicate_candidates_decision_consistent
    check ((status = 'open') = (reviewed_by is null and reviewed_at is null))
);

-- One candidate per pair and match type
create unique index duplicate_candidates_pair_key
  on public.duplicate_candidates (question_version_a, question_version_b, match_type);

create index duplicate_candidates_open_idx
  on public.duplicate_candidates (status, score desc)
  where status = 'open';

-- A reviewer cannot decide on a candidate that involves their own question
create or replace function private.guard_duplicate_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_author_a uuid;
  v_author_b uuid;
begin
  if new.status = 'open' then
    return new;
  end if;

  select author_id into v_author_a from public.question_versions where id = new.question_version_a;
  select author_id into v_author_b from public.question_versions where id = new.question_version_b;

  if new.reviewed_by in (v_author_a, v_author_b) then
    raise exception 'reviewer cannot decide a duplicate involving their own question'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger duplicate_candidates_review_guard
  before insert or update on public.duplicate_candidates
  for each row execute function private.guard_duplicate_review();

-- 4. Security: backend only
alter table public.import_batches      enable row level security;
alter table public.import_items        enable row level security;
alter table public.duplicate_candidates enable row level security;

revoke all on public.import_batches, public.import_items, public.duplicate_candidates
  from anon, authenticated;

-- 5. Backend grants
grant select, insert, update on public.import_batches       to phoenix_auth_backend;
grant select, insert, update on public.import_items         to phoenix_auth_backend;
grant select, insert, update on public.duplicate_candidates to phoenix_auth_backend;

commit;