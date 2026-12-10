-- Learning progress, plans and study tools. Progress is written only by server functions.

create table public.learning_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('lesson_opened','section_opened','section_completed','practice_answered','exam_submitted','flashcard_reviewed','plan_item_completed')),
  lesson_version_id uuid references public.lesson_versions(id) on delete set null,
  section_index integer check (section_index is null or section_index >= 0),
  created_at timestamptz not null default now()
);
create index learning_events_user_idx on public.learning_events(user_id, created_at desc);
create trigger learning_events_append_only before update or delete on public.learning_events
  for each row execute function private.reject_mutation();

create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  lesson_version_id uuid not null references public.lesson_versions(id) on delete restrict,
  completed_section_indexes integer[] not null default '{}',
  total_sections smallint not null check (total_sections >= 0),
  percent smallint not null default 0 check (percent between 0 and 100),
  status public.content_status_learning not null default 'not_started',
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create function public.record_lesson_event(p_version uuid, p_event text, p_section integer default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_status public.content_status;
begin
  if v_user is null or private.is_sanctioned(v_user, 'account') then raise exception 'not permitted' using errcode = '42501'; end if;
  select status into v_status from public.lesson_versions where id = p_version;
  if v_status is distinct from 'published' then raise exception 'lesson not available' using errcode = '42501'; end if;
  if p_event not in ('lesson_opened','section_opened') then raise exception 'invalid event' using errcode = '22023'; end if;
  insert into public.learning_events(user_id, event_type, lesson_version_id, section_index)
  values (v_user, p_event, p_version, p_section);
end $$;

-- Completion needs a recorded opening of that section. Percent is derived from completed sections.
create function public.record_section_completed(p_version uuid, p_section integer)
returns table(percent smallint, status public.content_status_learning)
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_lesson uuid; v_total integer; v_done integer[]; v_pct smallint; v_status public.content_status_learning;
begin
  if v_user is null or private.is_sanctioned(v_user, 'account') then raise exception 'not permitted' using errcode = '42501'; end if;
  select lv.lesson_id, jsonb_array_length(lv.sections) into v_lesson, v_total
    from public.lesson_versions lv where lv.id = p_version and lv.status = 'published';
  if not found then raise exception 'lesson not available' using errcode = '42501'; end if;
  if p_section < 0 or p_section >= v_total then raise exception 'section out of range' using errcode = '22023'; end if;
  if not exists (select 1 from public.learning_events e where e.user_id = v_user and e.lesson_version_id = p_version
                   and e.event_type = 'section_opened' and e.section_index = p_section) then
    raise exception 'section was not opened' using errcode = '42501';
  end if;

  select coalesce(array(select distinct x from unnest(lp.completed_section_indexes || p_section) x order by x), array[p_section])
    into v_done from (select 1) s left join public.lesson_progress lp on lp.user_id = v_user and lp.lesson_id = v_lesson;
  v_pct := round(100.0 * cardinality(v_done) / greatest(v_total, 1))::smallint;
  v_status := case when cardinality(v_done) >= v_total then 'completed' else 'in_progress' end;

  insert into public.lesson_progress(user_id, lesson_id, lesson_version_id, completed_section_indexes, total_sections, percent, status, updated_at)
  values (v_user, v_lesson, p_version, v_done, v_total, v_pct, v_status, now())
  on conflict (user_id, lesson_id) do update
    set lesson_version_id = excluded.lesson_version_id, completed_section_indexes = excluded.completed_section_indexes,
        total_sections = excluded.total_sections, percent = excluded.percent, status = excluded.status, updated_at = now();

  insert into public.learning_events(user_id, event_type, lesson_version_id, section_index)
  values (v_user, 'section_completed', p_version, p_section);
  return query select v_pct, v_status;
end $$;

-- Planning and timers: students own these and may write them.
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  start_date date not null,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);

