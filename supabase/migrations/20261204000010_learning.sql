-- ============================================================
-- 20261204000010_learning.sql
-- Learning events, lesson progress, plans, sessions,
-- flashcards, reviews, bookmarks, streaks.
-- Runs after 20261204000009_practice_and_exams.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Enums and shared helpers
-- ------------------------------------------------------------
create type public.learning_status as enum ('not_started', 'in_progress', 'completed');

-- Student identity from the session setting. Every student write checks it.
create or replace function private.auth_actor()
returns uuid language sql stable set search_path = '' as $$
  select nullif(current_setting('auth.actor_id', true), '')::uuid
$$;

-- Owner-only writes: the row's user_id must be the signed-in student
create or replace function private.guard_owner_write()
returns trigger language plpgsql set search_path = '' as $$
declare v_actor uuid := private.auth_actor();
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  if new.user_id <> v_actor then
    raise exception 'students can only write their own records' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.user_id <> new.user_id then
    raise exception 'owner cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;

-- ------------------------------------------------------------
-- 1. Learning events: permanent, append-only log
-- ------------------------------------------------------------
create table public.learning_events (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null
                     references public.auth_users(id) on delete restrict,
  event_type         text not null
                     check (event_type in (
                       'lesson_opened', 'section_opened', 'section_completed',
                       'practice_answered', 'exam_submitted',
                       'flashcard_reviewed', 'plan_item_completed'
                     )),
  lesson_version_id  uuid
                     references public.lesson_versions(id) on delete restrict,
  section_index      integer
                     check (section_index is null or section_index >= 0),
  created_at         timestamptz not null default now(),
  constraint learning_events_section_needs_lesson
    check (section_index is null or lesson_version_id is not null)
);

create index learning_events_user_idx
  on public.learning_events (user_id, created_at desc);

create trigger learning_events_no_mutation
  before update or delete on public.learning_events
  for each row execute function public.auth_block_mutation();

-- ------------------------------------------------------------
-- 2. Lesson progress: written only by the functions below
-- ------------------------------------------------------------
create table public.lesson_progress (
  user_id                    uuid not null
                             references public.auth_users(id) on delete restrict,
  lesson_id                  uuid not null
                             references public.lessons(id) on delete restrict,
  lesson_version_id          uuid not null
                             references public.lesson_versions(id) on delete restrict,
  completed_section_indexes  integer[] not null default '{}',
  total_sections             smallint not null
                             check (total_sections >= 0),
  percent                    smallint not null default 0
                             check (percent between 0 and 100),
  status                     public.learning_status not null default 'not_started',
  updated_at                 timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- Open a section (records the event; required before completion)
create or replace function public.auth_open_lesson(
  p_version uuid,
  p_section integer default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.auth_actor();
  v_status public.content_status;
  v_total integer;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select lv.status, jsonb_array_length(lv.sections) into v_status, v_total
  from public.lesson_versions lv where lv.id = p_version;

  if v_status is distinct from 'published' then
    raise exception 'lesson not available' using errcode = '42501';
  end if;

  if p_section is null then
    insert into public.learning_events (user_id, event_type, lesson_version_id)
    values (v_actor, 'lesson_opened', p_version);
  else
    if p_section < 0 or p_section >= v_total then
      raise exception 'section out of range' using errcode = '22023';
    end if;
    insert into public.learning_events (user_id, event_type, lesson_version_id, section_index)
    values (v_actor, 'section_opened', p_version, p_section);
  end if;
end $$;

-- Complete a section: must have been opened by this student
create or replace function public.auth_complete_section(
  p_version uuid,
  p_section integer
)
returns table (percent smallint, status public.learning_status)
language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := private.auth_actor();
  v_lesson  uuid;
  v_total   integer;
  v_done    integer[];
  v_pct     smallint;
  v_status  public.learning_status;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select lv.lesson_id, jsonb_array_length(lv.sections) into v_lesson, v_total
  from public.lesson_versions lv
  where lv.id = p_version and lv.status = 'published';
  if not found then
    raise exception 'lesson not available' using errcode = '42501';
  end if;
  if p_section < 0 or p_section >= v_total then
    raise exception 'section out of range' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.learning_events e
    where e.user_id = v_actor and e.lesson_version_id = p_version
      and e.event_type = 'section_opened' and e.section_index = p_section
  ) then
    raise exception 'section was not opened' using errcode = '42501';
  end if;

  select coalesce(array(
           select distinct x from unnest(lp.completed_section_indexes || p_section) x order by x),
           array[p_section])
    into v_done
  from (select 1) s
  left join public.lesson_progress lp
    on lp.user_id = v_actor and lp.lesson_id = v_lesson;

  v_pct := round(100.0 * cardinality(v_done) / greatest(v_total, 1))::smallint;
  v_status := case when cardinality(v_done) >= v_total then 'completed' else 'in_progress' end;

  insert into public.lesson_progress
    (user_id, lesson_id, lesson_version_id, completed_section_indexes, total_sections, percent, status, updated_at)
  values
    (v_actor, v_lesson, p_version, v_done, v_total, v_pct, v_status, now())
  on conflict (user_id, lesson_id) do update
    set lesson_version_id         = excluded.lesson_version_id,
        completed_section_indexes = excluded.completed_section_indexes,
        total_sections            = excluded.total_sections,
        percent                   = excluded.percent,
        status                    = excluded.status,
        updated_at                = now();

  insert into public.learning_events (user_id, event_type, lesson_version_id, section_index)
  values (v_actor, 'section_completed', p_version, p_section);

  return query select v_pct, v_status;
end $$;

revoke all on function public.auth_open_lesson(uuid, integer) from public;
revoke all on function public.auth_complete_section(uuid, integer) from public;
grant execute on function public.auth_open_lesson(uuid, integer) to phoenix_auth_backend;
grant execute on function public.auth_complete_section(uuid, integer) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 3. Study plans and items: owner-only writes
-- ------------------------------------------------------------
create table public.study_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null
              references public.auth_users(id) on delete restrict,
  title       text not null
              check (char_length(title) between 1 and 120),
  start_date  date not null,
  end_date    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint study_plans_dates
    check (end_date is null or end_date >= start_date)
);

