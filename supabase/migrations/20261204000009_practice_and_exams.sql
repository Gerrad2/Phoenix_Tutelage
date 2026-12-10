-- ============================================================
-- 20261204000009_practice_and_exams.sql
-- Practice answers, mistakes, exam blueprints, exams, items,
-- attempts, responses (with grace window), submit and timeout.
-- Runs after 20261204000008_import_and_duplicates.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Practice answers: graded once per student per question
-- ------------------------------------------------------------
create table public.practice_answers (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null
                       references public.auth_users(id) on delete restrict,
  question_version_id  uuid not null
                       references public.question_versions(id) on delete restrict,
  option_id            uuid not null,
  is_correct           boolean not null,
  answered_at          timestamptz not null default now(),
  unique (user_id, question_version_id),
  constraint practice_answers_option_belongs_to_version
    foreign key (option_id, question_version_id)
    references public.question_options(id, question_version_id) on delete restrict
);

-- ------------------------------------------------------------
-- 2. Mistakes: one row per student and question
-- ------------------------------------------------------------
create table public.mistakes (
  user_id              uuid not null
                       references public.auth_users(id) on delete restrict,
  question_version_id  uuid not null
                       references public.question_versions(id) on delete restrict,
  times_wrong          integer not null default 1
                       check (times_wrong >= 1),
  last_wrong_at        timestamptz not null default now(),
  status               text not null default 'open'
                       check (status in ('open', 'revising', 'understood')),
  next_review_at       timestamptz,
  primary key (user_id, question_version_id)
);

