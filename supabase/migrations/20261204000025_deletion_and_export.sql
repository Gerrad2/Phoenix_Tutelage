-- ============================================================
-- 20261204000025_deletion_and_export.sql
-- Minimum age 13; immediate account deactivation on deletion
-- request; scheduled erasure; data export before erasure.
-- Runs after 20261204000024_date_of_birth_age_rules.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Minimum age 13
create or replace function private.guard_profile_dob()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.date_of_birth is null then
    if tg_op = 'INSERT' then
      raise exception 'date of birth is required' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.date_of_birth > (now() at time zone 'Africa/Lagos')::date then
    raise exception 'date of birth cannot be in the future' using errcode = '23514';
  end if;
  if private.auth_age_years(new.date_of_birth) < 13 then
    raise exception 'students must be at least 13 years old' using errcode = '42501';
  end if;
  return new;
end $$;

-- 2. Privacy requests may be closed by the system (no admin closer)
alter table public.privacy_requests drop constraint privacy_requests_closed_consistent;
alter table public.privacy_requests add constraint privacy_requests_closed_consistent
  check ((status = 'open') = (closed_at is null));

-- 3. Notifications: erasure may remove them; normal rules unchanged
create or replace function private.guard_notification_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('auth.erasure', true) = 'on' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'notifications cannot be deleted by this path' using errcode = '42501';
  end if;
  if new.user_id is distinct from old.user_id
     or new.type_code is distinct from old.type_code
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at
     or new.dedup_key is distinct from old.dedup_key then
    raise exception 'only read state can change' using errcode = '42501';
  end if;
  if old.read_at is not null and new.read_at is distinct from old.read_at then
    raise exception 'read state is already set' using errcode = '42501';
  end if;
  return new;
end $$;

-- 4. Export: the student's own data, readable before erasure
create or replace function public.auth_export_my_data()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_result jsonb;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'account', (select jsonb_build_object('email', email, 'created_at', created_at, 'status', status)
                from public.auth_users where id = v_actor),
    'profile', (select jsonb_build_object('display_name', display_name, 'exam_year', exam_year,
                                          'theme', theme, 'date_of_birth', date_of_birth)
                from public.user_profiles where user_id = v_actor),
    'consents', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'granted', granted,
                                             'at', created_at) order by created_at)
                          from public.consent_events where user_id = v_actor), '[]'::jsonb),
    'learning_events', coalesce((select jsonb_agg(jsonb_build_object('type', event_type, 'at', created_at)
                                   order by created_at)
                                 from public.learning_events where user_id = v_actor), '[]'::jsonb),
    'practice_answers', coalesce((select jsonb_agg(jsonb_build_object('question_version', question_version_id,
                                                 'correct', is_correct, 'at', answered_at))
                                  from public.practice_answers where user_id = v_actor), '[]'::jsonb),
    'exam_attempts', coalesce((select jsonb_agg(jsonb_build_object('exam', exam_id, 'status', status,
                                              'score', score, 'max_score', max_score,
                                              'submitted_at', submitted_at))
                               from public.exam_attempts where user_id = v_actor), '[]'::jsonb),
    'memory_notes', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'note', note))
                              from public.memory_items where user_id = v_actor), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(jsonb_build_object('body', body, 'created_at', created_at))
                       from public.posts where author_id = v_actor), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('body', body, 'created_at', created_at))
                          from public.comments where author_id = v_actor), '[]'::jsonb)
  ) into v_result;

  return v_result;
end $$;

revoke all on function public.auth_export_my_data() from public;
grant execute on function public.auth_export_my_data() to phoenix_auth_backend;