create trigger study_plans_owner
  before insert or update on public.study_plans
  for each row execute function private.guard_owner_write();

create trigger study_plans_touch_updated_at
  before update on public.study_plans
  for each row execute function public.auth_touch_updated_at();

create table public.study_plan_items (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null
              references public.study_plans(id) on delete cascade,
  subject_id  uuid
              references public.subjects(id) on delete restrict,
  topic_id    uuid
              references public.topics(id) on delete restrict,
  lesson_id   uuid
              references public.lessons(id) on delete restrict,
  due_on      date,
  position    integer not null default 0
              check (position >= 0),
  status      text not null default 'planned'
              check (status in ('planned', 'done', 'skipped')),
  unique (plan_id, position)
);

-- Items may change only on the signed-in student's own plan
create or replace function private.guard_plan_item_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.auth_actor();
  v_owner uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  select user_id into v_owner from public.study_plans
  where id = coalesce(new.plan_id, old.plan_id);
  if v_owner is distinct from v_actor then
    raise exception 'students can only change their own plan' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

create trigger study_plan_items_owner
  before insert or update or delete on public.study_plan_items
  for each row execute function private.guard_plan_item_owner();

-- Completing an item is recorded as an event
create or replace function private.log_plan_item_done()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    insert into public.learning_events (user_id, event_type)
    select sp.user_id, 'plan_item_completed'
    from public.study_plans sp where sp.id = new.plan_id;
  end if;
  return new;
end $$;

create trigger study_plan_items_done_event
  after update of status on public.study_plan_items
  for each row execute function private.log_plan_item_done();

-- ------------------------------------------------------------
-- 4. Study sessions: owner-only, ended once
-- ------------------------------------------------------------
create table public.study_sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null
                  references public.auth_users(id) on delete restrict,
  subject_id      uuid
                  references public.subjects(id) on delete restrict,
  planned_seconds integer not null
                  check (planned_seconds between 60 and 14400),
  break_seconds   integer not null default 0
                  check (break_seconds between 0 and 3600),
  started_at      timestamptz not null default now(),
  ended_at        timestamptz,
  constraint study_sessions_end_after_start
    check (ended_at is null or ended_at >= started_at)
);

create index study_sessions_user_idx
  on public.study_sessions (user_id, started_at desc);

create trigger study_sessions_owner
  before insert or update on public.study_sessions
  for each row execute function private.guard_owner_write();

-- Once ended, a session is final
create or replace function private.guard_session_ended()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.ended_at is not null then
    raise exception 'ended session cannot change' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger study_sessions_final
  before update on public.study_sessions
  for each row execute function private.guard_session_ended();

-- ------------------------------------------------------------
-- 5. Flashcards and spaced review
-- ------------------------------------------------------------
create table public.flashcards (
  id           uuid primary key default gen_random_uuid(),
  subject_id   uuid not null
               references public.subjects(id) on delete restrict,
  topic_id     uuid,
  front        text not null
               check (char_length(front) between 1 and 500),
  back         text not null
               check (char_length(back) between 1 and 1000),
  is_active    boolean not null default false,
  constraint flashcards_topic_same_subject
    foreign key (topic_id, subject_id)
    references public.topics(id, subject_id) on delete restrict,
  unique (id, subject_id)
);

create table public.flashcard_reviews (
  user_id           uuid not null
                    references public.auth_users(id) on delete restrict,
  flashcard_id      uuid not null
                    references public.flashcards(id) on delete restrict,
  box               smallint not null default 1
                    check (box between 1 and 5),
  next_due_at       timestamptz not null default now(),
  last_reviewed_at  timestamptz,
  primary key (user_id, flashcard_id)
);

