-- ============================================================
-- 20261204000018_status_history_actor_fix.sql
-- Status history: always write actor and role together.
-- Runs after 20261204000017_revoke_backend_key_access.sql.
-- Not yet tested.
-- ============================================================

begin;

create or replace function public.auth_log_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_role  text := nullif(current_setting('auth.actor_role', true), '');
begin
  if new.status is distinct from old.status then
    -- An actor with no stated role is recorded as 'unknown', never dropped
    if v_actor is not null and v_role is null then
      v_role := 'unknown';
    end if;
    -- A role with no actor is not recorded
    if v_actor is null then
      v_role := null;
    end if;

    insert into public.auth_account_status_history
      (user_id, from_status, to_status, reason, changed_by, changed_by_role, starts_at)
    values
      (new.id, old.status, new.status,
       coalesce(nullif(current_setting('auth.status_reason', true), ''), 'unspecified'),
       v_actor, v_role, now());
  end if;
  return new;
end $$;

commit;