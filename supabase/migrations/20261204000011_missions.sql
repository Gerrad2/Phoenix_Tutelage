-- ============================================================
-- 20261204000011_missions.sql
-- Daily missions, tasks, student participation, progress.
-- Runs after 20261204000010_learning.sql.
-- Progress is calculated from stored activity, never sent by the client.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Missions: one published mission per day
-- ------------------------------------------------------------
create table public.missions (
  id            uuid primary key default gen_random_uuid(),
  mission_date  date not null,
  title         text not null
                check (char_length(title) between 1 and 120),
  description   text
                check (description is null or char_length(description) <= 1000),
  status        public.content_status not null default 'draft',
  created_by    uuid not null
                references public.auth_users(id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index missions_one_published_per_day
  on public.missions (mission_date)
  where status = 'published';

create trigger missions_touch_updated_at
  before update on public.missions
  for each row execute function public.auth_touch_updated_at();

-- ------------------------------------------------------------
-- 2. Mission tasks: ordered, each with a target
-- ------------------------------------------------------------
create table public.mission_tasks (
  id            uuid primary key default gen_random_uuid(),
  mission_id    uuid not null
                references public.missions(id) on delete cascade,
  position      smallint not null
                check (position >= 0),
  kind          text not null
                check (kind in ('lesson', 'practice', 'flashcards', 'plan')),
  lesson_id     uuid
                references public.lessons(id) on delete restrict,
  subject_id    uuid
                references public.subjects(id) on delete restrict,
  target_count  smallint not null default 1
                check (target_count between 1 and 100),
  unique (mission_id, position),
  unique (id, mission_id),
  -- Each kind carries exactly the reference it needs
  constraint mission_tasks_shape
    check (
      (kind = 'lesson'     and lesson_id is not null and subject_id is null and target_count = 1)
      or (kind = 'practice'   and subject_id is not null and lesson_id is null)
      or (kind = 'flashcards' and subject_id is not null and lesson_id is null)
      or (kind = 'plan'       and lesson_id is null and subject_id is null)
    )
);

-- Tasks can be edited only while the mission is a draft
create or replace function private.guard_mission_task_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status;
begin
  select status into v_status
  from public.missions where id = coalesce(new.mission_id, old.mission_id);
  if v_status <> 'draft' then
    raise exception 'tasks can only change on a draft mission' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

create trigger mission_tasks_draft_only
  before insert or update or delete on public.mission_tasks
  for each row execute function private.guard_mission_task_edit();

-- ------------------------------------------------------------
-- 3. Participation: a student starts a mission once
-- ------------------------------------------------------------
create table public.user_missions (
  user_id       uuid not null
                references public.auth_users(id) on delete restrict,
  mission_id    uuid not null
                references public.missions(id) on delete restrict,
  started_at    timestamptz not null default now(),
  completed_at  timestamptz,
  primary key (user_id, mission_id),
  constraint user_missions_completed_after_started
    check (completed_at is null or completed_at >= started_at)
);

-- ------------------------------------------------------------
-- 4. Progress per task, per student
-- ------------------------------------------------------------
create table public.user_mission_tasks (
  user_id       uuid not null,
  mission_id    uuid not null,
  task_id       uuid not null,
  progress      smallint not null default 0
                check (progress >= 0),
  completed_at  timestamptz,
  primary key (user_id, task_id),
  constraint user_mission_tasks_participation
    foreign key (user_id, mission_id)
    references public.user_missions(user_id, mission_id) on delete restrict,
  constraint user_mission_tasks_task_in_mission
    foreign key (task_id, mission_id)
    references public.mission_tasks(id, mission_id) on delete restrict
);

-- ------------------------------------------------------------
-- 5. Start today's mission (Africa/Lagos calendar day)
-- ------------------------------------------------------------
create or replace function public.auth_start_mission(p_mission uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_date  date;
  v_status public.content_status;
  v_task  record;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select mission_date, status into v_date, v_status
  from public.missions where id = p_mission;

  if v_status is distinct from 'published' then
    raise exception 'mission not available' using errcode = '42501';
  end if;
  if v_date <> (now() at time zone 'Africa/Lagos')::date then
    raise exception 'only today''s mission can be started' using errcode = '42501';
  end if;

  insert into public.user_missions (user_id, mission_id)
  values (v_actor, p_mission)
  on conflict (user_id, mission_id) do nothing;

  -- One progress row per task, created at start
  for v_task in select id from public.mission_tasks where mission_id = p_mission loop
    insert into public.user_mission_tasks (user_id, mission_id, task_id)
    values (v_actor, p_mission, v_task.id)
    on conflict (user_id, task_id) do nothing;
  end loop;
end $$;

revoke all on function public.auth_start_mission(uuid) from public;
grant execute on function public.auth_start_mission(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 6. Refresh progress from stored activity since the mission started
-- ------------------------------------------------------------
create or replace function public.auth_refresh_mission(p_mission uuid)
returns table (task_id uuid, progress smallint, completed boolean, mission_completed boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_actor    uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_started  timestamptz;
  v_task     record;
  v_count    integer;
  v_capped   smallint;
  v_done     boolean;
  v_all_done boolean := true;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select um.started_at into v_started
  from public.user_missions um
  where um.user_id = v_actor and um.mission_id = p_mission;
  if not found then
    raise exception 'mission not started' using errcode = '42501';
  end if;

  for v_task in
    select t.id, t.kind, t.lesson_id, t.subject_id, t.target_count
    from public.mission_tasks t where t.mission_id = p_mission
    order by t.position
  loop
    v_count := case v_task.kind
      when 'lesson' then (
        select count(*) from public.lesson_progress lp
        where lp.user_id = v_actor and lp.lesson_id = v_task.lesson_id
          and lp.status = 'completed' and lp.updated_at >= v_started)
      when 'practice' then (
        select count(*) from public.practice_answers pa
        join public.question_versions qv on qv.id = pa.question_version_id
        join public.questions q on q.id = qv.question_id
        where pa.user_id = v_actor and q.subject_id = v_task.subject_id
          and pa.answered_at >= v_started)
      when 'flashcards' then (
        select count(*) from public.learning_events e
        where e.user_id = v_actor and e.event_type = 'flashcard_reviewed'
          and e.created_at >= v_started)
      else (
        select count(*) from public.learning_events e
        where e.user_id = v_actor and e.event_type = 'plan_item_completed'
          and e.created_at >= v_started)
    end;

    v_capped := least(v_count, v_task.target_count)::smallint;
    v_done := v_capped >= v_task.target_count;
    if not v_done then v_all_done := false; end if;

    update public.user_mission_tasks umt set
      progress     = v_capped,
      completed_at = case when v_done then coalesce(umt.completed_at, now()) else null end
    where umt.user_id = v_actor and umt.task_id = v_task.id;

    task_id := v_task.id;
    progress := v_capped;
    completed := v_done;
    mission_completed := false;
    return next;
  end loop;

  update public.user_missions set
    completed_at = case when v_all_done then coalesce(completed_at, now()) else null end
  where user_id = v_actor and mission_id = p_mission;

  -- Final row carries the overall result
  task_id := null; progress := null; completed := null;
  mission_completed := v_all_done;
  return next;
end $$;

revoke all on function public.auth_refresh_mission(uuid) from public;
grant execute on function public.auth_refresh_mission(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 7. Security: backend only
-- ------------------------------------------------------------
alter table public.missions             enable row level security;
alter table public.mission_tasks        enable row level security;
alter table public.user_missions        enable row level security;
alter table public.user_mission_tasks   enable row level security;

revoke all on public.missions, public.mission_tasks,
              public.user_missions, public.user_mission_tasks
  from anon, authenticated;

-- ------------------------------------------------------------
-- 8. Backend grants
--     Progress is written only by the functions above.
-- ------------------------------------------------------------
grant select, insert, update on public.missions, public.mission_tasks to phoenix_auth_backend;
grant select                  on public.user_missions, public.user_mission_tasks to phoenix_auth_backend;

commit;