-- Review a card. Right: move up a box. Wrong: back to box 1.
-- Intervals: box 1 = 1 day, 2 = 3 days, 3 = 7 days, 4 = 14 days, 5 = 30 days.
create or replace function public.auth_review_flashcard(
  p_flashcard uuid,
  p_knew      boolean
)
returns table (box smallint, next_due_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.auth_actor();
  v_box   smallint;
  v_new   smallint;
  v_next  timestamptz;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  if not exists (select 1 from public.flashcards f where f.id = p_flashcard and f.is_active) then
    raise exception 'flashcard not available' using errcode = '42501';
  end if;

  select fr.box into v_box
  from public.flashcard_reviews fr
  where fr.user_id = v_actor and fr.flashcard_id = p_flashcard;
  v_box := coalesce(v_box, 1);

  v_new := case when p_knew then least(v_box + 1, 5) else 1 end;
  v_next := now() + case v_new
                      when 1 then interval '1 day'
                      when 2 then interval '3 days'
                      when 3 then interval '7 days'
                      when 4 then interval '14 days'
                      else        interval '30 days' end;

  insert into public.flashcard_reviews (user_id, flashcard_id, box, next_due_at, last_reviewed_at)
  values (v_actor, p_flashcard, v_new, v_next, now())
  on conflict (user_id, flashcard_id) do update
    set box = excluded.box,
        next_due_at = excluded.next_due_at,
        last_reviewed_at = excluded.last_reviewed_at;

  insert into public.learning_events (user_id, event_type)
  values (v_actor, 'flashcard_reviewed');

  return query select v_new, v_next;
end $$;

revoke all on function public.auth_review_flashcard(uuid, boolean) from public;
grant execute on function public.auth_review_flashcard(uuid, boolean) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 6. Bookmarks: owner-only, one per question
-- ------------------------------------------------------------
create table public.bookmarks (
  user_id              uuid not null
                       references public.auth_users(id) on delete restrict,
  question_version_id  uuid not null
                       references public.question_versions(id) on delete restrict,
  created_at           timestamptz not null default now(),
  primary key (user_id, question_version_id)
);

create trigger bookmarks_owner
  before insert or update on public.bookmarks
  for each row execute function private.guard_owner_write();

-- ------------------------------------------------------------
-- 7. Streaks: days studied, in Africa/Lagos time
-- ------------------------------------------------------------
create table public.learning_streaks (
  user_id          uuid primary key
                   references public.auth_users(id) on delete restrict,
  current_streak   integer not null default 0
                   check (current_streak >= 0),
  longest_streak   integer not null default 0
                   check (longest_streak >= current_streak),
  last_active_on   date
);

-- Every learning event updates the streak
create or replace function private.update_streak()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_today  date := (now() at time zone 'Africa/Lagos')::date;
  s        public.learning_streaks%rowtype;
begin
  insert into public.learning_streaks (user_id) values (new.user_id)
  on conflict (user_id) do nothing;

  select * into s from public.learning_streaks where user_id = new.user_id for update;

  if s.last_active_on = v_today then
    return new;
  end if;

  update public.learning_streaks set
    current_streak = case
      when s.last_active_on = v_today - 1 then s.current_streak + 1
      else 1 end,
    longest_streak = greatest(
      s.longest_streak,
      case when s.last_active_on = v_today - 1 then s.current_streak + 1 else 1 end),
    last_active_on = v_today
  where user_id = new.user_id;

  return new;
end $$;

create trigger learning_events_streak
  after insert on public.learning_events
  for each row execute function private.update_streak();

-- ------------------------------------------------------------
-- 8. Security: backend only
-- ------------------------------------------------------------
alter table public.learning_events       enable row level security;
alter table public.lesson_progress       enable row level security;
alter table public.study_plans           enable row level security;
alter table public.study_plan_items      enable row level security;
alter table public.study_sessions        enable row level security;
alter table public.flashcards            enable row level security;
alter table public.flashcard_reviews     enable row level security;
alter table public.bookmarks             enable row level security;
alter table public.learning_streaks      enable row level security;

revoke all on public.learning_events, public.lesson_progress, public.study_plans,
              public.study_plan_items, public.study_sessions, public.flashcards,
              public.flashcard_reviews, public.bookmarks, public.learning_streaks
  from anon, authenticated;

-- ------------------------------------------------------------
-- 9. Backend grants
--     Progress, reviews, events and streaks: read only. Written by functions.
-- ------------------------------------------------------------
grant select on public.learning_events, public.lesson_progress,
                public.flashcard_reviews, public.learning_streaks to phoenix_auth_backend;
grant select, insert, update on public.study_plans,
                                public.study_plan_items,
                                public.study_sessions,
                                public.bookmarks           to phoenix_auth_backend;
grant select, insert, update on public.flashcards           to phoenix_auth_backend;

commit;