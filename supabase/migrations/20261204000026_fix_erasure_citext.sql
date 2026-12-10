-- ============================================================
-- 20261204000026_fix_erasure_citext.sql
-- Erasure used citext without its schema. Name it explicitly.
-- Runs after 20261204000025_deletion_and_export.sql.
-- Not yet tested.
-- ============================================================

begin;

create or replace function private.auth_erase_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old_email text;
begin
  select email::text into v_old_email from public.auth_users where id = p_user;

  perform set_config('auth.actor_id', p_user::text, true);
  perform set_config('auth.erasure', 'on', true);

  delete from public.auth_credentials where user_id = p_user;
  delete from public.auth_email_verifications where user_id = p_user;
  delete from public.auth_password_resets where user_id = p_user;
  delete from public.auth_otp_codes where user_id = p_user;
  delete from public.auth_mfa_factors where user_id = p_user;
  delete from public.auth_recovery_codes where user_id = p_user;
  delete from public.auth_login_attempts
    where user_id = p_user or email_attempted = v_old_email::extensions.citext;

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

  update public.auth_users
     set email = ('erased-' || p_user::text || '@erased.invalid')::extensions.citext,
         phone = null, phone_verified_at = null,
         email_verified_at = null, last_login_at = null
  where id = p_user;

  perform set_config('auth.erasure', '', true);
  perform set_config('auth.actor_id', '', true);
end $$;

revoke all on function private.auth_erase_user(uuid) from public;

commit;