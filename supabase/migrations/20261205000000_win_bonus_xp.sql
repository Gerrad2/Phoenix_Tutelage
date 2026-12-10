-- XP amounts and win bonus. Reference data plus the finalize rule.

update public.xp_rules set amount = 30, updated_at = now() where code = 'competition_top_three';
update public.xp_rules set amount = 20, updated_at = now() where code = 'daily_challenge';

insert into public.xp_rules (code, amount, description, updated_at)
select 'competition_winner', 50, 'Won an arena event (rank 1)', now()
where not exists (select 1 from public.xp_rules where code = 'competition_winner');

create or replace function private.auth_finalize_competition(p_event uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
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

  -- Submit open attempts and set score and rank together, in one update
  update public.competition_attempts ca set
    status       = 'submitted',
    submitted_at = clock_timestamp(),
    score        = s.total,
    rank         = s.rnk
  from (
    select
      a.id,
      coalesce(sum(cai.points), 0) as total,
      rank() over (order by coalesce(sum(cai.points), 0) desc, clock_timestamp() asc) as rnk
    from public.competition_attempts a
    left join public.competition_attempt_items cai on cai.attempt_id = a.id
    where a.event_id = p_event and a.status = 'joined'
    group by a.id
  ) s
  where ca.id = s.id;

  -- XP: once per source, enforced by the ledger's unique key
  for r in
    select id, user_id, rank from public.competition_attempts
    where event_id = p_event and status = 'submitted'
  loop
    perform private.auth_award_xp(r.user_id, 'competition_participation', 'competition_attempt', r.id);
    if r.rank = 1 then
      perform private.auth_award_xp(r.user_id, 'competition_winner', 'competition_attempt', r.id);
    elsif r.rank <= 3 then
      perform private.auth_award_xp(r.user_id, 'competition_top_three', 'competition_attempt', r.id);
    end if;
    if v_type = 'daily_challenge' then
      perform private.auth_award_xp(r.user_id, 'daily_challenge', 'daily_challenge_attempt', r.id);
    end if;
  end loop;

  update public.competition_events
     set status = 'completed', completed_at = clock_timestamp()
   where id = p_event;
end $function$;