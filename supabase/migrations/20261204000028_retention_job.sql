-- ============================================================
-- 20261204000028_retention_job.sql
-- Retention for short-lived auth records and login attempts.
-- Audit tables are not touched (append-only; period not yet set).
-- Runs after 20261204000027_open_communities_all_ages.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Least-privilege role for retention. Delete needs select to read the filter column.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'phoenix_auth_retention') then
    create role phoenix_auth_retention nologin;
  end if;
end $$;

grant usage on schema public to phoenix_auth_retention;
grant select, delete on
  public.auth_email_verifications,
  public.auth_password_resets,
  public.auth_otp_codes,
  public.auth_login_attempts
to phoenix_auth_retention;

-- 2. The retention run. Returns how many rows were removed from each table.
create or replace function public.auth_run_retention()
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_verif  integer;
  v_reset  integer;
  v_otp    integer;
  v_login  integer;
begin
  delete from public.auth_email_verifications
   where expires_at < now() - interval '1 day';
  get diagnostics v_verif = row_count;

  delete from public.auth_password_resets
   where expires_at < now() - interval '1 day';
  get diagnostics v_reset = row_count;

  delete from public.auth_otp_codes
   where expires_at < now() - interval '1 day';
  get diagnostics v_otp = row_count;

  delete from public.auth_login_attempts
   where created_at < now() - interval '90 days';
  get diagnostics v_login = row_count;

  return jsonb_build_object(
    'email_verifications', v_verif,
    'password_resets', v_reset,
    'otp_codes', v_otp,
    'login_attempts', v_login,
    'ran_at', clock_timestamp()
  );
end $$;

revoke all on function public.auth_run_retention() from public;
grant execute on function public.auth_run_retention() to phoenix_auth_retention;

commit;