-- ============================================================
-- 20261204000017_revoke_backend_key_access.sql
-- 1. Remove direct access to answer keys for the backend role.
-- 2. Add the only path that writes an answer key: the author,
--    while the version is still editable.
-- Runs after 20261204000016_ai_notifications_media.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. The backend role never reads or writes keys directly
revoke all on private.question_keys from phoenix_auth_backend;

-- 2. Key entry: author only, one key form, editable versions only
create or replace function public.auth_set_question_key(
  p_version        uuid,
  p_correct_label  text,
  p_accepted       jsonb
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_author  uuid;
  v_option  uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  select qv.author_id into v_author
  from public.question_versions qv where qv.id = p_version;

  if not found then
    raise exception 'version not found' using errcode = 'P0002';
  end if;
  if v_author <> v_actor then
    raise exception 'only the author can set the answer key' using errcode = '42501';
  end if;

  -- Exactly one form: a correct option label, or an accepted answer
  if (p_correct_label is null) = (p_accepted is null) then
    raise exception 'give exactly one: a correct label or an accepted answer'
      using errcode = '22023';
  end if;

  if p_correct_label is not null then
    select o.id into v_option
    from public.question_options o
    where o.question_version_id = p_version and o.label = p_correct_label;

    if v_option is null then
      raise exception 'no option with label %', p_correct_label using errcode = '22023';
    end if;
  end if;

  insert into private.question_keys (question_version_id, correct_option_id, accepted_answer)
  values (p_version, v_option, p_accepted)
  on conflict (question_version_id) do update
    set correct_option_id = excluded.correct_option_id,
        accepted_answer   = excluded.accepted_answer;
end $$;

revoke all on function public.auth_set_question_key(uuid, text, jsonb) from public;
grant execute on function public.auth_set_question_key(uuid, text, jsonb) to phoenix_auth_backend;

commit;