create or replace function private.auth_record_mistake(p_user uuid, p_version uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.mistakes
    (user_id, question_version_id, times_wrong, last_wrong_at, status, next_review_at)
  values
    (p_user, p_version, 1, now(), 'open', now() + interval '1 day')
  on conflict (user_id, question_version_id) do update
    set times_wrong     = public.mistakes.times_wrong + 1,
        last_wrong_at   = now(),
        status          = 'open',
        next_review_at  = now() + interval '1 day'
$$;

revoke all on function private.auth_record_mistake(uuid, uuid) from public;

-- ------------------------------------------------------------
-- 3. Submit a practice answer
-- ------------------------------------------------------------
create or replace function public.auth_submit_practice_answer(
  p_version uuid,
  p_option  uuid
)
returns table (is_correct boolean, explanation jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  v_actor    uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_correct  boolean;
  v_existing public.practice_answers%rowtype;
  v_explain  jsonb;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  perform private.auth_assert_usable(v_actor, 'account');

  if not exists (
    select 1 from public.question_versions v
    where v.id = p_version and v.status = 'published'
  ) then
    raise exception 'question not available' using errcode = '42501';
  end if;

  select * into v_existing
  from public.practice_answers
  where user_id = v_actor and question_version_id = p_version;

  if found then
    select q.explanation into v_explain
    from public.question_versions q where q.id = p_version;
    return query select v_existing.is_correct, v_explain;
    return;
  end if;

  select (k.correct_option_id = p_option) into v_correct
  from private.question_keys k
  where k.question_version_id = p_version;

  if v_correct is null then
    raise exception 'question has no scoring key' using errcode = '22023';
  end if;

  insert into public.practice_answers (user_id, question_version_id, option_id, is_correct)
  values (v_actor, p_version, p_option, v_correct);

  if not v_correct then
    perform private.auth_record_mistake(v_actor, p_version);
  end if;

  select q.explanation into v_explain
  from public.question_versions q where q.id = p_version;

  return query select v_correct, v_explain;
end $$;

revoke all on function public.auth_submit_practice_answer(uuid, uuid) from public;
grant execute on function public.auth_submit_practice_answer(uuid, uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 4. Exam blueprints: official structure, published only after verification
-- ------------------------------------------------------------
create table public.exam_blueprints (
  id                uuid primary key default gen_random_uuid(),
  exam_board        public.exam_board not null,
  name              text not null
                    check (char_length(name) between 1 and 200),
  academic_year     smallint not null
                    check (academic_year between 2000 and 2100),
  duration_seconds  integer not null
                    check (duration_seconds between 60 and 21600),
  item_count        smallint not null
                    check (item_count between 1 and 200),
  rules             jsonb not null default '{}'::jsonb
                    check (jsonb_typeof(rules) = 'object'),
  source_ref        text not null
                    check (char_length(source_ref) between 1 and 500),
  verified_on       date not null,
  status            public.content_status not null default 'draft'
);

-- ------------------------------------------------------------
-- 5. Exams: a scheduled instance of a blueprint
-- ------------------------------------------------------------
create table public.exams (
  id                   uuid primary key default gen_random_uuid(),
  blueprint_id         uuid not null
                       references public.exam_blueprints(id) on delete restrict,
  title                text not null
                       check (char_length(title) between 1 and 200),
  duration_seconds     integer not null
                       check (duration_seconds between 60 and 21600),
  starts_at            timestamptz not null,
  ends_at              timestamptz not null,
  attempt_limit        smallint not null default 1
                       check (attempt_limit between 1 and 5),
  results_release      text not null default 'after_window'
                       check (results_release in ('immediate', 'after_window')),
  results_released_at  timestamptz,
  status               public.content_status not null default 'draft',
  created_by           uuid not null
                       references public.auth_users(id) on delete restrict,
  created_at           timestamptz not null default now(),
  constraint exams_window
    check (ends_at > starts_at)
);

create or replace function private.guard_exam_blueprint()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.exam_blueprints b
    where b.id = new.blueprint_id and b.status = 'published'
  ) then
    raise exception 'exam must use a published blueprint' using errcode = '42501';
  end if;
    perform private.auth_assert_usable(v_actor, 'account');

  return new;
end $$;

create trigger exams_blueprint_published
  before insert or update of blueprint_id on public.exams
  for each row execute function private.guard_exam_blueprint();

-- ------------------------------------------------------------
-- 6. Exam items: frozen once the exam leaves draft
-- ------------------------------------------------------------
create table public.exam_items (
  exam_id              uuid not null
                       references public.exams(id) on delete cascade,
  question_version_id  uuid not null
                       references public.question_versions(id) on delete restrict,
  position             smallint not null
                       check (position >= 0),
  marks                smallint not null
                       check (marks between 1 and 10),
  primary key (exam_id, question_version_id),
  unique (exam_id, position)
);

create or replace function private.guard_exam_item()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.exams e where e.id = old.exam_id and e.status <> 'draft') then
      raise exception 'items cannot be removed from a published exam' using errcode = '42501';
    end if;

      perform private.auth_assert_usable(v_actor, 'account');

    return old;
  end if;

  if exists (select 1 from public.exams e where e.id = new.exam_id and e.status <> 'draft') then
    raise exception 'items cannot be changed on a published exam' using errcode = '42501';
  end if;

    perform private.auth_assert_usable(v_actor, 'account');

  if not exists (
    select 1 from public.question_versions v
    join private.question_keys k on k.question_version_id = v.id
    where v.id = new.question_version_id and v.status = 'published'
  ) then
    raise exception 'exam items need a published question with an answer key' using errcode = '42501';
  end if;
    perform private.auth_assert_usable(v_actor, 'account');
  return new;
end $$;

create trigger exam_items_guard
  before insert or update or delete on public.exam_items
  for each row execute function private.guard_exam_item();

-- ------------------------------------------------------------
-- 7. Attempts: created only by the start function
-- ------------------------------------------------------------
create table public.exam_attempts (
  id           uuid primary key default gen_random_uuid(),
  exam_id      uuid not null
               references public.exams(id) on delete restrict,
  user_id      uuid not null
               references public.auth_users(id) on delete restrict,
  attempt_no   smallint not null
               check (attempt_no >= 1),
  status       text not null default 'in_progress'
               check (status in ('in_progress', 'submitted', 'timed_out')),
  started_at   timestamptz not null default now(),
  deadline_at  timestamptz not null,
  submitted_at timestamptz,
  score        numeric(7,2)
               check (score is null or score >= 0),
  max_score    numeric(7,2)
               check (max_score is null or max_score >= 0),
  unique (exam_id, user_id, attempt_no),
  unique (id, exam_id),
  constraint exam_attempts_deadline_after_start
    check (deadline_at > started_at),
  constraint exam_attempts_status_consistent
    check ((status = 'in_progress') = (submitted_at is null)),
  constraint exam_attempts_score_when_closed
    check (status = 'in_progress' or (score is not null and max_score is not null))
);

create unique index exam_attempts_one_open_key
  on public.exam_attempts (exam_id, user_id)
  where status = 'in_progress';

-- ------------------------------------------------------------
-- 8. Responses: saved answers, with a grace window after the deadline
-- ------------------------------------------------------------
create table public.exam_responses (
  attempt_id            uuid not null,
  exam_id               uuid not null,
  question_version_id   uuid not null,
  option_id             uuid,
  answer_value          jsonb,
  flagged               boolean not null default false,
  client_answered_at    timestamptz,
  received_at           timestamptz not null default clock_timestamp(),
  updated_at            timestamptz not null default now(),
  primary key (attempt_id, question_version_id),
  constraint exam_responses_attempt_in_exam
    foreign key (attempt_id, exam_id)
    references public.exam_attempts(id, exam_id) on delete cascade,
  constraint exam_responses_item_in_exam
    foreign key (exam_id, question_version_id)
    references public.exam_items(exam_id, question_version_id) on delete restrict,
  constraint exam_responses_option_belongs_to_version
    foreign key (option_id, question_version_id)
    references public.question_options(id, question_version_id) on delete restrict,
  constraint exam_responses_one_answer_form
    check (num_nonnulls(option_id, answer_value) <= 1)
);

-- Grace window in one place: 10 seconds after the deadline
create or replace function private.auth_exam_grace()
returns interval language sql immutable as $$ select interval '10 seconds' $$;

-- Save guard. Shared lock on the attempt: the sweep waits for in-flight saves,
-- and any save arriving after close is refused.
create or replace function private.guard_exam_response()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  a       record;
  v_now   timestamptz := clock_timestamp();
begin
  select status, started_at, deadline_at into a
  from public.exam_attempts where id = new.attempt_id
  for share;

  if a.status <> 'in_progress' then
    raise exception 'attempt is closed' using errcode = '42501';
  end if;
  if v_now > a.deadline_at + private.auth_exam_grace() then
    raise exception 'past the grace window' using errcode = '42501';
  end if;

  new.received_at := v_now;
  new.client_answered_at := coalesce(new.client_answered_at, v_now);
  new.updated_at := v_now;

  if new.client_answered_at < a.started_at
     or new.client_answered_at > v_now + interval '2 seconds' then
    raise exception 'invalid answer time' using errcode = '22023';
  end if;
  if new.client_answered_at > a.deadline_at then
    raise exception 'answer was made after the deadline' using errcode = '42501';
  end if;

  return new;
end $$;

create trigger exam_responses_guard
  before insert or update on public.exam_responses
  for each row execute function private.guard_exam_response();

-- ------------------------------------------------------------
-- 9. Closing an attempt: score saved answers, record mistakes, set status
--    Locks the attempt first, so in-flight saves finish before scoring.
-- ------------------------------------------------------------
create or replace function private.auth_close_attempt(p_attempt uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a         public.exam_attempts%rowtype;
  v_score   numeric;
  v_max     numeric;
  v_status  text;
begin
  select * into a from public.exam_attempts where id = p_attempt for update;
  if not found or a.status <> 'in_progress' then
    return coalesce(a.status, 'missing');
  end if;

  v_status := case when clock_timestamp() > a.deadline_at then 'timed_out' else 'submitted' end;

  select
    coalesce(sum(case
      when k.correct_option_id is not null and r.option_id = k.correct_option_id then i.marks
      when k.accepted_answer is not null and r.answer_value = k.accepted_answer then i.marks
      else 0 end), 0),
    coalesce(sum(i.marks), 0)
  into v_score, v_max
  from public.exam_items i
  join private.question_keys k on k.question_version_id = i.question_version_id
  left join public.exam_responses r
    on r.attempt_id = a.id and r.question_version_id = i.question_version_id
  where i.exam_id = a.exam_id;

  update public.exam_attempts
     set status = v_status, submitted_at = clock_timestamp(),
         score = v_score, max_score = v_max
   where id = a.id;

  insert into public.mistakes
    (user_id, question_version_id, times_wrong, last_wrong_at, status, next_review_at)
  select a.user_id, i.question_version_id, 1, now(), 'open', now() + interval '1 day'
  from public.exam_items i
  join private.question_keys k on k.question_version_id = i.question_version_id
  left join public.exam_responses r
    on r.attempt_id = a.id and r.question_version_id = i.question_version_id
  where i.exam_id = a.exam_id
    and not (
      (k.correct_option_id is not null and r.option_id = k.correct_option_id)
      or (k.accepted_answer is not null and r.answer_value = k.accepted_answer)
    )
  on conflict (user_id, question_version_id) do update
    set times_wrong    = public.mistakes.times_wrong + 1,
        last_wrong_at  = now(),
        status         = 'open',
        next_review_at = now() + interval '1 day';

  return v_status;
end $$;

revoke all on function private.auth_close_attempt(uuid) from public;

-- ------------------------------------------------------------
-- 10. Start an attempt: window, attempt limit, one open attempt
-- ------------------------------------------------------------
create or replace function public.auth_start_exam_attempt(p_exam uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor    uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  e          public.exams%rowtype;
  v_used     integer;
  v_attempt  uuid;
  v_deadline timestamptz;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

    perform private.auth_assert_usable(v_actor, 'account');

  select * into e from public.exams where id = p_exam;
  if not found or e.status <> 'published' then
    raise exception 'exam not available' using errcode = '42501';
  end if;
  if clock_timestamp() < e.starts_at or clock_timestamp() > e.ends_at then
    raise exception 'exam is outside its window' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.exam_attempts
    where exam_id = p_exam and user_id = v_actor and status = 'in_progress'
  ) then
    raise exception 'an attempt is already open' using errcode = '23505';
  end if;

  select count(*) into v_used
  from public.exam_attempts where exam_id = p_exam and user_id = v_actor;
  if v_used >= e.attempt_limit then
    raise exception 'attempt limit reached' using errcode = '42501';
  end if;

  v_deadline := least(clock_timestamp() + make_interval(secs => e.duration_seconds), e.ends_at);

  insert into public.exam_attempts (exam_id, user_id, attempt_no, deadline_at)
  values (p_exam, v_actor, v_used + 1, v_deadline)
  returning id into v_attempt;

  return v_attempt;
end $$;

revoke all on function public.auth_start_exam_attempt(uuid) from public;
grant execute on function public.auth_start_exam_attempt(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 11. Submit early: only the attempt's owner
-- ------------------------------------------------------------
create or replace function public.auth_submit_exam_attempt(p_attempt uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_owner uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  
    perform private.auth_assert_usable(v_actor, 'account');

  select user_id into v_owner from public.exam_attempts where id = p_attempt;
  if not found or v_owner <> v_actor then
    raise exception 'attempt not found' using errcode = '42501';
  end if;

  return private.auth_close_attempt(p_attempt);
end $$;

revoke all on function public.auth_submit_exam_attempt(uuid) from public;
grant execute on function public.auth_submit_exam_attempt(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 12. Timeout sweep: closes expired attempts 10 seconds after the deadline.
--     Called by the scheduler only. Not granted to the backend role.
-- ------------------------------------------------------------
create or replace function public.auth_timeout_expired_attempts()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r        record;
  v_count  integer := 0;
begin
  for r in
    select id from public.exam_attempts
    where status = 'in_progress'
      and deadline_at + private.auth_exam_grace() < clock_timestamp()
  loop
    perform private.auth_close_attempt(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.auth_timeout_expired_attempts() from public;

-- ------------------------------------------------------------
-- 13. Security: backend only
-- ------------------------------------------------------------
alter table public.practice_answers   enable row level security;
alter table public.mistakes           enable row level security;
alter table public.exam_blueprints    enable row level security;
alter table public.exams              enable row level security;
alter table public.exam_items         enable row level security;
alter table public.exam_attempts      enable row level security;
alter table public.exam_responses     enable row level security;

revoke all on public.practice_answers, public.mistakes, public.exam_blueprints,
              public.exams, public.exam_items, public.exam_attempts,
              public.exam_responses
  from anon, authenticated;

-- ------------------------------------------------------------
-- 14. Backend grants
--     No UPDATE on attempts: status, time and score change only through functions.
-- ------------------------------------------------------------
grant select on public.practice_answers, public.mistakes to phoenix_auth_backend;
grant select on public.exam_attempts                      to phoenix_auth_backend;
grant select, insert, update on public.exam_blueprints,
                                public.exams,
                                public.exam_items         to phoenix_auth_backend;
grant select, insert, update on public.exam_responses     to phoenix_auth_backend;

commit;

-- ============================================================
-- SEPARATE STEP, NOT PART OF THIS MIGRATION
-- Run only after pg_cron is enabled in Supabase (Database > Extensions).
-- ============================================================
-- select cron.schedule(
--   'exam-timeout-sweep',
--   '* * * * *',
--   $$select public.auth_timeout_expired_attempts()$$
-- );