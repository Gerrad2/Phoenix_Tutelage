-- ============================================================
-- 20261204000014_arena_and_xp.sql
-- Competition types and events, items, attempts, per-item timing,
-- scoring, daily challenge, XP rules and ledger.
-- Runs after 20261204000013_safety_and_suspensions.sql.
-- Not yet tested.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Competition types: proposed, then approved by a main admin
-- ------------------------------------------------------------
create table public.competition_types (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique
                  check (code ~ '^[a-z_]{3,40}$'),
  name            text not null
                  check (char_length(name) between 1 and 120),
  proposed_by     uuid not null
                  references public.auth_users(id) on delete restrict,
  approved_by     uuid
                  references public.auth_users(id) on delete restrict,
  approved_at     timestamptz,
  status          text not null default 'proposed'
                  check (status in ('proposed', 'approved', 'retired')),
  created_at      timestamptz not null default now(),
  constraint competition_types_approval_consistent
    check ((status = 'proposed') or (approved_by is not null and approved_at is not null)),
  constraint competition_types_no_self_approval
    check (approved_by is null or approved_by <> proposed_by)
);

create or replace function public.auth_propose_competition_type(
  p_code text,
  p_name text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');
  perform private.auth_require_permission(v_actor, 'battle:administer');

  insert into public.competition_types (code, name, proposed_by)
  values (p_code, p_name, v_actor)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.auth_propose_competition_type(text, text) from public;
grant execute on function public.auth_propose_competition_type(text, text) to phoenix_auth_backend;

-- Approval: main admin only, with MFA. Proposer cannot approve.
create or replace function public.auth_approve_competition_type(p_type uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');
  perform private.auth_require_permission(v_actor, 'role:approve_admin');

  update public.competition_types set
    status = 'approved', approved_by = v_actor, approved_at = now()
  where id = p_type and status = 'proposed';

  if not found then
    raise exception 'type not found or not pending' using errcode = '42501';
  end if;
end $$;

revoke all on function public.auth_approve_competition_type(uuid) from public;
grant execute on function public.auth_approve_competition_type(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 2. Events: built from approved types, frozen once scheduled
-- ------------------------------------------------------------
create table public.competition_events (
  id           uuid primary key default gen_random_uuid(),
  type_id      uuid not null
               references public.competition_types(id) on delete restrict,
  title        text not null
               check (char_length(title) between 1 and 200),
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  status       text not null default 'draft'
               check (status in ('draft', 'scheduled', 'completed', 'cancelled')),
  created_by   uuid not null
               references public.auth_users(id) on delete restrict,
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  constraint competition_events_window
    check (ends_at > starts_at),
  constraint competition_events_completed_consistent
    check ((status = 'completed') = (completed_at is not null))
);

-- Only approved types can host events
create or replace function private.guard_event_type()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.competition_types t
    where t.id = new.type_id and t.status = 'approved'
  ) then
    raise exception 'event must use an approved competition type' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger competition_events_type_approved
  before insert or update of type_id on public.competition_events
  for each row execute function private.guard_event_type();

-- Status moves forward only: draft -> scheduled -> completed, or cancelled from draft/scheduled
create or replace function private.guard_event_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = new.status then
    return new;
  end if;
  if not (
    (old.status = 'draft' and new.status in ('scheduled', 'cancelled'))
    or (old.status = 'scheduled' and new.status in ('completed', 'cancelled'))
  ) then
    raise exception 'invalid event status change % -> %', old.status, new.status
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger competition_events_status_forward
  before update of status on public.competition_events
  for each row execute function private.guard_event_status();

-- ------------------------------------------------------------
-- 3. Items: questions in an event, frozen once scheduled
-- ------------------------------------------------------------
create table public.competition_items (
  event_id              uuid not null
                        references public.competition_events(id) on delete cascade,
  position              smallint not null
                        check (position >= 0),
  question_version_id   uuid not null
                        references public.question_versions(id) on delete restrict,
  round_format          text not null
                        check (round_format in ('standard_cbt', 'rapid_fire')),
  base_points           smallint not null
                        check (base_points between 1 and 100),
  time_allowed_seconds  smallint not null
                        check (time_allowed_seconds between 5 and 600),
  primary key (event_id, position),
  unique (event_id, question_version_id)
);

create or replace function private.guard_competition_item()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_require_permission(v_actor, 'battle:administer');

  if tg_op = 'DELETE' then
    if exists (select 1 from public.competition_events e where e.id = old.event_id and e.status <> 'draft') then
      raise exception 'items cannot be removed once scheduled' using errcode = '42501';
    end if;
    return old;
  end if;

  if exists (select 1 from public.competition_events e where e.id = new.event_id and e.status <> 'draft') then
    raise exception 'items cannot change once scheduled' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.question_versions v
    join private.question_keys k on k.question_version_id = v.id
    where v.id = new.question_version_id and v.status = 'published'
  ) then
    raise exception 'competition items need a published question with an answer key' using errcode = '42501';
  end if;

  return new;
end $$;

create trigger competition_items_guard
  before insert or update or delete on public.competition_items
  for each row execute function private.guard_competition_item();

-- Schedule an event: moves draft to scheduled, needs at least one item
create or replace function public.auth_schedule_competition_event(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_require_permission(v_actor, 'battle:administer');

  if not exists (select 1 from public.competition_items where event_id = p_event) then
    raise exception 'event has no items' using errcode = '22023';
  end if;

  update public.competition_events set status = 'scheduled'
  where id = p_event and status = 'draft';
  if not found then
    raise exception 'event is not a draft' using errcode = '42501';
  end if;
end $$;

revoke all on function public.auth_schedule_competition_event(uuid) from public;
grant execute on function public.auth_schedule_competition_event(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 4. Attempts: one per student per event
-- ------------------------------------------------------------
create table public.competition_attempts (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null
                references public.competition_events(id) on delete restrict,
  user_id       uuid not null
                references public.auth_users(id) on delete restrict,
  status        text not null default 'joined'
                check (status in ('joined', 'submitted', 'disqualified')),
  joined_at     timestamptz not null default now(),
  submitted_at  timestamptz,
  score         numeric(9,2)
                check (score is null or score >= 0),
  rank          integer
                check (rank is null or rank > 0),
  unique (event_id, user_id),
  unique (id, event_id),
  constraint competition_attempts_submitted_consistent
    check ((status = 'joined') = (submitted_at is null)),
  constraint competition_attempts_rank_needs_score
    check ((score is null) = (rank is null))
);

-- Daily challenge: one permanent attempt per student per date
create table public.daily_challenge_attempts (
  user_id         uuid not null
                  references public.auth_users(id) on delete restrict,
  challenge_date  date not null,
  event_id        uuid not null,
  attempt_id      uuid not null,
  primary key (user_id, challenge_date),
  constraint daily_challenge_attempt_in_event
    foreign key (attempt_id, event_id)
    references public.competition_attempts(id, event_id) on delete restrict
);

create trigger daily_challenge_attempts_no_mutation
  before update or delete on public.daily_challenge_attempts
  for each row execute function public.auth_block_mutation();

-- Join: active window, one attempt, daily challenge rules
create or replace function public.auth_join_competition(p_event uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  e         public.competition_events%rowtype;
  v_type    text;
  v_attempt uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select * into e from public.competition_events where id = p_event;
  if not found or e.status <> 'scheduled' then
    raise exception 'event not open' using errcode = '42501';
  end if;
  if clock_timestamp() < e.starts_at or clock_timestamp() > e.ends_at then
    raise exception 'event is outside its window' using errcode = '42501';
  end if;

  select code into v_type from public.competition_types where id = e.type_id;

  insert into public.competition_attempts (event_id, user_id)
  values (p_event, v_actor)
  returning id into v_attempt;

  if v_type = 'daily_challenge' then
    insert into public.daily_challenge_attempts
      (user_id, challenge_date, event_id, attempt_id)
    values
      (v_actor, (e.starts_at at time zone 'Africa/Lagos')::date, p_event, v_attempt);
  end if;

  return v_attempt;
end $$;

revoke all on function public.auth_join_competition(uuid) from public;
grant execute on function public.auth_join_competition(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 5. Per-item timing and answers, server-timed
-- ------------------------------------------------------------
create table public.competition_attempt_items (
  attempt_id           uuid not null,
  event_id             uuid not null,
  position             smallint not null,
  question_version_id  uuid not null,
  served_at            timestamptz not null,
  answered_at          timestamptz,
  option_id            uuid,
  points               numeric(6,2) not null default 0
                       check (points >= 0),
  primary key (attempt_id, position),
  constraint competition_attempt_items_attempt
    foreign key (attempt_id, event_id)
    references public.competition_attempts(id, event_id) on delete restrict,
  constraint competition_attempt_items_item
    foreign key (event_id, position)
    references public.competition_items(event_id, position) on delete restrict,
  constraint competition_attempt_items_option
    foreign key (option_id, question_version_id)
    references public.question_options(id, question_version_id) on delete restrict,
  constraint competition_attempt_items_answer_after_served
    check (answered_at is null or answered_at >= served_at)
);

create trigger competition_attempt_items_no_delete
  before delete on public.competition_attempt_items
  for each row execute function public.auth_block_mutation();

-- Serve the next item. Only one item is open at a time.
create or replace function public.auth_next_competition_item(p_attempt uuid)
returns table (
  item_position         smallint,
  item_question_version_id uuid,
  item_round_format     text,
  item_time_allowed_seconds smallint,
  item_served_at        timestamptz
)
language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  a         public.competition_attempts%rowtype;
  v_open    integer;
  v_item    record;
  v_now     timestamptz := clock_timestamp();
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select * into a from public.competition_attempts where id = p_attempt for update;
  if not found or a.user_id <> v_actor or a.status <> 'joined' then
    raise exception 'attempt not open for you' using errcode = '42501';
  end if;

  select count(*) into v_open from public.competition_attempt_items
  where attempt_id = p_attempt and answered_at is null;
  if v_open > 0 then
    raise exception 'answer the current item first' using errcode = '42501';
  end if;

  select ci.* into v_item
  from public.competition_items ci
  where ci.event_id = a.event_id
    and not exists (
      select 1 from public.competition_attempt_items cai
      where cai.attempt_id = p_attempt and cai.position = ci.position)
  order by ci.position
  limit 1;

  if not found then
    raise exception 'no items left' using errcode = '42501';
  end if;

  insert into public.competition_attempt_items
    (attempt_id, event_id, position, question_version_id, served_at)
  values
    (p_attempt, a.event_id, v_item.position, v_item.question_version_id, v_now);

  return query select v_item.position, v_item.question_version_id,
                      v_item.round_format, v_item.time_allowed_seconds, v_now;
end $$;

revoke all on function public.auth_next_competition_item(uuid) from public;
grant execute on function public.auth_next_competition_item(uuid) to phoenix_auth_backend;

-- Answer the item currently served. Points computed here, never sent by the client.
create or replace function public.auth_answer_competition_item(
  p_attempt uuid,
  p_option  uuid
)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  v_actor    uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  a          public.competition_attempts%rowtype;
  cai        public.competition_attempt_items%rowtype;
  ci         public.competition_items%rowtype;
  v_correct  boolean;
  v_now      timestamptz := clock_timestamp();
  v_elapsed  numeric;
  v_remain   numeric;
  v_points   numeric;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select * into a from public.competition_attempts where id = p_attempt for update;
  if not found or a.user_id <> v_actor or a.status <> 'joined' then
    raise exception 'attempt not open for you' using errcode = '42501';
  end if;

  select * into cai from public.competition_attempt_items
  where attempt_id = p_attempt and answered_at is null
  order by position limit 1
  for update;
  if not found then
    raise exception 'no item is open' using errcode = '42501';
  end if;

  select * into ci from public.competition_items
  where event_id = a.event_id and position = cai.position;

  -- Answer must belong to the served question
  select (k.correct_option_id = p_option) into v_correct
  from private.question_keys k where k.question_version_id = cai.question_version_id;
  if v_correct is null then
    raise exception 'question has no scoring key' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.question_options o
    where o.id = p_option and o.question_version_id = cai.question_version_id
  ) then
    raise exception 'option does not belong to this question' using errcode = '22023';
  end if;

  if v_correct then
    if ci.round_format = 'standard_cbt' then
      v_points := ci.base_points;
    else
      -- Rapid fire: base x remaining time / time allowed
      v_elapsed := extract(epoch from (v_now - cai.served_at));
      v_remain := greatest(0, ci.time_allowed_seconds - v_elapsed);
      v_points := round(ci.base_points * v_remain / ci.time_allowed_seconds, 2);
    end if;
  else
    v_points := 0;
  end if;

  -- Update the item. The unique check makes a second answer impossible.
  update public.competition_attempt_items set
    answered_at = v_now, option_id = p_option, points = v_points
  where attempt_id = p_attempt and position = cai.position;

  return v_points;
end $$;

revoke all on function public.auth_answer_competition_item(uuid, uuid) from public;
grant execute on function public.auth_answer_competition_item(uuid, uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 6. XP: admin-set amounts, awarded once per source
-- ------------------------------------------------------------
create table public.xp_rules (
  code         text primary key
               check (code ~ '^[a-z_]{3,40}$'),
  amount       integer not null
               check (amount between 1 and 500),
  description  text not null
               check (char_length(description) between 1 and 300),
  updated_by   uuid
               references public.auth_users(id) on delete restrict,
  updated_at   timestamptz not null default now()
);

insert into public.xp_rules (code, amount, description) values
  ('competition_participation', 5,  'Submitting a competition attempt'),
  ('competition_top_three',    10,  'Finishing in the top three of an event'),
  ('daily_challenge',           5,  'Completing the daily challenge')
on conflict (code) do nothing;

create table public.xp_ledger (
  id           bigint generated always as identity primary key,
  user_id      uuid not null
               references public.auth_users(id) on delete restrict,
  amount       integer not null
               check (amount <> 0),
  rule_code    text not null
               references public.xp_rules(code) on delete restrict,
  source_type  text not null
               check (source_type in ('competition_attempt', 'daily_challenge_attempt')),
  source_id    uuid not null,
  created_at   timestamptz not null default now(),
  constraint xp_ledger_once_per_source
    unique (user_id, rule_code, source_type, source_id)
);

create trigger xp_ledger_no_mutation
  before update or delete on public.xp_ledger
  for each row execute function public.auth_block_mutation();

-- Only the completion function awards XP
create or replace function private.auth_award_xp(
  p_user uuid, p_rule text, p_source_type text, p_source uuid
)
returns void language plpgsql security definer set search_path = '' as $$
declare v_amount integer;
begin
  select amount into v_amount from public.xp_rules where code = p_rule;
  insert into public.xp_ledger (user_id, amount, rule_code, source_type, source_id)
  values (p_user, v_amount, p_rule, p_source_type, p_source)
  on conflict on constraint xp_ledger_once_per_source do nothing;
end $$;

revoke all on function private.auth_award_xp(uuid, text, text, uuid) from public;

-- ------------------------------------------------------------
-- 7. Complete an event: submit remaining attempts, rank, award XP
--    Runs once, after the event end plus grace. Admin only.
-- ------------------------------------------------------------
create or replace function public.auth_complete_competition_event(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  e       public.competition_events%rowtype;
  r       record;
  v_type  text;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_require_permission(v_actor, 'battle:administer');

  select * into e from public.competition_events where id = p_event for update;
  if not found or e.status <> 'scheduled' then
    raise exception 'event is not scheduled' using errcode = '42501';
  end if;
  if clock_timestamp() < e.ends_at then
    raise exception 'event has not ended' using errcode = '42501';
  end if;

  select code into v_type from public.competition_types where id = e.type_id;

  -- Close open attempts, then score them
  update public.competition_attempts set
    status = 'submitted', submitted_at = clock_timestamp(),
    score = (
      select coalesce(sum(cai.points), 0)
      from public.competition_attempt_items cai
      where cai.attempt_id = competition_attempts.id)
  where event_id = p_event and status = 'joined';

  -- Rank submitted attempts within this event only. Ties share a rank.
  update public.competition_attempts ca set rank = ranked.rnk
  from (
    select id, rank() over (order by score desc, submitted_at asc) as rnk
    from public.competition_attempts
    where event_id = p_event and status = 'submitted'
  ) ranked
  where ca.id = ranked.id;

  -- XP: participation for everyone submitted, bonus for top three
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

  update public.competition_events set status = 'completed', completed_at = clock_timestamp()
  where id = p_event;
end $$;

revoke all on function public.auth_complete_competition_event(uuid) from public;
grant execute on function public.auth_complete_competition_event(uuid) to phoenix_auth_backend;

-- ------------------------------------------------------------
-- 8. Security: backend only
-- ------------------------------------------------------------
alter table public.competition_types           enable row level security;
alter table public.competition_events          enable row level security;
alter table public.competition_items           enable row level security;
alter table public.competition_attempts        enable row level security;
alter table public.daily_challenge_attempts    enable row level security;
alter table public.competition_attempt_items   enable row level security;
alter table public.xp_rules                    enable row level security;
alter table public.xp_ledger                   enable row level security;

revoke all on public.competition_types, public.competition_events,
              public.competition_items, public.competition_attempts,
              public.daily_challenge_attempts, public.competition_attempt_items,
              public.xp_rules, public.xp_ledger
  from anon, authenticated;

-- ------------------------------------------------------------
-- 9. Backend grants
--     Scores, ranks and XP are written only by the functions above.
-- ------------------------------------------------------------
grant select, insert         on public.competition_types  to phoenix_auth_backend;
grant select, insert, update on public.competition_events to phoenix_auth_backend;
grant select, insert, update on public.competition_items  to phoenix_auth_backend;
grant select                 on public.competition_attempts,
                                public.daily_challenge_attempts,
                                public.competition_attempt_items,
                                public.xp_ledger,
                                public.xp_rules            to phoenix_auth_backend;
grant update                 on public.xp_rules            to phoenix_auth_backend;

commit;