create table public.study_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid,
  lesson_id uuid references public.lessons(id) on delete set null,
  due_on date,
  position integer not null default 0 check (position >= 0),
  status text not null default 'planned' check (status in ('planned','done','skipped')),
  foreign key (topic_id) references public.topics(id) on delete set null,
  unique (plan_id, position)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  planned_seconds integer not null check (planned_seconds between 60 and 14400),
  break_seconds integer not null default 0 check (break_seconds between 0 and 3600),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create index study_sessions_user_idx on public.study_sessions(user_id, started_at desc);

-- Spaced repetition for flashcards. Schedule: day 1, day 3, day 7, then adjusted by result.
create table public.flashcard_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  flashcard_id uuid not null,
  box smallint not null default 1 check (box between 1 and 5),
  next_due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  primary key (user_id, flashcard_id)
);

create table public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_version_id uuid not null references public.question_versions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_version_id)
);

create table public.question_error_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  question_version_id uuid not null references public.question_versions(id) on delete cascade,
  category text not null check (category in ('wrong_answer','unclear','typo','image_missing','other')),
  description text not null check (char_length(description) between 1 and 2000),
  status text not null default 'open' check (status in ('open','triaged','accepted','rejected')),
  created_at timestamptz not null default now()
);

-- Streak derived by a trigger from learning events (date of last activity).
create table public.learning_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_days integer not null default 0 check (current_days >= 0),
  longest_days integer not null default 0 check (longest_days >= current_days),
  last_activity_date date
);

create function private.update_streak() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.learning_streaks%rowtype; v_today date := (now() at time zone 'Africa/Lagos')::date;
begin
  select * into s from public.learning_streaks where user_id = new.user_id;
  if not found then
    insert into public.learning_streaks(user_id, current_days, longest_days, last_activity_date) values (new.user_id, 1, 1, v_today);
  elsif s.last_activity_date = v_today then
    return new;
  elsif s.last_activity_date = v_today - 1 then
    update public.learning_streaks set current_days = current_days + 1,
      longest_days = greatest(longest_days, current_days + 1), last_activity_date = v_today where user_id = new.user_id;
  else
    update public.learning_streaks set current_days = 1, last_activity_date = v_today where user_id = new.user_id;
  end if;
  return new;
end $$;
create trigger learning_events_streak after insert on public.learning_events
  for each row execute function private.update_streak();

-- RLS and grants -----------------------------------------------------------------------
alter table public.learning_events enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.study_plans enable row level security;
alter table public.study_plan_items enable row level security;
alter table public.study_sessions enable row level security;
alter table public.flashcard_reviews enable row level security;
alter table public.bookmarks enable row level security;
alter table public.question_error_reports enable row level security;
alter table public.learning_streaks enable row level security;

grant select on public.learning_events, public.lesson_progress, public.learning_streaks, public.flashcard_reviews to authenticated;
create policy learning_events_own on public.learning_events for select to authenticated using (user_id = (select auth.uid()));
create policy progress_own on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()));
create policy streak_own on public.learning_streaks for select to authenticated using (user_id = (select auth.uid()));
create policy flashcard_reviews_own on public.flashcard_reviews for select to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.study_plans, public.study_sessions, public.bookmarks to authenticated;
create policy study_plans_own on public.study_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy study_sessions_own on public.study_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bookmarks_own on public.bookmarks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.study_plan_items to authenticated;
create policy plan_items_own on public.study_plan_items for all to authenticated
  using (exists (select 1 from public.study_plans p where p.id = plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.study_plans p where p.id = plan_id and p.user_id = (select auth.uid())));

grant select, insert on public.question_error_reports to authenticated;
create policy error_reports_own on public.question_error_reports for all to authenticated
  using (reporter_id = (select auth.uid())) with check (reporter_id = (select auth.uid()) and status = 'open');

grant execute on function public.record_lesson_event(uuid, text, integer) to authenticated;
grant execute on function public.record_section_completed(uuid, integer) to authenticated;