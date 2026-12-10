-- ============================================================
-- 20261204000019_competition_sweep.sql
-- Automatic completion of competition events, one shared
-- finishing routine, and refusal of answers after the window.
-- Runs after 20261204000018_status_history_actor_fix.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Shared finishing routine: submit, rank, award XP.
--    No identity or time checks here. Callers must do them.
-- ------------------------------------------------------------
create or replace function private.auth_finalize_competition(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e       public.competition_events%rowtype;
  r       record;
  v_type  text;
begin
  select * into e from public.competition_events where id = p_event for update;
  if not found or e.status <> 'scheduled' then
    return;
  end if;

  select code into v_type from public.competition_types where id = e.type_id;

  -- Submit every attempt still open, scored from saved answers only
  update public.competition_attempts set
    status = 'submitted',
    submitted_at = clock_timestamp(),
    score = (
      select coalesce(sum(cai.points), 0)
      from public.competition_attempt_items cai
      where cai.attempt_id = competition_attempts.id)
  where event_id = p_event and status = 'joined';

  -- Rank within this event only. Ties share a rank.
  update public.competition_attempts ca set rank = ranked.rnk
  from (
    select id, rank() over (order by score desc, submitted_at asc) as rnk
    from public.competition_attempts
    where event_id = p_event and status = 'submitted'
  ) ranked
  where ca.id = ranked.id;

  -- XP: once per source, enforced by the ledger's unique key
  for r in
    select id, user_id, rank from public.competition_attempts
    where event_id = p_event and status = 'submitted'
  loop
    perform private.auth_award_xp(r.user_id, 'competition_participation', 'competition_attempt', r.id);
    if r.rank <= 3 then
      perform private.auth_award_xp(r.user_id, 'competition_top_three', 'competition_attempt', r.id);
    end if;
    if v_type = 'daily_challenge' then
      perform private.auth_award_xp(r.user_id, 'daily_challenge', 'daily_challenge_attempt', r.id);
    end if;
  end loop;

  update public.competition_events
     set status = 'completed', completed_at = clock_timestamp()
   where id = p_event;
end $$;

revoke all on function private.auth_finalize_competition(uuid) from public;

-- ------------------------------------------------------------
-- 2. Admin completion: replaces the earlier version.
--    Same permission and end-time rule as before, then the shared routine.
-- ------------------------------------------------------------
create or replace function public.auth_complete_competition_event(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  e       public.competition_events%rowtype;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_require_permission(v_actor, 'battle:administer');

  select * into e from public.competition_events where id = p_event;
  if not found or e.status <> 'scheduled' then
    raise exception 'event is not scheduled' using errcode = '42501';
  end if;
  if clock_timestamp() < e.ends_at then
    raise exception 'event has not ended' using errcode = '42501';
  end if;

  perform private.auth_finalize_competition(p_event);
end $$;

revoke all on function public.auth_complete_competition_event(uuid) from public;
grant execute on function public.auth_complete_competition_event(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 3. Automatic sweep: completes every scheduled event whose
--    end plus the 10-second grace has passed. Scheduler only.
-- ------------------------------------------------------------
create or replace function public.auth_complete_due_competitions()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r       record;
  v_count integer := 0;
begin
  for r in
    select id from public.competition_events
    where status = 'scheduled'
      and ends_at + private.auth_exam_grace() < clock_timestamp()
  loop
    perform private.auth_finalize_competition(r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.auth_complete_due_competitions() from public;
-- Not granted to phoenix_auth_backend. Only the scheduler runs it.

-- ------------------------------------------------------------
-- 4. Refuse new items and answers once the window has closed.
--    Covers both serving an item and saving an answer.
-- ------------------------------------------------------------
create or replace function private.guard_competition_window()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  e public.competition_events%rowtype;
begin
  select ev.* into e
  from public.competition_attempts ca
  join public.competition_events ev on ev.id = ca.event_id
  where ca.id = new.attempt_id;

  if e.status <> 'scheduled' then
    raise exception 'competition is closed' using errcode = '42501';
  end if;
  if clock_timestamp() > e.ends_at + private.auth_exam_grace() then
    raise exception 'past the competition window' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger competition_attempt_items_window
  before insert or update on public.competition_attempt_items
  for each row execute function private.guard_competition_window();

commit;

-- ============================================================
-- SEPARATE STEP, AFTER pg_cron IS ENABLED
-- ============================================================
-- select cron.schedule(
--   'competition-sweep',
--   '* * * * *',
--   $$select public.auth_complete_due_competitions()$$
-- );