-- 5. Student requests deletion: account deactivated at once, sessions ended
create or replace function public.auth_request_account_deletion()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;

  insert into public.privacy_requests (user_id, kind)
  values (v_actor, 'deletion')
  returning id into v_id;

  perform private.auth_set_status(v_actor, 'deleted', 'account deletion requested by student', v_actor);

  update public.auth_users set deleted_at = now() where id = v_actor;

  update public.auth_sessions set revoked_at = now(), revoked_reason = 'logout'
  where user_id = v_actor and revoked_at is null;

  update public.auth_refresh_tokens set revoked_at = now()
  where user_id = v_actor and revoked_at is null;

  insert into public.auth_security_events (user_id, event_type, severity, metadata)
  values (v_actor, 'account_deletion_requested', 'info', jsonb_build_object('request_id', v_id));

  return v_id;
end $$;

revoke all on function public.auth_request_account_deletion() from public;
grant execute on function public.auth_request_account_deletion() to phoenix_auth_backend;

-- 6. Erase one student (private): anonymise personal data, keep academic and audit records
create or replace function private.auth_erase_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old_email text;
begin
  select email::text into v_old_email from public.auth_users where id = p_user;

  -- Owner-only guards check the actor, so the erasure acts as the student
  perform set_config('auth.actor_id', p_user::text, true);
  perform set_config('auth.erasure', 'on', true);

  delete from public.auth_credentials where user_id = p_user;
  delete from public.auth_email_verifications where user_id = p_user;
  delete from public.auth_password_resets where user_id = p_user;
  delete from public.auth_otp_codes where user_id = p_user;
  delete from public.auth_mfa_factors where user_id = p_user;
  delete from public.auth_recovery_codes where user_id = p_user;
  delete from public.auth_login_attempts
    where user_id = p_user or email_attempted = v_old_email;

  update public.auth_refresh_tokens set ip_hash = null, revoked_at = coalesce(revoked_at, now())
  where user_id = p_user;
  update public.auth_sessions set device_name = null, device_id = null,
                                  ip_hash = null, user_agent = null
  where user_id = p_user;

  delete from public.memory_items where user_id = p_user;
  delete from public.notifications where user_id = p_user;
  delete from public.notification_preferences where user_id = p_user;
  delete from public.push_devices where user_id = p_user;
  delete from public.bookmarks where user_id = p_user;
  delete from public.study_plan_items
    where plan_id in (select id from public.study_plans where user_id = p_user);
  delete from public.study_plans where user_id = p_user;
  delete from public.study_sessions where user_id = p_user;

  update public.group_memberships set status = 'left', ended_at = now()
  where user_id = p_user and status = 'active';

  update public.user_profiles set display_name = 'Deleted user', avatar_url = null,
                                  exam_year = null, date_of_birth = null, theme = 'system'
  where user_id = p_user;

  update public.auth_users set email = ('erased-' || p_user::text || '@erased.invalid')::citext,
                               phone = null, phone_verified_at = null,
                               email_verified_at = null, last_login_at = null
  where id = p_user;

  perform set_config('auth.erasure', '', true);
  perform set_config('auth.actor_id', '', true);
end $$;

revoke all on function private.auth_erase_user(uuid) from public;

-- 7. Scheduled sweep: erases every open deletion request
create or replace function public.auth_erase_due_deletions()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r       record;
  v_count integer := 0;
begin
  for r in
    select id, user_id from public.privacy_requests
    where kind = 'deletion' and status = 'open'
    order by opened_at
    limit 200
    for update skip locked
  loop
    perform private.auth_erase_user(r.user_id);

    update public.privacy_requests
       set status = 'completed', closed_at = clock_timestamp(),
           closed_by = null, closure_note = 'erased by scheduled process'
     where id = r.id;

    insert into public.auth_security_events (user_id, event_type, severity, metadata)
    values (r.user_id, 'account_erased', 'info', jsonb_build_object('request_id', r.id));

    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.auth_erase_due_deletions() from public;
-- Not granted to phoenix_auth_backend. Only the scheduler runs it.

commit;

-- ============================================================
-- SEPARATE STEP, AFTER THE MIGRATION APPLIES
-- ============================================================
-- select cron.schedule(
--   'erasure-sweep',
--   '*/5 * * * *',
--   $$select public.auth_erase_due_deletions()$$
-- );